import { esc } from '../utils.js';
import { cityPhotos } from '../data/city-photos.js';
import { athletes } from '../data/sports.js';
import { TRACK_RULES, TRACK_NEWS, TRACK_OFFICIAL_LINKS } from '../track-desk.js';
import { trackBrief } from './motion/brief.js';
import { beijingSlug, season, dateInZone, eventLink } from './motion/season.js';
import { calendarDate, controls, heading, source } from './motion/format.js';

const tabs = [
  ['track','今日','田径'], ['track/calendar','赛历','2027 赛历'], ['track/records','纪录','纪录档案'],
  ['track/athletes','选手','运动员'], ['track/discussions','讨论','讨论精选']
];
const other = { 'track/data': '田径资料台', 'track/results': '赛果回顾' };
const channel = (key, title) => `<header class="mt-title">
    <div><h1>${esc(title)}</h1><span lang="en">TRACK</span></div>
    <nav aria-label="田径频道">${tabs.map(([k,label]) =>
      `<a href="#/${k}"${k === key ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
  </header>`;

function today() {
  const photo = cityPhotos.beijing;
  const now = new Date();
  const beijing = season.find(row => row.slug === beijingSlug);
  const day = dateInZone(beijing.zone, now);
  const events = season.filter(row => dateInZone(row.zone,now) <= row.endDate).slice(0,3);
  const stories = trackBrief(day).filter(row => row.kind === 'news');
  const remaining = (Date.parse(beijing.startDate) - Date.parse(day)) / 86400000;
  const countdown = remaining > 0 ? '距开幕日 ' + remaining + ' 天' : day <= beijing.endDate ? '比赛日' : '已完赛';
  const feature = day < beijing.startDate ? '世锦赛前瞻' : day > beijing.endDate ? '世锦赛赛程回顾' : '世锦赛赛程';
  return `<div class="mt-front">
    <figure>
      <a class="mt-lead" href="${eventLink(beijing)}">
        <img src="/${esc(photo.hero)}" srcset="/${esc(photo.thumb)} 480w, /${esc(photo.hero)} 1200w" sizes="(max-width: 850px) 100vw, (max-width:1280px) 60vw, 716px" width="${photo.width}" height="${photo.height}" alt="${esc(photo.alt)}">
        <div class="mt-lead-copy">
          <span><span lang="en">10 – 19 SEP 2027</span>　${countdown}</span>
          <strong lang="en">BEIJING<span>.</span></strong>
          <h2>北京${feature} <span aria-hidden="true">↗</span></h2>
          <p>男子百米决赛 9 月 11 日，女子决赛 9 月 12 日。</p>
        </div>
      </a>
      <figcaption>${source(beijing.source,'世界田联 · 赛程')}${source(photo.url,'摄影 ' + photo.author)}</figcaption>
    </figure>
    <section class="mt-aside">
      ${heading('赛季日程', '#/track/calendar', '全部 ' + season.length + ' 场')}
      ${events.map(row => `<a class="mt-stop" href="${eventLink(row)}">
        <time datetime="${row.startDate}">${calendarDate(row)}</time>
        <span><b>${esc(row.name)}</b><small>${esc(row.location)} · ${esc(row.sourceName)}</small></span>
      </a>`).join('') || '<p class="mt-mute">本季已结束，下一季赛历待公布。</p>'}
      <p class="mt-mute">2027 年比赛地日期，以官方最新公告为准。</p>
    </section>
  </div>
  <nav class="mt-world" aria-label="赛场延伸">
    <a href="#/world/cities/beijing">北京 · 主办城市 ↗</a><a href="#/world/cities">城市巡礼 ↗</a>
    <a href="#/track/discussions">讨论精选 ↗</a><a href="#/trace/paris">TRACE · 巴黎百米 ↗</a>
  </nav>
  <div class="mt-desk">
    <section>${heading('赛场选读','#/track/data','资料台')}
      ${stories.map(row => `<div class="mt-story">
        <a href="${esc(row.href)}">${esc(row.title)}</a>
        <small>${row.published_at}　${source(row.url,row.source.name)}</small>
      </div>`).join('') || '<p>暂无核实报道。</p>'}
    </section>
    <section>${heading('成绩回顾','#/track/results','全部赛果')}
      ${athletes.flatMap(person => person.results.map(row => ({...row,person})))
        .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(({person,mark,event,date}) => `
        <a class="mt-stop" href="#/athletes/${person.slug}">
          <span><b>${esc(person.name)}</b><small>${date} · ${esc(event)}</small></span>
          <strong>${esc(mark)} <small>${person.unit}</small></strong>
        </a>`).join('')}
    </section>
  </div>
  <a class="mt-lane" href="#/arena"><span>LANE 05</span><b>对手冲线时，你还差几米？</b><span>模拟百米 →</span></a>
  <nav class="mt-world" aria-label="田径互动">
    <a href="#/arena">第五道 ↗</a><a href="#/race-lab">第九道 ↗</a>
    <a href="#/reaction">起跑反应 ↗</a><a href="#/track-lab">百米模拟 ↗</a>
  </nav>
  <div class="mt-end"><a href="#/track/data">训练工具与资料 →</a><a href="#/track/classic">经典田径频道 →</a></div>`;
}

function roster(root, route) {
  root.insertAdjacentHTML('beforeend','<p class="mt-mute">精选生涯场次。点选运动员，查看轮次、成绩和报道原文。</p>');
  controls(root, route, [['group','全部项目',[['径赛','径赛'],['田赛','田赛']]]], '搜姓名、英文名或项目', ({group,query}) =>
    athletes.filter(row => (!group || group === (row.unit === '米' ? '田赛' : '径赛')) &&
      [row.name, row.englishName, row.country, ...row.results.map(r=>r.event)]
        .join('').toLowerCase().replace(/\s+/g,'').includes(query.toLowerCase().replace(/\s+/g,''))),
    rows => `<div class="mt-roster">${rows.map(row=> {
      const top = row.results[0];
      return `<a data-mt-item href="#/athletes/${row.slug}">
        <div><h2>${esc(row.name)}</h2><small>${esc(row.englishName)} / ${esc(row.country)}</small></div>
        <div><b>${esc(top.event)}</b><small>${top.date}　${esc(top.meet)}</small></div>
        <strong>${esc(top.mark)}<small> ${row.unit}</small></strong><span aria-hidden="true">↗</span>
      </a>`;
    }).join('')}</div>`);
}

function desk() {
  const tools = [['track-mode','赛场模式'],['track-lab','百米模拟'],['reaction','起跑反应'],['arena/baton','接力挑战'],
    ['training','训练日志'],['pb','个人成绩'],['pace','节奏卡'],['bib','号码布'],['race-lab','第九道'],['arena','第五道']];
  return `<div class="mt-desk">
    <section>${heading('公告与解读','#/track-desk?section=news','全部导读')}
      ${TRACK_NEWS.filter(row => row.tag === '官方公告').slice(0,4)
        .map(row => `<div class="mt-story">${source(row.sourceUrl,row.title)}
          <small>${esc(row.date)}　${esc(row.sourceName)}</small>
        </div>`).join('')}
    </section>
    <section>${heading('规则速查','#/track-desk','资料说明')}
      <nav class="mt-tools" aria-label="田径规则">${TRACK_RULES.map(r =>
        `<a href="#/track-desk/${r.slug}">${esc(r.title.split('：')[0])} →</a>`).join('')}</nav>
      <a class="mt-back" href="#/track-desk?section=official">${TRACK_OFFICIAL_LINKS.length} 个官方入口 ↗</a>
    </section>
  </div>
  <section class="mt-kit"><h2>训练与计时</h2><p class="mt-mute">个人训练与模拟单独保存，不计入赛果或纪录。</p>
    <nav class="mt-tools" aria-label="训练与计时">${tools.map(([slug,label]) => `<a href="#/${slug}">${label} →</a>`).join('')}</nav>
  </section>`;
}

export default async function render(view, route) {
  const {key,signal} = route;
  const title = tabs.find(([k])=>k===key)?.[2] || other[key];
  if (!title) throw new Error('没有找到这个田径栏目。');
  view.innerHTML = `<div class="mt-root">${channel(key,title)}</div>`;
  const root = view.querySelector('.mt-root');
  if (key === 'track') root.insertAdjacentHTML('beforeend',today());
  else if (key === 'track/data') root.insertAdjacentHTML('beforeend',desk());
  else if (key === 'track/athletes') roster(root,route);
  else if (key === 'track/discussions') {
    const {discussions} = await import('./motion/discussions.js');
    if (!signal.aborted) await discussions(root,route);
  }
  else if (key === 'track/calendar') {
    const {calendar} = await import('./motion/calendar.js');
    if (!signal.aborted) calendar(root,route);
  } else {
    const {archive} = await import('./motion/archive.js');
    if (!signal.aborted) archive(root,route,athletes);
  }
}
