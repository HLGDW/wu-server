import { NEWS, newsHref } from '../content.js';
import { esc } from '../utils.js';

const datesURL = 'https://www.diamondleague.com/wanda-diamond-league-publishes-2027-calendar/';
const eventsURL = 'https://www.diamondleague.com/wp-content/uploads/2026/10/WDL-2027-allocation-of-disciplines.pdf';
const beijingURL = 'https://www.worldathletics.org/en/news/wch-beijing-27-timetable';

// 日期均为主办城市的比赛日，不把全天事件换算成观众所在地的开赛时刻。
// englishName 与日期共同生成 UID，保留旧版标识，避免重复导入同一站。
export const CALENDAR_2027 = [
  {
    name: '钻石联赛多哈站', englishName: 'Doha Diamond League',
    startDate: '2027-05-07', endDate: '2027-05-07', location: '多哈，卡塔尔',
    highlightNote: '赛季揭幕战，关注女子 100 米和男子 200 米。', source: datesURL
  },
  {
    name: '钻石联赛上海/柯桥站', englishName: 'Shanghai/Keqiao Diamond League',
    startDate: '2027-05-15', endDate: '2027-05-15', location: '上海/柯桥，中国',
    highlightNote: '男子 100 米和女子标枪迎来本赛季首场钻石积分赛。', source: datesURL
  },
  {
    name: '钻石联赛厦门站', englishName: 'Xiamen Diamond League',
    startDate: '2027-05-22', endDate: '2027-05-22', location: '厦门，中国',
    highlightNote: '中国第二站，男子 100 米与女子标枪一周后再赛。', source: datesURL
  },
  {
    name: '钻石联赛伦敦站', englishName: 'London Diamond League',
    startDate: '2027-07-17', endDate: '2027-07-17', location: '伦敦，英国',
    highlightNote: '男子 100 米、女子 200 米争夺总决赛前的末站积分。', source: datesURL
  },
  {
    name: '钻石联赛总决赛', englishName: 'Diamond League Final Zurich',
    startDate: '2027-08-25', endDate: '2027-08-26', location: '苏黎世，瑞士',
    highlightNote: '两天决出 32 个单项的赛季冠军。', source: datesURL
  },
  {
    name: '世界田径锦标赛', englishName: 'World Athletics Championships Beijing 27',
    startDate: '2027-09-10', endDate: '2027-09-19', location: '北京鸟巢，中国',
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

function downloadICS(meet) {
  const date = value => value.replaceAll('-', '');
  const escapeValue = value => value.replaceAll('\\', '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/[,;]/g, '\\$&');
  const end = new Date(meet.endDate + 'T00:00:00Z');
  end.setUTCDate(end.getUTCDate() + 1); // iCalendar 的 DTEND 不包含结束日。
  const uid = meet.englishName.replace(/\W+/g, '-') + '-' + date(meet.startDate);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const content = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HLGDW//Track Calendar//ZH',
    'BEGIN:VEVENT', 'UID:' + uid + '@hlgdw.pages.dev', 'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + date(meet.startDate),
    'DTEND;VALUE=DATE:' + date(end.toISOString().slice(0, 10)),
    'SUMMARY:' + escapeValue(meet.name), 'LOCATION:' + escapeValue(meet.location),
    'DESCRIPTION:' + escapeValue(meet.highlightNote), 'URL:' + meet.source,
    'END:VEVENT', 'END:VCALENDAR', ''
  ].map(foldLine).join('\r\n');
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
      <img src="/su-bingtian.jpg" width="1920" height="1280" loading="eager" fetchpriority="high"
           alt="身穿中国队红色队服的苏炳添在跑道上握拳庆祝">
      <div class="track-lead-copy">
        <p>编辑精选 <span>东京奥运会 · 男子百米半决赛</span></p>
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
      <h2 id="track-news-title">往期专题与战报</h2>
      <ul role="list">${headlines}</ul>
    </section>
  </div>`;
}

function meetRow(meet, index) {
  const start = meet.startDate.slice(5).replace('-', '.');
  const end = meet.endDate === meet.startDate ? '' : `–<time datetime="${meet.endDate}">${meet.endDate.slice(-2)}</time>`;
  return `<li class="track-meet">
    <div class="track-date"><time datetime="${meet.startDate}">${start}</time>${end}</div>
    <div class="track-meet-title"><h3>${esc(meet.name)}</h3><span>${esc(meet.location)}</span></div>
    <p>${esc(meet.highlightNote)}</p>
    <button type="button" class="ics-btn" data-ics="${index}" aria-label="下载${esc(meet.name)}日历（.ics）" title="下载日历文件">
      <span aria-hidden="true">↓</span> .ics
    </button>
  </li>`;
}

function countdown(root, signal) {
  const rows = root.querySelectorAll('.track-meet');
  const display = root.querySelector('#cd');
  const label = root.querySelector('.track-clock-label');
  const dates = CALENDAR_2027.map(meet => ({
    start: Date.parse(meet.startDate + 'T00:00:00'),
    end: Date.parse(meet.endDate + 'T23:59:59.999')
  }));
  let active;
  let timer;
  function tick() {
    if (signal.aborted) return;
    const now = Date.now();
    const next = dates.findIndex(({ end }) => end >= now);
    if (active !== next) {
      rows[active]?.removeAttribute('aria-current');
      active = next;
      rows[next]?.setAttribute('aria-current', 'true');
      label.textContent = next < 0 ? '本页赛事已结束' : CALENDAR_2027[next].name;
    }
    if (next < 0) {
      display.hidden = true;
      return;
    }
    const seconds = Math.max(0, Math.ceil((dates[next].start - now) / 1000));
    const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
    display.textContent = seconds ? `${Math.floor(seconds / 86400)}天 ${clock}` : '比赛日';
    timer = setTimeout(tick, seconds ? 1000 - now % 1000 : dates[next].end - now + 1);
  }
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  tick();
}

export default function render(page, { signal }) {
  page.innerHTML = `<div class="track-page">
    <header class="track-heading">
      <h1>田径频道</h1>
      <a class="track-lab-link" href="#/track-lab">百米计时对比 <span aria-hidden="true">→</span></a>
    </header>
    ${stories()}
    <section class="track-calendar" aria-labelledby="track-calendar-title">
      <header>
        <div>
          <h2 id="track-calendar-title">2027 重点赛历</h2>
          <p>按设备本地时间倒计时至比赛日零点。</p>
        </div>
        <div class="track-clock">
          <span class="track-clock-label"></span>
          <span id="cd" role="timer" aria-live="off"></span>
        </div>
      </header>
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
  countdown(calendar, signal);
}
