import { NEWS, newsHref } from '../content.js';
import { esc } from '../utils.js';
import { TRACK_EVENTS } from '../track-desk.js';

const datesURL = 'https://www.diamondleague.com/wanda-diamond-league-publishes-2027-calendar/';
const eventsURL = 'https://www.diamondleague.com/wp-content/uploads/2026/10/WDL-2027-allocation-of-disciplines.pdf';
const beijingURL = 'https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/news/wch-beijing-27-timetable';

// 日期均为主办城市的比赛日，不把全天事件换算成观众所在地的开赛时刻。
// englishName 与日期共同生成 UID，保留旧版标识，避免重复导入同一站。
export const CALENDAR_2027 = [
  {
    name: '钻石联赛多哈站', englishName: 'Doha Diamond League',
    startDate: '2027-05-07', endDate: '2027-05-07', location: '多哈，卡塔尔', zone: 'Asia/Qatar',
    highlightNote: '赛季揭幕战，关注女子 100 米和男子 200 米。', source: datesURL
  },
  {
    name: '钻石联赛上海/柯桥站', englishName: 'Shanghai/Keqiao Diamond League',
    startDate: '2027-05-15', endDate: '2027-05-15', location: '上海/柯桥，中国', zone: 'Asia/Shanghai',
    highlightNote: '男子 100 米和女子标枪迎来本赛季首场钻石积分赛。', source: datesURL
  },
  {
    name: '钻石联赛厦门站', englishName: 'Xiamen Diamond League',
    startDate: '2027-05-22', endDate: '2027-05-22', location: '厦门，中国', zone: 'Asia/Shanghai',
    highlightNote: '中国第二站，男子 100 米与女子标枪一周后再赛。', source: datesURL
  },
  {
    name: '钻石联赛伦敦站', englishName: 'London Diamond League',
    startDate: '2027-07-17', endDate: '2027-07-17', location: '伦敦，英国', zone: 'Europe/London',
    highlightNote: '男子 100 米、女子 200 米迎来总决赛前的积分收官战。', source: datesURL
  },
  {
    name: '钻石联赛总决赛', englishName: 'Diamond League Final Zurich',
    startDate: '2027-08-25', endDate: '2027-08-26', location: '苏黎世，瑞士', zone: 'Europe/Zurich',
    highlightNote: '两天决出 32 个单项的赛季冠军。', source: datesURL
  },
  {
    name: '世界田径锦标赛', englishName: 'World Athletics Championships Beijing 27',
    startDate: '2027-09-10', endDate: '2027-09-19', location: '北京鸟巢，中国', zone: 'Asia/Shanghai',
    highlightNote: '男子、女子百米决赛分别安排在 9 月 11 日和 12 日晚。', source: beijingURL
  }
];

function foldLine(line) {
  const encoder = new TextEncoder();
  let folded = '';
  let size = 0;
  // 每行最多 75 个 UTF-8 字节，续行开头的空格也占一个字节。
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      folded += '\r\n ';
      size = 1;
    }
    folded += char;
    size += bytes;
  }
  return folded;
}

function meetLines(meet) {
  const date = value => value.replaceAll('-', '');
  const escapeValue = value => value.replaceAll('\\', '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/[,;]/g, '\$&');
  const end = new Date(meet.endDate + 'T00:00:00Z');
  end.setUTCDate(end.getUTCDate() + 1); // iCalendar 的 DTEND 不包含结束日。
  const uid = meet.englishName.replace(/\W+/g, '-') + '-' + date(meet.startDate);
  return [
    'BEGIN:VEVENT', 'UID:' + uid + '@hlgdw.pages.dev', 'DTSTAMP:20261230T000000Z',
    'TRANSP:TRANSPARENT',
    'DTSTART;VALUE=DATE:' + date(meet.startDate),
    'DTEND;VALUE=DATE:' + date(end.toISOString().slice(0, 10)),
    'SUMMARY:' + escapeValue(meet.name), 'LOCATION:' + escapeValue(meet.location),
    'DESCRIPTION:' + escapeValue(meet.highlightNote), 'URL:' + meet.source,
    'END:VEVENT'
  ];
}

// 单站与合集共享 UID、日期、来源及折行规则。赛程有调整时同步版本时间和静态合集。
export function calendarText(meets = CALENDAR_2027) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HLGDW//Track Calendar//ZH',
    ...meets.flatMap(meetLines), 'END:VCALENDAR', ''
  ].map(foldLine).join('\r\n');
}

function downloadICS(meet) {
  const content = calendarText([meet]);
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  link.href = url;
  link.download = meet.name.replaceAll('/', '-') + '.ics';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function stories() {
  const featured = NEWS.findIndex(article => article.id === 'su-bingtian-tokyo-983');
  const lead = featured < 0 ? '' : `
    <a class="track-lead" href="${esc(newsHref(featured))}" title="${esc(NEWS[featured].title)}">
      <img class="track-photo" src="/su-bingtian.jpg" width="1920" height="1280" loading="eager" fetchpriority="high"
           alt="身穿中国队红色队服的苏炳添在跑道上握拳庆祝">
      <img class="track-mark" src="/assets/hlgdw-logo.svg" alt="HLGDW">
      <div class="track-lead-copy">
        <p>东京奥运会 · 男子百米半决赛</p>
        <h2><strong>9.83<small> 秒</small></strong>苏炳添在东京的那一枪</h2>
      </div>
    </a>`;
  const headlines = NEWS.map((article, index) => {
    if (index === featured) return '';
    const topic = article.tag.split('·').at(-1).trim();
    // 优先在标点后断行，避免窄屏把人名和成绩拆开。
    const title = article.title.split(/(?<=[，：])/u)
      .map(part => `<span>${esc(part)}</span>`).join('');
    return `<li>
      <a href="${esc(newsHref(index))}">
        <span>${esc(topic)}</span>
        <h3>${title}</h3>
      </a>
    </li>`;
  }).join('');
  return `<div class="track-stories">
    ${lead}
    <section class="track-news" aria-labelledby="track-news-title">
      <h2 id="track-news-title">专题与战报</h2>
      <ul role="list">${headlines}</ul>
    </section>
  </div>`;
}

function meetRow(meet, index) {
  const start = meet.startDate.slice(5).replace('-', '.');
  const end = meet.endDate === meet.startDate ? '' : `–<time datetime="${meet.endDate}">${meet.endDate.slice(-2)}</time>`;
  // 专题详情按赛事名称匹配；缺少专题数据时不影响原赛历与 .ics。
  const detailEvent = (TRACK_EVENTS || []).find(item => item.calendarName === meet.name && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug));
  const detail = detailEvent
    ? `<a class="track-detail-link" href="#/track/event/${esc(detailEvent.slug)}" aria-label="查看${esc(meet.name)}赛事详情">详情 <span aria-hidden="true">→</span></a>`
    : '';
  return `<li class="track-meet" tabindex="-1" id="meet-${index}" aria-labelledby="meet-title-${index}">
    <div class="track-date"><time datetime="${meet.startDate}">${start}</time>${end}</div>
    <div class="track-meet-title"><h3 id="meet-title-${index}"><a href="#/track?event=${index}">${esc(meet.name)}</a></h3><span>${esc(meet.location)}</span></div>
    <p>${esc(meet.highlightNote)}</p>
    <div class="track-actions">
      <button type="button" class="save-item" data-save="#/track?event=${index}" data-title="${esc(meet.name)}" data-kind="赛事">收藏</button>
      <button type="button" class="ics-btn" data-ics="${index}" aria-label="下载${esc(meet.name)}日历（.ics）" title="下载日历文件">
        <span aria-hidden="true">↓</span> .ics
      </button>
      ${detail}
    </div>
  </li>`;
}

// 使用比赛地时区规则计算当地零点，避免伦敦、苏黎世的夏令时和访客时区改变倒计时。
function midnight(date, zone, addDay = 0) {
  const target = Date.parse(date + 'T00:00:00Z') + addDay * 86400000;
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23'
  });
  const parts = Object.fromEntries(fmt.formatToParts(target).map(p => [p.type, p.value]));
  const local = Date.UTC(+parts.year, parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return target - (local - target);
}

const windows = CALENDAR_2027.map(m => ({
  start: midnight(m.startDate, m.zone), end: midnight(m.endDate, m.zone, 1)
}));

export function meetStatus(index, now = Date.now()) {
  const which = index ?? windows.findIndex(m => m.end > now);
  const bounds = windows[which];
  if (!bounds || now >= bounds.end) return { index: which, text: '已结束' };
  if (now >= bounds.start) return { index: which, text: '比赛日' };
  const seconds = Math.ceil((bounds.start - now) / 1000);
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  return { index: which, text: `${Math.floor(seconds / 86400)}天 ${clock}` };
}

function countdown(root, signal, selected) {
  const rows = root.querySelectorAll('.track-meet');
  const display = root.querySelector('#cd');
  const label = root.querySelector('.track-clock-label');
  let active;
  let timer;
  function tick() {
    clearTimeout(timer);
    if (signal.aborted) return;
    const { index, text } = meetStatus(selected);
    if (active !== index) {
      rows[active]?.removeAttribute('aria-current');
      active = index;
      rows[index]?.setAttribute('aria-current', 'true');
      label.textContent = index < 0 ? '本页赛事已结束' : CALENDAR_2027[index].name;
    }
    display.hidden = index < 0;
    display.textContent = text;
    if (text !== '已结束' && !document.hidden) timer = setTimeout(tick, 1000 - Date.now() % 1000);
  }
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  document.addEventListener('visibilitychange', tick, { signal });
  tick();
}

export default function render(page, { signal, params }) {
  const raw = params?.get('event');
  const selected = /^\d+$/.test(raw) && Number(raw) < windows.length ? Number(raw) : undefined;
  page.innerHTML = `<div class="track-page">
    <header class="track-heading">
      <h1>田径频道</h1>
      <nav class="track-shortcuts" aria-label="田径频道分区">
        <a href="#/track?view=calendar">2027 赛历</a>
        <a href="#/track-desk">田径资料台</a>
        <a class="track-lab-link" href="#/track-lab">百米实验室 <span aria-hidden="true">→</span></a>
      </nav>
    </header>
    ${stories()}
    <nav class="track-quick" aria-label="田径应用">
      <a href="#/training">训练日</a>
      <a href="#/pb">个人成绩</a>
      <a href="#/tools">田径工具箱</a>
      <a href="#/bib">纪念号码布</a>
      <a href="#/pace">制作节奏卡</a>
      <a href="#/region/hefei">合肥地区</a>
    </nav>
    <section class="track-calendar" aria-labelledby="track-calendar-title">
      <header>
        <div>
          <h2 id="track-calendar-title" tabindex="-1">2027 重点赛历</h2>
          <p>按举办地当地时间倒数至首日零点，发枪时间请查官方赛程。</p>
        </div>
        <div class="track-clock">
          <span class="track-clock-label"></span>
          <span id="cd" role="timer" aria-live="off"></span>
        </div>
      </header>
      <div class="track-download">
        <a class="btn ghost" href="/downloads/calendar.ics" download="HLGDW-2027.ics">下载全部 6 场赛历</a>
        <span>ICS 全天事件 · 导入后请以官方更新为准</span>
      </div>
      <ol role="list">${CALENDAR_2027.map(meetRow).join('')}</ol>
      <div class="track-sources">
        <span>官方赛程</span>
        <a href="${beijingURL}" target="_blank" rel="noopener noreferrer">世界田联 · 北京世锦赛 <time datetime="2026-11-12">2026.11.12</time></a>
        <a href="${eventsURL}" target="_blank" rel="noopener noreferrer">钻石联赛 · 项目表 PDF <time datetime="2026-10-15">2026.10.15 版</time></a>
        <a href="${datesURL}" target="_blank" rel="noopener noreferrer">钻石联赛 · 赛历 <time datetime="2026-10-12">2026.10.12</time></a>
      </div>
    </section>
  </div>`;
  const calendar = page.querySelector('.track-calendar');
  calendar.addEventListener('click', event => {
    const button = event.target.closest('button[data-ics]');
    if (button) downloadICS(CALENDAR_2027[Number(button.dataset.ics)]);
  }, { signal });
  countdown(calendar, signal, selected);
  if (selected === undefined && params?.get('view') === 'calendar') {
    calendar.querySelector('#track-calendar-title').focus({ preventScroll: true });
    calendar.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  if (selected !== undefined) {
    const row = calendar.querySelector('#meet-' + selected);
    row.classList.add('is-target');
    const detail = document.createElement('small');
    detail.className = 'track-focus-time';
    detail.textContent = '比赛地首日零点倒计时';
    const clock = calendar.querySelector('.track-clock');
    clock.prepend(detail);
    row.append(clock);
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
}
