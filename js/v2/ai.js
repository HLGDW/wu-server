import { esc } from '../utils.js';
import { getDays } from './feed.js';
import { markRead } from './personal.js';
import { canLead, distinct, pulse, day, stamp, today } from './signal/desk.js';
import { bind, header, pageTitle, readEdition, feedback, row, refURL, sourceButton, brief, metrics,
  badge, linkOut, save, follow } from './signal/ui.js';
import { readArchive, associations } from '../x/signal-data.js';
import { annotate, connections, bindContext } from './signal/context.js';
import { editors, companies, people, releases, calendarEvents, primer, subscriptions, unavailable } from './signal/archive.js';
import { bindChart, historyPage } from './signal/history.js';
import { articles } from './signal/list.js';

function deskTools(key) {
  return `<nav class="sig-tools" aria-label="深入阅读">
    ${[['ai/timeline','AI 时间机'],['ai/insights','深度观察'],['today/overnight','隔夜资讯'],['ledger','来源与更正']]
      .map(([slug,label]) => `<a href="#/${slug}"${key === slug ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
  </nav>`;
}

function community(rows) {
  const group = pulse(rows);
  return `<aside class="sig-pulse">
    <h2><a href="#/ai/pulse"><span lang="en">PULSE</span> 圈内热议</a></h2>
    ${group.ranked ? '<p>按 Hacker News 采样评论数排序</p>' : ''}
    ${group.rows.length ? `<ol>${group.rows.slice(0,3).map(item =>
      `<li><a href="${refURL(item)}">${item.snapshot && item.comments != null ?
        `<span class="sig-value">${item.comments}<small>评论</small></span>` : ''}
        <span>${esc(item.title)}<small class="sx-sampled">${esc(item.source.name)}${item.snapshot ? ' · ' + item.snapshot + ' 采样' : ''}</small></span></a></li>`).join('')}</ol>
        <a class="sig-deep" href="#/ai/pulse">进入讨论精选</a>` : '<p>暂无核对过的社区讨论。</p>'}
  </aside>`;
}

function front(rows, date, data) {
  const eligible = distinct(rows.filter(canLead));
  // Prefer a current primary release over a commentary piece. Never promote archived or unconfirmed claims.
  const lead = eligible.find(item => item.kind === 'release' && item.status === 'official' &&
      Date.parse(date) - Date.parse(item.day) <= 6 * 86400000) || eligible[0];
  const wire = distinct(rows.filter(r => !r.discussion && r.status !== 'unconfirmed' &&
    r.cluster !== lead?.cluster && r.source.url !== lead?.source.url)).slice(0,6);
  return `<div class="sig-split">
    ${lead ? `<article class="sig-lead">
      <div class="sig-byline">${badge(lead)} <span>${esc(lead.source.name)}</span><time>${lead.clock}</time></div>
      <h2><a href="${refURL(lead)}">${esc(lead.title)}</a></h2>
      ${brief(lead,value => annotate(value,data.concepts))}${connections(lead,data)}
      <div class="sig-actions"><a class="sig-primary" href="${refURL(lead)}">阅读详情</a>${sourceButton(lead)}</div>
    </article>` : `<div class="sig-lead"><h2>本期暂无头条</h2><a class="sig-deep" href="#/ai/timeline">按日期回看</a></div>`}
    ${community(rows)}
  </div>
  <div class="sig-split sig-below">
    <section><div class="sig-section"><h2>近期快讯</h2><a href="#/ai/latest">全部快讯</a></div>
      ${wire.length ? `<ul class="sig-lines">${wire.map(item => row(item)).join('')}</ul>` : '<p>暂无更多已发布消息。</p>'}
    </section>
    <aside>${editors(rows.filter(r => r !== lead),data,date)}<h2 class="sx-hed">延伸阅读</h2>
      <nav aria-label="延伸阅读" class="sig-trails">
        <a href="#/ai/primer">知识库<small>把新闻里的术语拆开看</small></a>
        <a href="#/ai/insights">深度观察<small>沿着同一议题对照多篇报道</small></a>
        <a href="#/ai/timeline">AI 时间机<small>按月份追溯模型和行业变迁</small></a>
        <a href="#/today/overnight">隔夜资讯<small>按你的本地时间重新排列消息</small></a>
        <a href="#/ledger">来源与更正<small>逐条查阅出处和修订记录</small></a>
      </nav>
    </aside>
  </div>`;
}

function detail(item, rows, data) {
  if (!item) return `${pageTitle('未找到这条消息','这条消息未收录在当前版本中。')}
    <a class="sig-deep" href="#/ai/latest">查看快讯</a>`;
  markRead(item.id);
  const related = rows.filter(r => r.id !== item.id && r.status !== 'unconfirmed' &&
    (r.cluster === item.cluster || r.tags.some(tag => item.tags.includes(tag)))).slice(0,3);
  return `<article class="sig-article">
    <a class="sig-deep" href="#/ai/${item.discussion ? 'pulse' : 'latest'}" data-route-back>‹ 返回</a>
    <div class="sig-byline">${badge(item)} <span>${esc(item.source.name)}</span><time>${item.clock}</time></div>
    <h1>${esc(item.title)}</h1>${item.original ? `<p class="sig-original">原题　${esc(item.original)}</p>` : ''}
    ${brief(item,value => annotate(value,data.concepts))}${metrics(item)}${connections(item,data)}
    ${item.discussion ? '<p class="sig-disclaimer">社区讨论反映发帖者和评论者的看法，采样数据会变化。</p>' : ''}
    ${item.kind === 'archive' ? '<p class="sig-disclaimer">这条消息来自往期存档，请以原文为准。</p>' : ''}
    <div class="sig-actions">
      ${linkOut(item.source.url,item.discussion ? '进入原帖' : '阅读原文')}${sourceButton(item)}${save(item)}
      <button type="button" data-sig-copy="${refURL(item)}">复制链接</button>
    </div>
    <div class="sig-subscribe">${[...new Set([item.topic,...item.tags])].slice(0,4).map(follow).join('')}</div>
    <p class="sig-disclaimer">关注与已读仅保存在本机。<a href="#/my/following">查看已关注</a></p>
    ${related.length ? `<h2>同一话题</h2><ul class="sig-lines">${related.map(r => row(r)).join('')}</ul>` : ''}
  </article>`;
}

function insights(rows) {
  const subjects = [
    ['生成模型开始争夺编辑环节', /图像|视频|多模态|动画|图像生成|修图|影像/, '看一项生成技术的价值，也可以看它容许创作者修改多少次。在连续修图和动画编辑里，保留上一步的选择和生成新内容同样重要。'],
    ['谁来检验评测结果？', /学术|评测|研究|评估|论文/, '论文、厂商自测与外部复核回答的问题不同。把同一研究的作者、方法和后续争议分开看，才能看清结论适用于哪些场景。'],
    ['开放权重之后，谁来做维护？', /开源|开放权重|推理/, '权重的开放程度与工具链的成熟度是两件事。前者关系到谁能获得模型，后者影响它在不同硬件上运行的成本。'],
    ['技术落地后，谁承担责任？', /安全|隐私|政策|监管/, '当模型进入金融、游戏或公共服务，除了功能清单，还有三件事值得追踪。数据来自哪里，谁能退出，出现争议后谁负责复核。']
  ];
  const groups = subjects.map(([headline, match, note]) => {
    const items = rows.filter(r => r.status !== 'unconfirmed' && match.test([r.category,r.title,...r.tags].join(' '))).slice(0,3);
    return items.length >= 2 ? `<section class="sig-reading"><div><h2>${headline}</h2><p>${note}</p></div>
      <ul class="sig-lines">${items.map(item => row(item)).join('')}</ul></section>` : '';
  }).join('');
  return pageTitle('深度观察','编辑短评与相关原文，按议题整理。') + deskTools('ai/insights') +
    (groups || '<p class="sig-empty">暂时没有可以对照阅读的专题。</p>');
}

async function timeMachine(route) {
  const selected = day(route.params.get('date'));
  const days = await getDays(route.signal).catch(() => []);
  const available = days.filter(entry => day(entry.date));
  return pageTitle('AI 时间机', '按原文发布时间回看行业变化。选择版次可重看当日收录的快讯。') +
    deskTools('ai/timeline') + (available.length ? `<div class="sig-editions">
      <label>回到某一期<select aria-label="回到某一期" name="edition">
        <option value="">最新收录与往期存档</option>${available.map(entry =>
          `<option value="${entry.date}"${entry.date === selected ? ' selected' : ''}>${entry.date}</option>`).join('')}
      </select></label>
      <a href="#/today/archive">日刊归档</a></div>` : '');
}

function calendar(entries, events) {
  const start = today();
  const next = today(Date.now() + 7 * 86400000);
  const valid = entries.filter(r => ['official','confirmed'].includes(r.status));
  const planned = valid.filter(r => {
    const when = day(r.event_date) || stamp(r.starts_at).slice(0,10);
    return when >= start && when < next;
  });
  const archive = valid.filter(r => ['release','update','event'].includes(r.kind) && r.day <= start);
  const head = pageTitle('AI 行业日历','快讯按北京时间显示。会期采用举办地当地日期。') + calendarEvents(events) +
    `<section class="sig-window"><h2>未来 7 天的产品活动</h2>${planned.length ?
      `<ul>${planned.map(r => `<li><time>${day(r.event_date) || stamp(r.starts_at)}</time> <a href="${refURL(r)}">${esc(r.title)}</a></li>`).join('')}</ul>` :
      '<p>暂未收录已公布日期的活动。</p>'}</section><h2>已发布 · 按原文日期</h2>`;
  return { head, data: archive };
}

export default async function ai(view, route) {
  const { key, signal, params } = route;
  const mode = key.split('/')[1] || 'front';
  const standalone = mode === 'models' && !params.has('model') && params.get('view') !== 'releases';
  if (standalone || mode === 'radar') {
    view.innerHTML = `<section class="signal">${header(key)}<div class="sig-market"><p role="status">正在读取模型资料…</p></div></section>`;
    try {
      const { markets } = await import('./signal/markets.js');
      if (!signal.aborted) await markets(view.querySelector('.sig-market'),route);
    } catch {
      if (signal.aborted) return;
      view.querySelector('.sig-market').innerHTML = `<p role="status" class="sig-alert">本期榜单暂不可用。
        <button type="button" data-sig-retry>重新读取</button></p>
        <nav class="sig-tools"><a href="#/ai/history">榜单历史</a><a href="#/ai/models?view=releases">版本与发布</a></nav>`;
      bind(view,[],signal);
    }
    return;
  }
  view.innerHTML = '<section class="signal"><p role="status" class="sx-loading">正在整理 SIGNAL 资料…</p></section>';
  const [data, feed] = await Promise.all([
    readArchive(mode,signal),
    mode === 'history' ? {rows:[]} : readEdition(route).catch(() => ({rows:[],failed:true}))
  ]);
  if (signal.aborted) return;
  if (feed.failed) data.failed.push('feed');
  const rows = feed.rows.filter(item => item.desk === 'ai').map(item =>
    ({...item,associations:associations(item,data)}));
  let body, list;
  if (key === 'ai') body = front(rows, feed.date, data);
  else if (mode === 'item') body = detail(rows.find(item => item.id === key.split('/')[2]), rows, data);
  else if (mode === 'insights') body = insights(rows);
  else if (mode === 'companies') body = companies(data,rows,params);
  else if (mode === 'people') body = people(data,rows,params);
  else if (mode === 'primer') body = primer(data,rows,params);
  else if (mode === 'models') body = releases(data,rows,params);
  else if (mode === 'history') body = historyPage(data,params);
  else if (mode === 'following') body = `<div class="sx-following">${subscriptions(data,rows)}</div>`;
  else if (mode === 'calendar') {
    const { head, data: items } = calendar(rows,data.calendar);
    body = head;
    list = items;
  } else if (mode === 'pulse') {
    const group = pulse(rows);
    body = pageTitle('圈内热议', group.ranked ? 'Hacker News 按采样时的评论数排列。其他讨论按发帖时间排列。' : '按原帖时间排列，讨论内容未经独立证实。');
    list = group.rows;
  } else {
    body = mode === 'timeline' ? await timeMachine(route) : pageTitle('最新快讯') + deskTools(key);
    if (signal.aborted) return;
    list = rows;
  }
  view.innerHTML = `<section class="signal">${header(key,feed)}${feedback(feed)}${unavailable(data)}${body}
    ${list ? (list.length ? '<div class="sig-browser"></div>' : '<p class="sig-empty">暂时没有收录这类消息。<a href="#/ai/latest">查看快讯</a></p>') : ''}
    </section>`;
  if (list?.length) articles(view,list,route,mode);
  view.querySelector('[name="edition"]')?.addEventListener('change', event => {
    const date = day(event.target.value);
    location.hash = '#/ai/timeline' + (date ? '?date=' + date : '');
  }, {signal});
  bind(view,rows,signal);
  bindContext(view,data,signal,id => {
    if (mode !== 'following') return;
    const target = view.querySelector('.sx-following');
    target.innerHTML = subscriptions(data,rows);
    const focus = [...target.querySelectorAll('[data-sx-follow]')].find(b => b.dataset.sxFollow === id)
      || target.querySelector('.sx-active button, .sig-tools a');
    focus?.focus({preventScroll:true});
  });
  if (mode === 'history') bindChart(view,data,route);
}
