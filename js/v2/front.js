import { esc } from '../utils.js';
import { mountRail } from './rail.js';
import { getFeed, itemLink, cstDay } from './feed.js';

import { season, beijingSlug, dateInZone, eventLink } from './motion/season.js';
import { cityPhotos } from '../data/city-photos.js';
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

  const recent = row => row.kind === 'release' && row.clock.length > 10 &&
    Date.parse(date) - Date.parse(row.day) < 7 * 86400000;
  const lead = ai.find(recent) || ai[0];
  const selected = new Set([lead?.cluster]);
  const brief = [];
  const add = row => {
    if (row && !selected.has(row.cluster) && brief.length < 5) {
      selected.add(row.cluster);
      brief.push(row);
    }
  };
  ai.forEach(add);
  const pulse = rankPulse(all.filter(row => row.desk === 'ai' && row.day <= date && !selected.has(row.cluster))).rows.slice(0,3);
  return {lead, brief, pulse};
}
function renderEdition(feed) {
  const {date,items} = feed;
  const {lead, brief, pulse} = selectFront(items, date);
  const href = row => esc(itemLink(row, date));
  const edition = cstDay() === date ? '今日精选' : '最近一期';
  return `<div class="cur-mast"><h2 lang="en">SIGNAL<span>.</span></h2>
    <div><b>${edition}</b><time datetime="${esc(date)}">${esc(date.replaceAll('-','.'))}</time></div>
    <a href="#/ai">AI 情报 ↗</a></div>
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
    <nav class="cur-jumps" aria-label="AI 情报与日刊">
      <a href="#/ai/latest">全部快讯 ↗</a><a href="#/ai/primer">AI 知识库 ↗</a><a href="#/ai/history">榜单历史 ↗</a>
      <a href="#/ai/companies">公司档案 ↗</a><a href="#/today">完整日刊 ↗</a>
    </nav>
    ${pulse.length ? `<section class="cur-pulse">
      <h2><a href="#/ai/pulse">PULSE<span>.</span><small>圈内热议 ↗</small></a></h2>
      <ol>${pulse.map((row,i)=>`<li><a href="${href(row)}"><span>${index(i)}</span>
      <strong>${text(row)}</strong><small>${esc(row.source.name)} · ${row.snapshot && row.comments != null ? esc(String(row.comments)) + ' 条评论（采样）' : '讨论'}</small></a></li>`).join('')}</ol>
    </section>` : ''}`;
}
function features() {
  return `<section class="xf-feature" aria-labelledby="xf-feature">
      <div class="cur-mast"><h2 id="xf-feature" lang="en">TRACE<span>.</span></h2>
        <a href="#/trace">全部判读 ↗</a></div>
      <div class="xf-pair">
        <a class="xf-cover" href="#/trace/deepseek">
          <img src="/assets/hero-lane-ai.webp" width="680" height="454" alt="" loading="lazy" decoding="async">
          <small>01 / DEEPSEEK V3</small>
          <strong>$5,576,000</strong>
          <h3>这笔训练费，算到了哪一步？</h3>
          <span>对照技术报告 ↗</span>
        </a>
        <a class="xf-cover" href="#/trace/paris?at=90m">
          <img src="/assets/hero-finish-960.webp" width="960" height="480" alt="" loading="lazy" decoding="async">
          <small>02 / PARIS 100 M</small>
          <strong>0.005 <i>s</i></strong>
          <h3>还剩十米，莱尔斯怎么追上了？</h3>
          <span>从 90 米看起 ↗</span>
        </a>
      </div>
    </section>`;
}
function track() {
  const beijing = season.find(row => row.slug === beijingSlug);
  const today = dateInZone(beijing.zone);
  const days = (Date.parse(beijing.startDate) - Date.parse(today)) / 86400000;
  const status = days > 0 ? '距开赛 ' + days + ' 天' : days === 0 ? '今日开赛' :
    today <= beijing.endDate ? '比赛期间' : '赛事回顾';
  const next = season.filter(row => row.endDate >= dateInZone(row.zone)).slice(0,3);
  return `<section class="xf-track" aria-labelledby="xf-track">
      <div class="cur-mast"><h2 id="xf-track" lang="en">TRACK<span>.</span></h2>
        <a href="#/track">田径频道 ↗</a></div>
      <div class="xf-pair">
        <a class="xf-cover" href="${esc(eventLink(beijing))}">
          <img src="/assets/hero-stadium-960.webp" width="960" height="540" alt="夜色中的北京国家体育场" loading="lazy" decoding="async">
          <small>${esc(beijing.startDate.replaceAll('-','.'))} / ${esc(beijing.endDate.slice(5).replace('-','.'))} · 北京时间</small>
          <strong>BEIJING 27</strong>
          <h3>世界田径锦标赛</h3>
          <span>${status} ↗</span>
        </a>
        <div class="xf-meets">
          <h3><a href="#/track/calendar">${next.length ? '近期赛历' : '赛季回顾'} ↗</a><small>比赛地日期</small></h3>
          <ol>${(next.length ? next : season.slice(-3)).map(row =>
            `<li><a href="${esc(eventLink(row))}"><time datetime="${esc(row.startDate)}">${esc(row.startDate.slice(5).replace('-','.'))}</time>
              <strong>${esc(row.name)}</strong><span aria-hidden="true">↗</span></a></li>`).join('')}</ol>
          <nav class="cur-jumps" aria-label="赛场档案"><a href="#/track/records">纪录 ↗</a>
            <a href="#/track/athletes">运动员 ↗</a><a href="#/world/cities/beijing">走进北京 ↗</a></nav>
        </div>
      </div>
      <div class="xf-dispatch" id="xf-discussions"><a href="#/track/discussions">赛场讨论 ↗</a></div>
    </section>`;
}
function world() {
  const hefei = cityPhotos.hefei;
  return `<section class="xf-world" aria-labelledby="xf-world">
      <div class="cur-mast"><h2 id="xf-world" lang="en">GOODS &amp; WORLD<span>.</span></h2>
        <a href="#/goods">好物与探索 ↗</a></div>
      <div class="xf-shelf">
        <a href="#/studio/collection">
          <img src="/assets/store/cap.webp" alt="HLGDW 黑色运动帽" loading="lazy" decoding="async">
          <h3>好物馆 ↗</h3><small>工作室精选周边</small>
        </a>
        <div><a href="#/world/cities">
          <img src="/${esc(hefei.thumb)}" width="${hefei.width}" height="${hefei.height}" alt="${esc(hefei.alt)}" loading="lazy" decoding="async">
          <h3>城市巡礼 ↗</h3></a>
          <a class="xf-credit" href="${esc(hefei.url)}" target="_blank" rel="noopener noreferrer">合肥 · 摄影 ${esc(hefei.author)} ↗</a>
        </div>
        <a href="#/studio/posters">
          <img src="/assets/hlgdw-logo.svg" width="1521" height="534" alt="HLGDW" loading="lazy" decoding="async">
          <h3>海报馆 ↗</h3><small>30 套横竖版原图</small>
        </a>
      </div>
      <nav class="cur-jumps" aria-label="刊物归档">
        <strong>刊物归档</strong><a href="#/journal">数字期刊 ↗</a><a href="#/today/archive">往期日刊 ↗</a>
        <a href="#/weekly">每周发布 ↗</a><a href="/rss.html">订阅 RSS ↗</a>
      </nav>
    </section>`;
}

// A failed secondary source keeps its channel link and never holds back the cover.
async function dispatch(node, source, signal) {
  const people = source === 'signal/people';
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort',abort,{once:true});
  const timeout = setTimeout(abort,4500);
  try {
    const response = await fetch('/data/x/' + source + '.json', {signal:controller.signal,cache:'no-cache'});
    if (!response.ok) return;
    const data = await response.json();
    const rows = people ? data.flatMap(person => person.statements.map(row =>
      ({...row,id:person.id,by:person.name}))) : data.items;
    const selected = rows.filter(row => row.title && /^[a-z0-9-]+$/.test(row.id) &&
      /^\d{4}-\d{2}-\d{2}$/.test(row.date) && row.date <= cstDay())
      .sort((a,b) => b.date.localeCompare(a.date))[0];
    if (signal.aborted || !selected) return;
    const href = (people ? '#/ai/people?person=' : '#/track/discussions?topic=') + encodeURIComponent(selected.id);
    node.insertAdjacentHTML('beforeend',
      `<a href="${href}"><small>${esc(people ? selected.by : selected.category)}</small>
        <strong>${esc(selected.title)}</strong><time>${esc(selected.date)}</time></a>`);
  } catch {
    // Optional feature. The existing link is also a way to retry on the full page.
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort',abort);
  }
}
export async function initFront(home, {signal}) {
  home.addEventListener('error', event => {
    const img = event.target;
    if (img.matches?.('.cur-front img')) img.remove();
  }, {capture:true,signal});
  home.innerHTML = `<div class="current-rail" id="home"></div>
    <div class="wrap cur-front"><section id="now" aria-label="AI 情报" aria-busy="true">
      <div class="skeleton" role="status"><span class="sr-only">正在读取最新一期</span></div></section>
    <div class="xf-dispatch" id="xf-voices"><a href="#/ai/people">人物发声 ↗</a></div>
    ${features()}${track()}${world()}</div>`;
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
  await Promise.all([mounted,open(),dispatch(home.querySelector('#xf-voices'),'signal/people',signal),
    dispatch(home.querySelector('#xf-discussions'),'track/discussions',signal)]);
}
