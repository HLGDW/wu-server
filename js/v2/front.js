import { esc } from '../utils.js';
import { mountRail } from './rail.js';
import { getFeed, itemLink, cstDay } from './feed.js';

import { stories, canLead, pulse as rankPulse } from './signal/desk.js';
const text = row => esc(row.title_zh || row.title);
const index = i => String(i + 1).padStart(2,'0');
function label(row) {
  if (row.kind === 'event') return '赛历';
  if (row.desk === 'track') return '田径';
  return row.kind === 'release' ? '模型' : 'AI';
}
export function selectFront(items, date = cstDay()) {
  const all = stories(items);
  const news = all.filter(row => canLead(row) && row.day <= date);
  const ai = news.filter(row => row.desk === 'ai');
  const tracks = news.filter(row => row.desk === 'track');
  const recent = row => row.kind === 'release' && row.clock.length > 10 &&
    Date.parse(date) - Date.parse(row.day) < 7 * 86400000;
  const lead = ai.find(recent) || ai[0] || tracks[0];
  const selected = new Set([lead?.cluster]);
  const brief = [];
  const add = row => {
    if (row && !selected.has(row.cluster) && brief.length < 5) {
      selected.add(row.cluster);
      brief.push(row);
    }
  };
  ai.filter(x => x !== lead).slice(0,2).forEach(add);
  add(tracks.find(x => x.kind === 'event'));
  add(tracks.find(x => x.kind !== 'event'));
  news.forEach(add);
  const pulse = rankPulse(all.filter(row => row.day <= date && !selected.has(row.cluster))).rows.slice(0,3);
  return {lead, brief, pulse};
}
function renderEdition(feed) {
  const {date,items} = feed;
  const {lead, brief, pulse} = selectFront(items, date);
  const href = row => esc(itemLink(row, date));
  const edition = cstDay() === date ? '今日精选' : '最近一期';
  return `<div class="cur-mast"><h2 lang="en">TODAY<span>.</span></h2>
    <div><b>${edition}</b><time datetime="${esc(date)}">${esc(date.replaceAll('-','.'))}</time></div>
    <a href="#/today">完整日刊 ↗</a></div>
    <div class="cur-brief">
      ${lead ? `<article class="cur-lead">
          <div class="cur-byline"><b>${label(lead)} / 精选</b>${esc(lead.source.name)} · ${esc((lead.event_date || lead.day || '').slice(0,10))}</div>
          <h3><a href="${href(lead)}">${text(lead)} ↗</a></h3>
          <p>${esc(lead.summary)}</p>
          <a class="cur-source" href="#/ledger/${encodeURIComponent(lead.id)}?date=${date}">来源与更正 →</a>
        </article>` : '<p>本期暂无核实的头条。<a href="#/today/archive">浏览往期 →</a></p>'}
      <ol>${brief.map(row=>`<li><a href="${href(row)}"><span class="cur-${row.desk}">${label(row)}</span>
        <strong>${row.kind === 'event' ? esc(row.title.split(' · ')[0]) : text(row)}</strong><time>${esc((row.event_date || row.day || '').slice(5,10).replace('-','/'))}</time></a></li>`).join('')}</ol>
    </div>
    <nav class="cur-jumps" aria-label="日刊更多内容">
      <a href="#/today/overnight">隔夜资讯 ↗</a><a href="#/today/plate">日刊版画 ↗</a>
      <a href="#/today/recap">月度回顾 ↗</a><a href="#/today/archive">往期 ↗</a>
    </nav>
    ${pulse.length ? `<section class="cur-pulse">
      <h2><a href="#/ai/pulse">PULSE<span>.</span><small>圈内热议 ↗</small></a></h2>
      <ol>${pulse.map((row,i)=>`<li><a href="${href(row)}"><span>${index(i)}</span>
      <strong>${text(row)}</strong><small>${esc(row.source.name)} · ${row.snapshot && row.comments != null ? row.comments + ' 条评论（采样）' : '讨论'}</small></a></li>`).join('')}</ol>
    </section>` : ''}`;
}
export async function initFront(home, {signal}) {
  home.innerHTML = `<div class="current-rail" id="home"></div>
    <div class="wrap cur-front"><section id="now" aria-label="今日头版" aria-busy="true">
      <div class="skeleton" role="status"><span class="sr-only">正在读取最新一期</span></div></section>
    <section class="cur-explore">
      <h2><a href="#/explore">EXPLORE<span>.</span><small>探索全部 ↗</small></a></h2>
      <nav aria-label="探索更多"><a href="#/lab">实验室</a><a href="#/world">世界</a>
      <a href="#/studio">创作台</a><a href="#/studio/posters">海报馆</a></nav>
    </section></div>`;
  const rail = home.firstElementChild;
  const mounted = mountRail(rail,{signal});
  const root = home.querySelector('#now');
  async function open() {
    root.setAttribute('aria-busy','true');
    try {
      const feed = await getFeed(signal);
      if (!signal.aborted) root.innerHTML = renderEdition(feed);
    } catch {
      if (signal.aborted) return;
      root.innerHTML = '<p role="status">这期暂时没有加载成功。</p><button class="btn ghost" type="button">重新加载</button> <a href="#/track">查看赛历 ↗</a>';
      root.querySelector('button').addEventListener('click',open,{once:true,signal});
    } finally {
      root.removeAttribute('aria-busy');
    }
  }
  await Promise.all([mounted,open()]);
}
