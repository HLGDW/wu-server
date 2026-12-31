import { athletes, meets } from '../data/sports.js';
import { esc, copyText, publicLink } from '../utils.js';
import { CALENDAR_2027, downloadICS, meetStatus, calendarFile, calendarValue, saveCalendar } from './track.js';

const beijing = 'Asia/Shanghai';
const official = new Map([
  ['official', '赛事官网'], ['schedule', '完整赛程'], ['results', '官方成绩'],
  ['tickets', '票务'], ['watch', '观赛渠道']
]);

function sourceLink({ label, url }) {
  try {
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.username || target.password) return '';
    return `<a href="${esc(target.href)}" target="_blank" rel="noopener noreferrer">${esc(label)}
      <small>${esc(target.hostname.replace(/^www\./, ''))} ↗</small></a>`;
  } catch { return ''; }
}

function credits(row) {
  return `<details class="sp-credits">
    <summary>原始资料与核实记录 <small>${esc(row.verifiedAt)}</small></summary>
    <ul role="list">${row.sources.map(source => `<li>${sourceLink(source)}</li>`).join('')}</ul>
    ${row.scheduleCheckedAt ? `<p>赛历日期复核于 ${esc(row.scheduleCheckedAt)}。票务和参赛信息请以主办方最新公告为准。</p>` : ''}
  </details>`;
}

function trail(section, href, current) {
  return `<nav class="sp-trail" aria-label="面包屑">
    <a href="#/home">首页</a><a href="#/track">田径</a>
    <a href="${href}">${section}</a><span aria-current="page">${esc(current)}</span>
  </nav>`;
}

function actions(row, kind, primary, studio) {
  const runner = kind === 'athletes';
  const path = '#/' + kind + '/' + row.slug;
  const card = '#/studio/' + (runner ? 'athlete' : 'meet') + '?' + new URLSearchParams({
    title: row.name, ...studio
  });
  return `<div class="sp-actions">${primary}
    <a class="btn ${primary ? 'ghost' : 'primary'}" href="${esc(card)}">制作${runner ? '成绩' : '赛事'}卡</a>
    <button type="button" class="save-item" data-save="${esc(path)}" data-kind="${runner ? '运动员' : '赛事'}" data-title="${esc(row.name)}">收藏</button>
    <button type="button" class="btn ghost" data-copy-sport="${esc(path)}">复制链接</button>
  </div>`;
}

function nextLinks(links, back) {
  return `<section class="sp-next">
    <h2>还可以看看</h2>
    <div>${links.map(([href, label]) => `<a href="${esc(href)}">${esc(label)} <span aria-hidden="true">→</span></a>`).join('')}</div>
  </section>
  <div class="td-detail-foot"><a class="btn ghost" data-route-back href="${back}">← 返回</a></div>`;
}

function hero(value, unit, caption, extra = '') {
  return `<div class="sp-board">
    <img src="/assets/hlgdw-logo.svg" alt="HLGDW" width="1521" height="534">
    <p class="sp-mark">${esc(value)}<small>${esc(unit)}</small></p>
    <p>${esc(caption)}</p>${extra}
  </div>`;
}

function renderAthlete(a) {
  const top = a.results[0];
  const page = '#/track?tab=athletes';
  const related = [];
  if (a.story) related.push(['#/news/' + a.story, a.name + ' · 赛场报道']);
  const meet = meets.find(m => m.slug === a.relatedMeet);
  if (meet) related.push(['#/meets/' + meet.slug, '2027 ' + meet.name]);
  for (const person of athletes.filter(other => other !== a)
    .sort((x, y) => Number(y.country === a.country) - Number(x.country === a.country)).slice(0, 2)) {
    related.push(['#/athletes/' + person.slug, person.name + ' · 运动员档案']);
  }
  const race = a.race
    ? `<a class="btn primary" href="#/race-lab?vs=${esc(a.race)}">第九道 · 同场模拟</a>` : '';
  const rows = [...a.results].sort((x, y) => y.date.localeCompare(x.date)).map(row => {
    const wind = row.wind == null ? '' : `<span>风速 ${row.wind > 0 ? '+' : ''}${row.wind.toFixed(1)} m/s</span>`;
    return `<li>
      <div><time datetime="${row.date}">${row.date}</time><h3>${esc(row.meet)}</h3></div>
      <div><span>${esc(row.event)}</span><strong>${esc(row.mark)}<small>${esc(a.unit)}</small></strong></div>
      <div><span>${esc(row.note)}</span>${wind}${sourceLink(row.source)}</div>
    </li>`;
  }).join('');
  return `<article class="sp-page sp-athlete">
    ${trail('运动员', page, a.name)}
    <header class="sp-head">
      <div>
        <p class="sp-kicker">${esc(a.country)} · ${esc(top.event)}</p>
        <h1 tabindex="-1">${esc(a.name)}</h1>
        <p class="sp-en" lang="en">${esc(a.englishName)}</p>
        <p class="sp-summary">${esc(a.summary)}</p>
        ${actions(a, 'athletes', race, {
          value: top.mark + ' ' + a.unit, detail: top.event + ' · ' + top.meet, note: top.date + ' · ' + top.note
        })}
      </div>
      ${hero(top.mark, a.unit, top.meet, `<small>正式成绩 · ${esc(top.date)}</small>`)}
    </header>
    <section class="sp-section">
      <h2>赛场记录</h2>
      <ol role="list" class="sp-records">${rows}</ol>
      <p class="sp-aside">仅列所选场次的正式成绩。${a.race
        ? '第九道采用研究分段与插值模型，模拟位置不计入本表。'
        : '未收录的项目与分段不作推算。'}</p>
    </section>
    <div data-city-link></div>
    ${credits(a)}${nextLinks(related, page)}
  </article>`;
}

// Convert a competition-local clock setting to an instant, independently of the
// browser's own offset. This also handles summer time on the London/Zurich dates.
const clocks = new Map();
function parts(utc, zone) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }));
  return Object.fromEntries(clocks.get(zone).formatToParts(utc).map(x => [x.type, x.value]));
}

export function localInstant(date, clock, zone) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(clock)) return null;
  const desired = date + 'T' + clock + ':00Z';
  const target = Date.parse(desired);
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0, 10) !== date) return null;
  let instant = target;
  for (let i = 0; i < 3; i++) {
    const p = parts(instant, zone);
    const offset = target - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    if (offset === 0) return instant;
    instant += offset;
  }
  return null;
}

export function displayClock(utc, zone) {
  const { month, day, hour, minute } = parts(utc, zone);
  return `${month} 月 ${day} 日  ${hour}:${minute}`;
}

// Round start times have their own stable identifiers. End times are not
// published here, so no duration, finish timestamp or alarm is inferred.
export function roundCalendar(m) {
  if (!m.timetable.length) return '';
  return calendarFile(m.timetable.flatMap(round => {
    const timestamp = localInstant(round.date, round.time, m.zone);
    if (timestamp === null) throw new RangeError('赛程时间无效');
    const utc = new Date(timestamp).toISOString().replace(/[-:]/g, '').replace('.000', '');
    return [
      'BEGIN:VEVENT', 'UID:' + m.slug + '-' + round.id + '@hlgdw.pages.dev',
      'DTSTAMP:' + m.scheduleCheckedAt.replaceAll('-', '') + 'T000000Z',
      'DTSTART:' + utc, 'TRANSP:TRANSPARENT',
      'SUMMARY:' + calendarValue(m.name + ' · ' + round.event),
      'LOCATION:' + calendarValue(m.location),
      'DESCRIPTION:此时间为轮次开始时间，请在赛前复核赛会时间表。',
      'URL:' + m.scheduleSource.url, 'END:VEVENT'
    ];
  }));
}

function timeSwitch(m) {
  const dates = [];
  const day = new Date(m.startDate + 'T00:00:00Z');
  const end = Date.parse(m.endDate + 'T00:00:00Z');
  for (; day.getTime() <= end && dates.length < 31; day.setUTCDate(day.getUTCDate() + 1)) {
    dates.push(day.toISOString().slice(0, 10));
  }
  return `<section class="sp-section sp-zone">
    <div><h2>观赛时间换算</h2><p>查到赛程后，填入比赛地时间即可换算。初始值为示例，实际发枪时间请查官方赛程。</p></div>
    <div class="sp-zone-fields">
      <label>比赛日<select data-zone-date>${dates.map(date => `<option value="${date}">${date}</option>`).join('')}</select></label>
      <label>当地时间<input type="time" value="20:00" data-zone-time required></label>
      <output aria-live="polite" data-zone-output></output>
    </div>
  </section>`;
}

function wireClock(view, m, index, signal) {
  const date = view.querySelector('[data-zone-date]');
  const input = view.querySelector('[data-zone-time]');
  const result = view.querySelector('[data-zone-output]');
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const update = () => {
    const utc = localInstant(date.value, input.value, m.zone);
    if (utc === null) {
      result.textContent = '请填写有效时间。';
      return;
    }
    const viewer = zone && zone !== beijing
      ? ' · 设备当地 ' + displayClock(utc, zone) : '';
    result.textContent = '北京 ' + displayClock(utc, beijing) + viewer;
  };
  for (const field of [date, input]) field.addEventListener('input', update, { signal });
  update();
  const timer = view.querySelector('[role=timer]');
  let tick;
  function refresh() {
    clearTimeout(tick);
    if (signal?.aborted || document.hidden) return;
    const { text } = meetStatus(index);
    timer.textContent = text;
    if (text !== '已结束') tick = setTimeout(refresh, 1000 - Date.now() % 1000);
  }
  document.addEventListener('visibilitychange', refresh, { signal });
  signal?.addEventListener('abort', () => clearTimeout(tick), { once: true });
  refresh();
}

function renderMeet(m, calendar) {
  const page = '#/track?tab=calendar';
  const dates = m.startDate.slice(5).replace('-', '.') + (m.endDate === m.startDate ? '' : '–' + m.endDate.slice(8));
  const ics = '<button type="button" class="btn primary td-ics-btn">下载 .ics</button>';
  const row = ([value, label]) => `<li><span>${esc(value)}</span>${esc(label)}</li>`;
  const current = meets.indexOf(m);
  const related = athletes.filter(a => a.relatedMeet === m.slug)
    .map(a => ['#/athletes/' + a.slug, '往届回顾 · ' + a.name]);
  for (const idx of [current + 1, current - 1, current + 2, current - 2]) {
    if (meets[idx] && related.length < 3) related.push(['#/meets/' + meets[idx].slug, meets[idx].name]);
  }
  return `<article class="sp-page td-detail sp-meet" data-event="${esc(m.slug)}">
    ${trail('赛历与赛事', page, m.name)}
    <header class="sp-head">
      <div>
        <p class="sp-kicker">${esc(m.location)} · ${esc(m.zone)}</p>
        <h1 tabindex="-1">${esc(m.name)}</h1>
        <p class="sp-en" lang="en">${esc(m.englishName)}</p>
        <p class="sp-summary">${esc(calendar.highlightNote)}</p>
        ${actions(m, 'meets', ics, { value: dates, detail: m.location, note: '2027 · ' + m.englishName })}
        <small class="sp-aside">按比赛地日历日导出全天事件。<a href="/downloads/calendar.ics" download="HLGDW-2027.ics">下载全部六场 ↓</a></small>
      </div>
      ${hero(dates, '', '2027 · 距比赛地首日零点', '<strong role="timer" aria-live="off"></strong>')}
    </header>
    <div class="sp-cols sp-section">
      <section><h2>赛事看点</h2>
        <p>${esc(m.summary)}</p>
        <ul class="sp-points">${m.highlights.map(text => `<li>${esc(text)}</li>`).join('')}</ul>
      </section>
      <section><h2>赛程节点</h2>
        <ol role="list" class="sp-days">${m.schedule.map(item => row([item.date.slice(5), item.label])).join('')}</ol>
        <div class="sp-source">${sourceLink(m.scheduleSource)}<small>日期核实于 ${esc(m.scheduleCheckedAt)}</small></div>
      </section>
    </div>
    ${m.timetable.length ? `<section class="sp-section">
      <h2>百米七个轮次 · 北京时间</h2>
      <ol class="sp-days" role="list">${m.timetable.map(t => row([t.date.slice(5) + '  ' + t.time, t.event])).join('')}</ol>
      <p class="sp-aside">单独导入轮次开始时间，日历按设备时区显示。组别、道次和临时调整请查世界田联分项赛程。</p>
      <button type="button" class="btn ghost sp-rounds" data-ics-rounds>下载百米分项日历 .ics</button>
    </section>` : ''}
    ${timeSwitch(m)}
    <section class="sp-section"><h2>官方入口</h2>
      <p class="sp-aside">本站不预填参赛名单或赛果，成绩以主办方发布为准。</p>
      <div class="sp-channels">${Object.entries(m.officialLinks).map(([key, url]) =>
        official.has(key) ? sourceLink({ url, label: official.get(key) }) : '').join('')}</div>
    </section>
    <div data-city-link></div>
    ${credits(m)}${nextLinks(related, page)}
  </article>`;
}

// A city can go live independently. A missing city or offline data must not
// prevent a race calendar, a saved result or an athlete profile from opening.
async function addCity(view, row, signal) {
  if (!row.city) return;
  let city;
  try {
    const { findCity } = await import('../city/index.js');
    city = findCity(row.city);
  } catch { return; }
  if (signal?.aborted || !city) return;
  const host = view.querySelector('[data-city-link]');
  if (!host) return;
  const image = city.photo;
  const src = image.hero || image.thumb || image.src;
  const name = row.city === 'shanghai' ? '上海城市特辑 · 具体办赛地点以官方赛程为准' : row.cityName + '城市特辑';
  host.innerHTML = `<a class="sp-city" href="#/region/${esc(row.city)}" data-focus-key="city-${esc(row.city)}">
    <img src="/${esc(src)}" srcset="/${esc(image.thumb || src)} 480w, /${esc(src)} 960w" sizes="(max-width: 620px) 92vw, 960px" width="${image.width}" height="${image.height}" alt="${esc(image.alt)}" loading="lazy">
    <span><strong lang="en">${esc(city.en)}</strong>${esc(name)} ↗</span></a>
    <small class="sp-aside">摄影 ${esc(image.author)} · ${sourceLink({ label: image.license, url: image.licenseUrl })} · ${sourceLink({ label: '图片来源', url: image.url })}</small>`;
}

export default async function render(view, { key = '', signal } = {}) {
  const athlete = /^athletes\/([a-z0-9-]+)$/.exec(key);
  const event = /^(?:meets|track\/event)\/([a-z0-9-]+)$/.exec(key);
  const row = athlete ? athletes.find(a => a.slug === athlete[1]) : meets.find(m => m.slug === event?.[1]);
  const index = row && event ? CALENDAR_2027.findIndex(m => m.name === row.calendarName) : -1;
  if (!row || (event && index < 0)) {
    view.innerHTML = '<section class="error-state"><p>404</p><h1>没有这份田径档案</h1><a class="btn primary" data-route-back href="#/track">返回田径频道</a></section>';
    return;
  }
  view.innerHTML = athlete ? renderAthlete(row) : renderMeet(row, CALENDAR_2027[index]);
  const copy = view.querySelector('[data-copy-sport]');
  copy.addEventListener('click', () => copyText(publicLink(copy.dataset.copySport), copy), { signal });
  if (event) {
    view.querySelector('.td-ics-btn').addEventListener('click', () => downloadICS(CALENDAR_2027[index]), { signal });
    view.querySelector('[data-ics-rounds]')?.addEventListener('click', () =>
      saveCalendar(roundCalendar(row), 'HLGDW-Beijing-2027-100m.ics'), { signal });
    wireClock(view, row, index, signal);
  }
  await addCity(view, row, signal);
}
