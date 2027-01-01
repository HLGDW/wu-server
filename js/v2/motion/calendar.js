import { cityForMeet } from '../../x/world-season.js';
import { esc } from '../../utils.js';
import { calendarText, saveCalendar } from '../../pages/track.js';
import { calendarDate, controls, source } from './format.js';
import { season, eventLink, dateInZone, matchDates, seriesLabels } from './season.js';

function grid({month, day, ...rest}) {
  if (!month) return '';
  const events = matchDates(season, rest);
  const [y,m] = month.split('-').map(Number);
  const offset = (new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
  const total = new Date(Date.UTC(y,m,0)).getUTCDate();
  const cells = Array.from({length: total}, (_,i) => {
    const iso = month + '-' + String(i+1).padStart(2,'0');
    const on = matchDates(events,{ day: iso });
    if (!on.length) return `<span>${i+1}</span>`;
    const text = m + '月' + (i+1) + '日，' + on.map(row => row.name).join('、');
    return `<button type="button" data-mt-day="${iso}" aria-label="${esc(text)}" title="${esc(text)}" aria-pressed="${day === iso}">${i+1}</button>`;
  });
  return `<section class="mt-grid" aria-label="${m} 月比赛日">
    <p>${m} 月 · 当地日期<span>选择比赛日过滤，再按取消</span></p>
    ${[...'一二三四五六日'].map(d=>`<b>${d}</b>`).join('')}${'<i></i>'.repeat(offset)}${cells.join('')}
  </section>`;
}

function cityLink(row) {
  const city = cityForMeet(row);
  return city ? `<a class="mt-city" href="#/world/cities/${city.slug}">${city.name} · 城市巡礼 ↗</a>` : '';
}

function meeting(row) {
  const today = dateInZone(row.zone);
  const phase = row.endDate < today ? '已过赛期' : row.startDate <= today ? '比赛日' : '已排期';
  return `<li class="mt-event">
    <a href="${eventLink(row)}" data-mt-item>
      <time datetime="${row.startDate}">${calendarDate(row)}</time>
      <span><b>${esc(row.name)}</b><small>${esc(row.location)} · ${esc(row.zone)}</small></span>
    </a>
    <div>${cityLink(row)}${source(row.source,row.sourceName)}<small>${phase} · ${row.verifiedAt} 核对</small></div>
    <button type="button" data-mt-calendar="${row.slug}" aria-label="下载${esc(row.name)}日历">＋ 日历</button>
  </li>`;
}

function detail(row) {
  const sourceLabel = row.sourceName + ' · 赛历';
  return `<section class="mt-detail">
    <p class="mt-meta">${seriesLabels[row.series]} · ${esc(row.location)}</p>
    <h2>${esc(row.name)}</h2><p lang="en">${esc(row.englishName)}</p>
    <strong>${calendarDate(row)}</strong>
    <p>2027 年当地比赛日 · ${esc(row.zone)}</p>
    <p class="mt-mute">${esc(row.highlightNote)}</p>
    <div class="mt-row"><button type="button" class="btn primary" data-mt-calendar="${row.slug}">加入日历 .ics</button>
      ${source(row.source, sourceLabel)} ${cityLink(row)}</div>
    <small>核对于 ${row.verifiedAt} · 以官方最新公告为准</small>
    <a class="mt-back" href="#/track/calendar" data-route-back>← 返回赛历</a>
  </section>`;
}

export function calendar(root, route) {
  const { params, signal } = route;
  const selected = season.find(row => row.slug === params.get('meet'));
  let active;
  if (selected) {
    root.insertAdjacentHTML('beforeend', detail(selected));
  } else {
    root.insertAdjacentHTML('beforeend', `<nav class="mt-world" aria-label="赛历与城市">
      <a href="#/world/cities">城市巡礼 →</a><a href="#/world/cities/beijing">北京</a>
      <a href="#/world/cities/paris">巴黎</a><a href="#/world/cities/doha">多哈</a>
      <a href="#/world/cities/hefei">合肥</a><a href="#/region">经典城市</a>
    </nav>`);
    const months = Array.from({length:12},(_,i)=>['2027-' + String(i+1).padStart(2,'0'), (i+1) + ' 月']);
    root.insertAdjacentHTML('beforeend', `<p class="mt-mute">${params.has('meet') ? '未找到指定赛事。' : ''}按主办城市的日历日展示，赛程以官方最新公告为准。</p>`);
    active = controls(root, route, [['series','全部赛事',Object.entries(seriesLabels)],['month','全年',months]],
      '搜索城市或赛事', values => matchDates(season,values), (rows,values,total) => `
        ${grid(values)}
        <div class="mt-row"><p role="status">共 ${total} 场${values.day ? ' · ' + esc(values.day) : ''}</p>
          ${total ? `<button type="button" data-mt-calendar="all">下载${total === season.length ? '全部' : '筛选结果'} .ics ↓</button>` : ''}
        </div>
        <ul class="mt-list" role="list">${rows.map(meeting).join('')}</ul>`);
  }
  root.insertAdjacentHTML('beforeend','<p class="mt-mute" data-mt-error role="alert" hidden></p>');
  root.addEventListener('click', event => {
    const slug = event.target.closest('[data-mt-calendar]')?.dataset.mtCalendar;
    if (!slug) return;
    const rows = slug === 'all' ? active() : season.filter(row=>row.slug===slug);
    if (!rows.length) return;
    const error = root.querySelector('[data-mt-error]');
    try {
      saveCalendar(calendarText(rows), 'HLGDW-' + (slug === 'all' ? '2027' : slug) + '.ics');
      error.hidden = true;
    } catch {
      error.hidden = false;
      error.textContent = '无法下载，请复制比赛地日期。' + rows.map(r => r.name + ' ' + r.startDate + ' 至 ' + r.endDate).join(' · ');
      error.scrollIntoView({block:'nearest'});
    }
  }, {signal});
}
