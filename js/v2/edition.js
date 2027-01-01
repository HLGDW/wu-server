import { copyText, esc, navigateTo, toast } from '../utils.js';
import { getDays, getFeed } from './feed.js';
import {
  validDay, localStamp, pubDay, instant, shiftDay, verified, groupSections,
  issueStats, plateStats, nightWindow, resolveZone, entriesInNight, offsetLabel,
} from './edition/time.js';
import { bindPrint, sheet, printTools, sizePicker } from './edition/print.js';

const tabs = [
  ['today','日刊'], ['today/overnight','隔夜'], ['today/plate','版画'],
  ['today/archive','往期'], ['today/recap','回顾'],
];
const label = { ai: 'AI', track: '田径', journal: '期刊' };
const confidence = { official:'官方', confirmed:'已核实', reported:'媒体报道', community:'社区讨论', opinion:'观点' };
const stamp = raw => localStamp(instant(raw)).replace('T', ' ');
const week = day => '周' + '日一二三四五六'[new Date(day + 'T00:00:00Z').getUTCDay()];
const title = item => item.title_zh || item.title;
const internal = value => typeof value === 'string' && /^#\/[a-z][a-z0-9._/=?&,%+-]*$/i.test(value);
const go = target => new URL('/' + target, location.origin).href;
const edition = day => '#/today/' + day;
const plate = day => '#/today/plate/' + day;
const linkTo = (item, day) => internal(item.href) ? item.href : item.desk === 'ai'
  ? '#/ai/item/' + encodeURIComponent(item.id) + '?date=' + day : '#/ledger/' + encodeURIComponent(item.id) + '?date=' + day;
const publisher = item => item.source?.name || label[item.desk] || '查看来源';

function nav(key, day) {
  return `<nav class="ed-tabs" aria-label="日刊阅读与收藏">${tabs.map(([route, name]) => {
    const href = route === 'today' && day ? edition(day) : route === 'today/plate' && day ? plate(day) : '#/' + route;
    return `<a href="${href}"${route === key ? ' aria-current="page"' : ''}>${name}</a>`;
  }).join('')}</nav>`;
}

function actions(href, name) {
  return `<div class="ed-actions"><button class="save-item" data-save="${esc(href)}" data-kind="专题" data-title="${esc(name)}">收藏</button>
    <button data-copy="${esc(href)}">复制链接</button><button data-share="${esc(href)}">分享</button></div>`;
}

function syncNote(feed, historical = false) {
  const date = stamp(feed.updated_at);
  const stale = !historical && Date.now() - instant(feed.updated_at) > 12 * 3600000;
  const info = [!navigator.onLine || feed.offline ? '离线副本' : '', date ? date + ' 北京时间' : '更新时间待核实',
    stale ? '可能有新内容尚未收录' : '', feed.partial ? '部分来源暂无更新' : ''].filter(Boolean);
  return `<p class="ed-hint">${esc(info.join(' · '))}</p>`;
}

function pageTurn(days, day, link) {
  const earlier = days.find(d => d < day);
  const newer = days.filter(d => d > day).at(-1);
  return `<nav class="ed-turn" aria-label="翻阅日刊">
    ${earlier ? `<a href="${link(earlier)}">← 上一期</a>` : '<span>已到首期</span>'}
    <a href="#/today/archive?month=${day.slice(0,7)}">${day}　${week(day)}</a>
    ${newer ? `<a href="${link(newer)}">下一期 →</a>` : '<span>已到最新</span>'}</nav>`;
}

function source(item, day) {
  const badge = esc(confidence[item.confidence] || '来源');
  const hash = '#/ledger/' + encodeURIComponent(item.id) + '?date=' + day;
  return `<a class="ed-source" href="${esc(hash)}"><span>${esc(publisher(item))}</span> · ${badge}</a>`;
}

function row(item, day, time) {
  day = item.issueDay || day;
  const date = time || item.event_date || pubDay(item);
  return `<div class="ed-row ed-${esc(item.desk)}"><span class="ed-time">${esc(date || '日期待核')}</span>
    <div><a class="ed-story" href="${esc(linkTo(item, day))}">${esc(title(item))}</a>
    <div class="ed-meta"><b>${esc(label[item.desk])}</b>${source(item, day)}</div></div></div>`;
}

function section(group, day, limit) {
  if (!group.items.length) return '';
  const list = group.items.map(x => row(x, day));
  return `<section class="ed-section"><div class="ed-section-title"><h2>${esc(group.label)}</h2>
    <a href="${esc(group.url)}">进入频道 ↗</a></div>${list.slice(0, limit).join('')}
    ${list.length > limit ? `<details><summary>其余 ${list.length - limit} 条</summary>${list.slice(limit).join('')}</details>` : ''}</section>`;
}

function clean(entries) {
  const seen = new Set();
  return entries.filter(item => {
    if (item?.kind === 'archive' || !item?.id || !title(item) || !Object.hasOwn(label, item.desk) || !Object.hasOwn(confidence, item.confidence) ||
        (item.status && !['published','corrected'].includes(item.status)) || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function daily(feed, days) {
  const day = feed.date;
  const visible = clean(feed.items);
  const facts = visible.filter(verified);
  const dated = facts.filter(x => pubDay(x) === day || x.event_date === day);
  const lead = dated[0] || facts.find(x => x.desk === 'ai' && pubDay(x)) || facts[0];
  const leadLabel = dated.length ? '本日头条' : '近期精选';
  const brief = dated.filter(x => x !== lead).slice(0,5);
  const groups = groupSections(facts.filter(x => x !== lead && !brief.includes(x)));
  const extra = visible.filter(x => !verified(x));
  const newTalk = extra.filter(x => pubDay(x) === day && x.confidence === 'community');
  const more = extra.filter(x => !newTalk.includes(x));
  const updated = syncNote(feed, day !== days[0]);
  return `${nav('today', day)}
    <header class="ed-mast"><h1><span>日刊</span> ${day.slice(5).replace('-', '.')}</h1>
    <div>${updated}${actions(edition(day), day + ' · HLGDW 日刊')}</div></header>
    ${pageTurn(days, day, edition)}
    <div class="ed-feature">
      <div class="ed-lead">${lead ? `<div class="ed-meta ed-${esc(lead.desk)}"><b>${leadLabel} / ${label[lead.desk]}</b>${esc(lead.event_date || pubDay(lead))}</div>
        <h2><a href="${esc(linkTo(lead, day))}">${esc(title(lead))}</a></h2>
        ${lead.summary && lead.summary !== title(lead) ? `<p>${esc(lead.summary)}</p>` : ''}
        ${source(lead, day)}` : '<h2>本期还没有可核实的头条</h2><a href="#/today/archive">翻阅往期</a>'}</div>
      <aside>${brief.length ? `<h2>今日简报</h2>${brief.map(x => row(x, day, stamp(x.published_at).slice(11) || x.event_date)).join('')}` :
        `<h2>本期索引</h2><p>近期选读与未来赛程按来源日期标注。</p>
         ${groupSections(facts).filter(x => x.items.length).map(g => `<a class="ed-index" href="${g.url}">${g.label}<span>${g.items.length} 条选读 ↗</span></a>`).join('')}`}
        <a class="ed-index" href="${plate(day)}">日刊版画<span>查看与下载 ↗</span></a>
      </aside>
    </div>
    ${newTalk.length ? `<section class="ed-section"><div class="ed-section-title"><h2>今日讨论</h2><a href="#/ai/pulse">圈内热议 ↗</a></div>
      <p class="ed-hint">来自社区原帖，仅供了解讨论方向。</p>${newTalk.map(x=>row(x,day,stamp(x.published_at).slice(11))).join('')}</section>` : ''}
    <div class="ed-desks">${groups.map(g => section(g, day, g.desk === 'ai' ? 8 : 5)).join('')}</div>
    ${more.length ? `<details><summary>讨论与观点 · ${more.length}</summary>${more.map(x => row(x, day)).join('')}</details>` : ''}
    <p class="ed-hint">点击来源查看原文与核验信息。日期采用北京时间，赛程以主办方当地日期为准。</p>`;
}

function platePage(feed, days) {
  const day = feed.date;
  const rows = clean(feed.items);
  const stats = issueStats(rows);
  const today = plateStats(rows, day);
  const stampLabel = [week(day), Number.isInteger(feed.edition_no) ? 'No. ' + String(feed.edition_no).padStart(3, '0') : '',feed.corrected_at ? '已更正' : '',feed.partial ? '部分收录' : ''].filter(Boolean).join(' · ');
  const byline = stamp(feed.updated_at);
  const note = '本期选读，含往日报道　— 表示未收录';
  return `${nav('today/plate', day)}${pageTurn(days, day, plate)}
    <div class="ed-gallery">
      <div class="ed-paper" data-size="print">${sheet({title: 'Daily Plate', day, stamp:stampLabel, stats,
        byline: byline ? '截至 ' + byline + ' 北京时间' : '时间待核实', note, link: go(plate(day))})}</div>
      <div class="ed-caption"><h1>日刊版画</h1>${syncNote(feed, day !== days[0])}
        ${sizePicker()}${printTools('版画')}${actions(plate(day), day + ' · 日刊版画')}
        <h2>收录与出处</h2>
        <p>统计本期选读，含往日报道与赛事预告。社区帖子单列，不计入新闻数。没有收录时显示「—」。</p>
        ${today.some(s => s.count) ? `<p class="ed-hint">其中，当日${today.filter(s => s.count).map(s => s.label + ' ' + s.count).join('　')}</p>` : ''}
        ${stats.filter(s => s.items.length).map(s => `<details><summary>${s.label} · ${s.count}</summary>${s.items.map(x => row(x,day)).join('')}</details>`).join('')}
        <a class="ed-index" href="${edition(day)}">阅读这期日刊 ↗</a>
        <a class="ed-index" href="#/studio/posters">浏览品牌海报 ↗</a>
      </div>
    </div>`;
}

const options = (values, current, captions = {}) => values.map(v =>
  `<option value="${esc(v)}"${v === current ? ' selected' : ''}>${esc(captions[v] || v)}</option>`).join('');

function archive(days, params) {
  const months = [...new Set(days.map(d => d.slice(0,7)))];
  const month = months.includes(params.get('month')) ? params.get('month') : months[0];
  const start = month + '-01';
  const offset = (new Date(start + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(+month.slice(0,4), +month.slice(5), 0)).getUTCDate();
  const dates = days.filter(d => d.startsWith(month));
  return `${nav('today/archive')}<div class="ed-head"><h1>日刊档案</h1>
    <label class="ed-picker">月份<select data-period="#/today/archive?month=">${options(months, month)}</select></label></div>
    <p class="ed-hint">${month.slice(0,4)} 年 ${+month.slice(5)} 月 · 已收录 ${dates.length} 期。选择日期打开当期。</p>
    <div class="ed-calendar">${[...'一二三四五六日'].map(d => '<b>' + d + '</b>').join('')}
      ${'<span></span>'.repeat(offset)}
      ${Array.from({length: count}, (_, i) => {
        const d = shiftDay(start, i);
        return dates.includes(d) ? `<a aria-label="打开 ${d} 日刊" href="${edition(d)}">${i+1}</a>` : `<span>${i+1}</span>`;
      }).join('')}
    </div>
    <a class="ed-index" href="#/today/recap?period=${month}">阅读本月回顾 ↗</a>
    <section class="ed-section"><h2>按期浏览</h2>${dates.map(d => `<div class="ed-day">
      <a href="${edition(d)}">${d}　${week(d)}</a><a href="${plate(d)}">版画 ↗</a></div>`).join('')}</section>`;
}

// Sample the last published edition of each month. At most three requests
// in parallel, with each item's source date retained for historical deep links.
async function recap(days, params, signal) {
  const months = [...new Set(days.map(d => d.slice(0,7)))];
  const years = [...new Set(months.map(d => d.slice(0,4)))];
  const periods = [...months, ...years];
  const period = periods.includes(params.get('period')) ? params.get('period') : months[0];
  const issues = days.filter(d => d.startsWith(period));
  const annual = period.length === 4;
  const end = issues[0];
  const lastDays = months.filter(m => m.startsWith(period)).map(m => issues.find(d => d.startsWith(m)));
  const picked = [];
  let missed = 0;
  for (let i = 0; i < lastDays.length; i += 3) {
    const results = await Promise.allSettled(lastDays.slice(i, i + 3).map(d => getFeed(signal, d === days[0] ? 'latest' : d)));
    if (signal.aborted) return '';
    for (const result of results) {
      if (result.status === 'rejected') { missed++; continue; }
      const feed = result.value;
      picked.push(...feed.items.map(item => ({ ...item, issueDay:feed.date })));
    }
  }
  if (missed === lastDays.length) throw Error('暂时无法读取回顾，请重试。');
  const selected = clean(picked).filter(x => {
    const day = validDay(x.event_date) ? x.event_date : pubDay(x);
    return day.startsWith(period) && day <= end;
  });
  const events = selected.filter(verified);
  const discussions = selected.filter(x => x.confidence === 'community');
  const groups = groupSections(events);
  const heading = annual ? '年度回顾' : '月度回顾';
  const picker = annual ? months.find(m => m.startsWith(period)) : period.slice(0,4);
  return `${nav('today/recap')}<div class="ed-head"><h1>${heading}</h1>
    <label class="ed-picker">时间<select data-period="#/today/recap?period=">${options(periods, period, Object.fromEntries(years.map(y=>[y,y+' 全年'])))}</select></label></div>
    <div class="ed-recap">
      <strong>${period.replace('-', '.')}</strong><div><h2>已出刊 ${issues.length} 期</h2>
      <p>截至 ${end}，按每月最新一期选读汇总，收录 ${events.length} 条同期报道与赛程，另有 ${discussions.length} 则社区讨论。${missed ? '另有 ' + missed + ' 个月暂未加载。' : ''}</p>
      <a href="#/today/recap?period=${picker}">${annual ? '阅读月报' : '阅读年报'} ↗</a></div>
    </div>
    ${groups.map(g => section(g, end, 5)).join('')}
    ${section({label:'同期社区讨论', items:discussions, url:'#/ai/pulse'}, end, 5)}
    <div class="ed-section"><h2>${annual ? '按月浏览' : '翻阅各期'}</h2>
    ${annual ? months.filter(m => m.startsWith(period)).map(m => `<a class="ed-index" href="#/today/recap?period=${m}">${m} 月报<span>${issues.filter(d=>d.startsWith(m)).length} 期 ↗</span></a>`).join('') :
      issues.map(d => `<a class="ed-index" href="${edition(d)}">${d}<span>阅读当期 ↗</span></a>`).join('')}
    </div>${actions('#/today/recap?period='+period,period+' · '+heading)}`;
}

const zones = {
  'Asia/Shanghai':'北京', 'Asia/Tokyo':'东京', 'Asia/Singapore':'新加坡',
  'Asia/Kolkata':'新德里', 'Asia/Dubai':'迪拜', 'Australia/Sydney':'悉尼', 'Pacific/Auckland':'奥克兰',
  'Europe/London':'伦敦', 'Europe/Berlin':'柏林', 'Europe/Paris':'巴黎', 'Africa/Nairobi':'内罗毕',
  'America/New_York':'纽约', 'America/Chicago':'芝加哥', 'America/Los_Angeles':'洛杉矶',
  'America/Sao_Paulo':'圣保罗', 'UTC':'世界时',
};
function nightRoute({ zone, day, hours }) {
  return '#/today/overnight?' + new URLSearchParams({tz:zone, date:day, hours});
}
function nightForm(win) {
  const names = [...new Set([resolveZone().zone, ...Object.keys(zones), win.zone])];
  return `<form class="ed-night-form">
    <label>当地时区<select name="tz">${options(names, win.zone, zones)}</select></label>
    <label>清晨日期<input type="date" name="date" required min="2000-01-01" max="${win.today}" value="${win.day}"></label>
    <label>区间<select name="hours">${options([8,10,12],win.hours,{8:'8 小时',10:'10 小时',12:'12 小时'})}</select></label>
    <button class="ed-primary">查看</button>
  </form>`;
}
async function overnight(days, params, signal) {
  const {zone, fallback} = resolveZone(params.get('tz'));
  const win = nightWindow({zone, date:params.get('date'), hours:params.get('hours')});
  // Two local nights can map to different Beijing issue dates. Use a pair
  // covering the window, including the next morning when it has been published.
  const first = localStamp(win.start).slice(0,10);
  const last = localStamp(win.cutoff).slice(0,10);
  const dates = new Set([days.find(d => d <= last), days.filter(d => d >= last).at(-1)]);
  if (dates.size < 2 || dates.has(undefined)) dates.add(days.find(d => d < last && d >= first));
  const feeds = await Promise.all([...dates].filter(Boolean).sort().reverse().slice(0,2)
    .map(d => getFeed(signal, d === days[0] ? 'latest' : d)));
  const latest = feeds[0];
  const all = clean(feeds.flatMap(x => x.items));
  const entries = entriesInNight(all, win);
  const discussions = entriesInNight(all, win, item => item.confidence === 'community');
  const timeline = items => items.map(x => {
    const feed = feeds.find(f => f.items.some(i => i.id === x.id));
    const ms = instant(x.published_at);
    const time = stampAt(ms).slice(5) + (from !== to ? ' ' + offsetLabel(ms, zone) : '');
    return row(x, feed.date, time);
  }).join('');
  const coverage = instant(latest.updated_at) < win.cutoff;
  const stampAt = ms => localStamp(ms,zone).replace('T',' ');
  const range = stampAt(win.start).slice(5) + ' — ' + stampAt(win.cutoff).slice(5);
  const from = offsetLabel(win.start,zone), to = offsetLabel(win.cutoff,zone);
  const link = nightRoute(win);
  const stats = [{desk:'ai',label:'AI 资讯',count:entries.filter(x => x.desk==='ai').length},
    {desk:'track',label:'田径',count:entries.filter(x => x.desk==='track').length},
    {desk:'talk',label:'社区讨论',count:discussions.length}];
  const state = win.active ? '进行中' : '隔夜汇总';
  const titleLine = (zones[zone] || zone) + ' · ' + range;
  const messages = [
    fallback ? '时区不可用，已改用北京时间。' : '',
    coverage ? '本期尚未覆盖整个时段。' : '',
    '只计有明确发布时间的官方消息、已核实内容和署名报道。时间按所选时区显示。',
  ].join('');
  return `${nav('today/overnight')}<div class="ed-head"><h1>隔夜</h1><span>${state}</span></div>
    ${nightForm(win)}
    <div class="ed-night"><h2>${range}</h2><p>${esc(zone)}　${from === to ? to : from + ' → ' + to}</p></div>
    <div class="ed-turn">
      ${win.day > '2000-01-01' ? `<a href="${esc(nightRoute({...win, day: shiftDay(win.day,-1)}))}">← 前一夜</a>` : '<span></span>'}
      <a href="#/today/overnight">本机时区</a>
      ${win.day < win.today ? `<a href="${esc(nightRoute({...win,day:shiftDay(win.day,1)}))}">后一夜 →</a>` : '<span>最近一夜</span>'}
    </div>
    <p>${messages}</p>${syncNote(latest,win.day !== win.today)}
    ${entries.length || discussions.length ? `<section class="ed-section"><h2>${entries.length ? entries.length+' 条新消息' : '这段夜间还没有收录正式报道'}</h2>
      ${timeline(entries)}</section>
      ${discussions.length ? `<section class="ed-section"><h2>社区在聊</h2><p class="ed-hint">社区原帖单列，不计入新闻时间轴。</p>${timeline(discussions)}</section>`:''}
      <details class="ed-night-card"><summary>打开隔夜卡</summary>
        <div class="ed-gallery">
        <div class="ed-paper" data-size="print">${sheet({ title:'Overnight', day:win.day, stamp:state, stats,
        byline:titleLine, note:'仅统计本时段已收录消息', link:go(link), stories:entries.length ? entries.map(title) : discussions.map(item => '讨论 · ' + title(item)) })}</div>
        <div>${sizePicker()}${printTools('隔夜卡')}</div></div></details>` :
      `<div class="ed-empty"><h2>这段夜间尚未收录新消息</h2><p>可选择其他日期或时区，也可以打开最近一期。</p>
        <a href="${edition(days[0])}">打开最新日刊 ↗</a></div>`}
    ${actions(link,win.day+' · 隔夜 · '+zone)}`;
}

function bind(view, signal) {
  view.querySelector('[data-period]')?.addEventListener('change', event => {
    const select = event.target;
    navigateTo(select.dataset.period + select.value);
  }, { signal });
  const form = view.querySelector('.ed-night-form');
  form?.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const { zone } = resolveZone(data.get('tz'));
    const win = nightWindow({ zone,date:data.get('date'),hours:data.get('hours') });
    navigateTo(nightRoute(win));
  }, { signal });
  form?.elements.tz.addEventListener('change', () => {
    const win = nightWindow({zone:resolveZone(form.elements.tz.value).zone});
    if (form.elements.date.max === form.elements.date.value || form.elements.date.value > win.today) form.elements.date.value = win.today;
    form.elements.date.max = win.today;
  }, { signal });
  view.querySelector('[data-copy]')?.addEventListener('click', event => {
    copyText(go(event.currentTarget.dataset.copy),event.currentTarget);
  }, { signal });
  view.querySelector('[data-share]')?.addEventListener('click', async event => {
    const url = go(event.currentTarget.dataset.share);
    if (!navigator.share) return copyText(url);
    try { await navigator.share({title: document.title, url}); }
    catch (error) { if (error.name !== 'AbortError') toast('无法打开分享，请复制链接。'); }
  }, { signal });
}

export default async function render(view, { key, params, signal }) {
  const index = await getDays(signal);
  if (signal.aborted) return;
  const days = [...new Set(index.map(x => x.date).filter(validDay))].sort().reverse();
  let page, download;
  if (!days.length) {
    page = '<div class="ed-empty"><h1>日刊尚未出刊</h1><a href="#/ai">查看 AI 资讯</a></div>';
  } else if (key === 'today/archive') {
    page = archive(days, params);
  } else if (key === 'today/recap') {
    page = await recap(days, params, signal);
  } else if (key === 'today/overnight') {
    page = await overnight(days, params, signal);
    download = 'overnight-' + (validDay(params.get('date')) ? params.get('date') : days[0]);
  } else {
    const isPlate = key === 'today/plate' || key.startsWith('today/plate/');
    const date = key.split('/')[isPlate ? 2 : 1];
    if (date && !days.includes(date)) {
      page = `${nav('today/archive')}<div class="ed-empty"><h1>这天没有收录日刊</h1>
        <a href="#/today/archive">查看出刊日历 ↗</a></div>`;
    } else {
      const feed = await getFeed(signal, date && date !== days[0] ? date : 'latest');
      if (!validDay(feed.date) || (date && date !== feed.date)) throw Error('日刊日期不符，请重新载入。');
      page = isPlate ? platePage(feed, days) : daily(feed, days);
      if (isPlate) download = 'plate-' + feed.date;
    }
  }
  if (signal.aborted) return;
  view.innerHTML = '<div class="edition">' + page + '</div>';
  bind(view, signal);
  if (download) bindPrint(view, signal, download);
}
