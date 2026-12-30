// 田径资料台：规则、赛事专题、战报导读、权威官网与两个纯前端工具。
// 数据来自 ../track-desk.js；js/main.js 把 track-desk 与 track-event 两个路由交给本模块。
import { esc } from '../utils.js';
import {
  TRACK_DESK_UPDATED, TRACK_RULES, TRACK_EVENTS, TRACK_NEWS, TRACK_OFFICIAL_LINKS
} from '../track-desk.js';
import { CALENDAR_2027, calendarText } from './track.js';

const text = value => typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
const list = value => Array.isArray(value) ? value : [];
const pad2 = n => String(n).padStart(2, '0');
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const okSlug = value => SLUG.test(value);

export function externalURL(value) {
  const raw = text(value);
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch { return ''; }
}

export function hostOf(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch { return ''; }
}

const normDate = value => {
  const s = text(value);
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s) ? s : '';
};
const dateText = value => {
  const s = text(value);
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})/.exec(s);
  return m ? m[1] + '.' + m[2] + '.' + m[3] : s;
};
function timeTag(value) {
  const s = text(value);
  return normDate(s) ? '<time datetime="' + s + '">' + dateText(s) + '</time>' : esc(s);
}
function rangeTag(start, end) {
  const s = normDate(start), e = normDate(end);
  if (!s && !e) return '日期待确认';
  if (!e || e === s) return timeTag(s || e);
  if (!s) return timeTag(e);
  if (s.slice(0, 4) === e.slice(0, 4)) {
    return '<time datetime="' + s + '">' + dateText(s) + '</time>–<time datetime="' + e + '">' + e.slice(5).replace('-', '.') + '</time>';
  }
  return '<time datetime="' + s + '">' + dateText(s) + '</time>–<time datetime="' + e + '">' + dateText(e) + '</time>';
}
function todayString(now = new Date()) {
  return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
}

// ---------- 数据归一化（按 ../track-desk.js 导出契约，防御字段缺失） ----------
const OFFICIAL_KEYS = [['official', '官方'], ['schedule', '赛程'], ['results', '结果'], ['tickets', '票务'], ['watch', '直播']];
const AUTH_CATEGORIES = [['world', '世界田联'], ['china', '中国官方'], ['governing', '管理机构'], ['event', '赛事官网']];

const rules = list(TRACK_RULES).map(rule => {
  const basis = list(rule?.basis).map(item => {
    const url = externalURL(item?.url);
    return url ? { label: text(item?.label) || hostOf(url) || '官方依据', url } : null;
  }).filter(Boolean);
  return {
    slug: text(rule?.slug),
    title: text(rule?.title) || '未命名规则',
    category: text(rule?.category) || '规则',
    summary: text(rule?.summary),
    keyPoints: list(rule?.keyPoints).map(text).filter(Boolean),
    basis,
    verifiedAt: text(rule?.verifiedAt)
  };
});

const events = list(TRACK_EVENTS).map(ev => {
  const links = {};
  for (const [key] of OFFICIAL_KEYS) links[key] = externalURL(ev?.officialLinks?.[key]);
  return {
    slug: text(ev?.slug),
    name: text(ev?.name) || '未命名赛事',
    englishName: text(ev?.englishName),
    calendarName: text(ev?.calendarName),
    level: text(ev?.level),
    cycle: text(ev?.cycle),
    startDate: text(ev?.startDate),
    endDate: text(ev?.endDate) || text(ev?.startDate),
    location: text(ev?.location),
    zone: text(ev?.zone),
    summary: text(ev?.summary),
    highlights: list(ev?.highlights).map(text).filter(Boolean),
    schedule: list(ev?.schedule).map(item => typeof item === 'string'
      ? { date: '', label: text(item) }
      : {
          date: text(item?.date),
          label: text(item?.label) || text(item?.title) || text(item?.name) || text(item?.text)
        }).filter(item => item.date || item.label),
    officialLinks: links,
    sources: list(ev?.sources).map(src => {
      const url = externalURL(src?.url);
      return url ? { label: text(src?.label) || hostOf(url), url } : null;
    }).filter(Boolean),
    verifiedAt: text(ev?.verifiedAt)
  };
});

const news = list(TRACK_NEWS).map(item => ({
  id: text(item?.id),
  title: text(item?.title) || '未命名导读',
  date: text(item?.date),
  sourceName: text(item?.sourceName) || '来源未标注',
  sourceUrl: externalURL(item?.sourceUrl),
  summary: text(item?.summary),
  points: list(item?.points).map(text).filter(Boolean),
  tag: text(item?.tag) || '导读',
  verifiedAt: text(item?.verifiedAt)
}));
const newsSorted = [...news].sort((a, b) => text(b.date).localeCompare(text(a.date)));

const authorities = list(TRACK_OFFICIAL_LINKS).map(item => {
  const url = externalURL(item?.url);
  if (!url) return null;
  return {
    name: text(item?.name) || hostOf(url),
    url,
    category: text(item?.category),
    note: text(item?.note),
    verifiedAt: text(item?.verifiedAt)
  };
}).filter(Boolean);

const knownDates = [
  text(TRACK_DESK_UPDATED),
  ...rules.map(r => r.verifiedAt), ...events.map(e => e.verifiedAt),
  ...news.map(n => n.verifiedAt), ...authorities.map(a => a.verifiedAt)
].filter(Boolean).sort();
const updated = text(TRACK_DESK_UPDATED) || knownDates.at(-1) || '';

// ---------- 通用片段 ----------
function extLink(url, label, className = '') {
  const href = externalURL(url);
  if (!href) return '';
  const host = hostOf(href);
  return '<a class="' + esc(('td-ext ' + className).trim()) + '" href="' + esc(href) +
    '" target="_blank" rel="noopener noreferrer">' + esc(label) +
    (host ? ' <span class="td-domain">' + esc(host) + '<span aria-hidden="true"> ↗</span></span>' : '') +
    '<span class="sr-only">（外部网站，新窗口打开）</span></a>';
}

function eventStatus(ev, today = todayString()) {
  const s = normDate(ev.startDate), e = normDate(ev.endDate) || s;
  if (!s) return { key: 'tbd', label: '日期待确认' };
  if (today < s) return { key: 'upcoming', label: '未开始' };
  if (today > e) return { key: 'done', label: '已结束' };
  return { key: 'live', label: '进行中' };
}
function statusBadge(ev, today) {
  const st = eventStatus(ev, today);
  return '<span class="td-status is-' + st.key + '">' + esc(st.label) + '</span>';
}
function emptyNote(message) {
  return '<p class="td-empty">' + esc(message) + '</p>';
}
function focusHeading(view) {
  const heading = view.querySelector('h1');
  if (heading) {
    heading.tabIndex = -1;
    try { heading.focus({ preventScroll: true }); } catch { /* 忽略不支持 preventScroll 的环境 */ }
  }
}

function downloadMeetICS(meet) {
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

// ---------- 纯函数：风速与记录完整性（可单独在 Node 中测试） ----------
export const WIND_EVENTS = [
  { id: '100m', label: '100 米（室外）', applies: true, appliesNote: '室外 100 米需要测风：从发令枪闪光或烟起计 10 秒，官方值 ≤ +2.0 m/s 才可计入纪录、达标与默认口径 PB/SB。' },
  { id: '200m', label: '200 米（室外）', applies: true, appliesNote: '室外 200 米需要测风：通常从首名运动员进入直道起计 10 秒，官方值 ≤ +2.0 m/s 才可计入纪录、达标与默认口径 PB/SB。' },
  { id: '110mh', label: '110 米栏（男子）', applies: true, appliesNote: '110 米栏需要测风：计 13 秒，官方值 ≤ +2.0 m/s 才可计入纪录、达标与默认口径 PB/SB。' },
  { id: '100mh', label: '100 米栏（女子）', applies: true, appliesNote: '100 米栏需要测风：计 13 秒，官方值 ≤ +2.0 m/s 才可计入纪录、达标与默认口径 PB/SB。' },
  { id: 'lj', label: '跳远', applies: true, appliesNote: '跳远需要测风：计 5 秒，官方值 ≤ +2.0 m/s 才可计入纪录、达标与默认口径 PB/SB。' },
  { id: 'tj', label: '三级跳远', applies: true, appliesNote: '三级跳远需要测风：计 5 秒，官方值 ≤ +2.0 m/s 才可计入纪录、达标与默认口径 PB/SB。' },
  { id: '60m', label: '60 米（室内短道）', applies: false, note: '室内短道项目不设风速合规判定。若为室外 60 米且赛会另设测风，以赛会竞赛规程与裁判为准。' },
  { id: '400m', label: '400 米 / 400 米栏', applies: false, note: '400 米与 400 米栏不设风速测量，无需按 +2.0 m/s 上限判定。' },
  { id: 'middle', label: '800 米及以上', applies: false, note: '800 米及以上径赛项目不设风速测量，无需按 +2.0 m/s 上限判定。' },
  { id: 'combined', label: '十项全能 / 七项全能', applies: false, note: '全能项目按分项判定：世界纪录口径要求需测风分项的代数和平均 ≤ +2.0 m/s，资格标准另有单项 ≤ +4.0 m/s 或平均 ≤ +2.0 m/s 的口径；本工具只判定单项。' },
  { id: 'throws', label: '铅球 / 铁饼 / 链球 / 标枪', applies: false, note: '投掷项目不设风速测量，成绩不受 +2.0 m/s 风速上限约束。' },
  { id: 'vertical', label: '跳高 / 撑竿跳高', applies: false, note: '跳高与撑竿跳高不设风速测量，成绩不受 +2.0 m/s 风速上限约束。' }
];

export const PERF_EVENTS = [
  { id: '60', label: '60 米', min: 5.5, max: 25, wind: 'none' },
  { id: '100', label: '100 米', min: 8, max: 45, wind: 'required' },
  { id: '200', label: '200 米', min: 15, max: 90, wind: 'required' },
  { id: '400', label: '400 米', min: 35, max: 200, wind: 'none' },
  { id: '800', label: '800 米', min: 90, max: 420, wind: 'none' },
  { id: '1500', label: '1 500 米', min: 180, max: 900, wind: 'none' },
  { id: '5000', label: '5 000 米', min: 600, max: 2400, wind: 'none' },
  { id: '10000', label: '10 000 米', min: 1200, max: 5400, wind: 'none' }
];

export const VENUES = [
  { id: 'outdoor-standard', label: '室外标准田径场（400 米）' },
  { id: 'outdoor-other', label: '室外非标准场地' },
  { id: 'indoor-short', label: '室内短道（200 米）' },
  { id: 'road', label: '公路赛道' },
  { id: 'unknown', label: '不确定 / 其他' }
];

export function parseWind(raw) {
  let s = text(raw)
    .replace(/[＋]/g, '+')
    .replace(/[－−–—]/g, '-')
    .replace(/[。]/g, '.')
    .replace(/\u3000/g, ' ')
    .replace(/ /g, '');
  if (!s) return { ok: false, error: '请填写风速读数。' };
  if (/^[+-]?[0-9]+\.[0-9]{3,}$/.test(s)) return { ok: false, error: '风速最多保留两位小数，例如 +2.03 或 -0.6。' };
  const m = /^([+-]?)([0-9]+)(?:\.([0-9]{1,2}))?$/.exec(s);
  if (!m) return { ok: false, error: '请输入数字形式的风速，例如 +1.2、-0.6 或 2.03。' };
  const sign = m[1] === '-' ? -1 : 1;
  const whole = Number(m[2]);
  const frac = ((m[3] || '') + '00').slice(0, 2);
  const cents = sign * (whole * 100 + Number(frac));
  if (whole > 1000 || cents < -2000 || cents > 2000) {
    return { ok: false, error: '风速读数超出 -20.00 至 +20.00 m/s 的合理范围，请检查输入。' };
  }
  const display = (cents < 0 ? '-' : cents > 0 ? '+' : '') + (Math.abs(cents) / 100).toFixed(2);
  return { ok: true, cents, display };
}

// 技术规则 17.12：以 0.1 m/s 记录，向正方向进位到下一个 0.1；第二位小数为 0 时保持不变。
export function assessWind(cents) {
  const tenths = Math.ceil(cents / 10);
  const official = tenths === 0 ? '0.0' : (tenths > 0 ? '+' : '-') + (Math.abs(tenths) / 10).toFixed(1);
  return { tenths, official, legal: tenths <= 20, rounded: tenths * 10 !== cents };
}

export function formatPerf(seconds) {
  if (seconds >= 60) {
    const total = Math.round(seconds * 100);
    const mins = Math.floor(total / 6000);
    const rem = (total - mins * 6000) / 100;
    return mins + ':' + rem.toFixed(2).padStart(5, '0');
  }
  return seconds.toFixed(2);
}

export function parsePerformance(raw) {
  const s = text(raw).replace(/[：]/g, ':').replace(/[。]/g, '.').replace(/[，,]/g, '').replace(/ /g, '');
  if (!s) return { ok: false, error: '请填写成绩（秒，或 分:秒）。' };
  if (/^[0-9]+\.[0-9]{3,}$/.test(s)) return { ok: false, error: '成绩最多保留两位小数（例如 9.86）。' };
  let seconds = NaN;
  const m = /^([0-9]{1,3}):([0-9]{1,2})(?:\.([0-9]{1,2}))?$/.exec(s);
  if (m) {
    const mins = Number(m[1]), sec = Number(m[2]);
    if (sec >= 60) return { ok: false, error: '分:秒格式中，秒数必须小于 60。' };
    seconds = mins * 60 + sec + Number(((m[3] || '') + '00').slice(0, 2)) / 100;
  } else if (/^[0-9]+(?:\.[0-9]{1,2})?$/.test(s)) {
    seconds = Number(s);
  } else {
    return { ok: false, error: '成绩请填秒数（如 9.86）或 分:秒（如 14:30.00），最多两位小数。' };
  }
  if (!Number.isFinite(seconds) || seconds <= 0) return { ok: false, error: '成绩必须大于 0 秒。' };
  if (seconds > 86400) return { ok: false, error: '成绩超出 24 小时，请检查单位是否为秒。' };
  return { ok: true, seconds: Math.round(seconds * 100) / 100 };
}

export function completenessCheck(input = {}, now = new Date()) {
  const fieldErrors = {};
  const gaps = [];
  const reminders = [];
  const ev = PERF_EVENTS.find(item => item.id === input.eventId);
  if (!ev) fieldErrors.event = '请选择项目。';
  const perf = parsePerformance(input.performanceRaw);
  if (!perf.ok) fieldErrors.performance = perf.error;
  const timing = input.timing === 'electronic' || input.timing === 'hand' ? input.timing : '';
  if (!timing) fieldErrors.timing = '请选择计时方式（电子计时或手计时）。';
  const venue = VENUES.find(item => item.id === input.venueId);
  if (!venue) fieldErrors.venue = '请选择场地规格。';
  const todayStr = todayString(now);
  const dateStr = text(input.dateRaw);
  if (!dateStr) fieldErrors.date = '请选择比赛日期。';
  else if (!normDate(dateStr) || Number.isNaN(Date.parse(dateStr + 'T00:00:00Z')) ||
    new Date(dateStr + 'T00:00:00Z').toISOString().slice(0, 10) !== dateStr) {
    fieldErrors.date = '日期格式应为 YYYY-MM-DD。';
  } else if (dateStr > todayStr) fieldErrors.date = '比赛日期不能晚于今天（' + todayStr + '）。';
  else if (dateStr < '1896-01-01') fieldErrors.date = '日期早于 1896 年，请核对是否输入有误。';

  const windRaw = text(input.windRaw);
  let wind = null;
  let windState = 'none';
  if (ev) {
    if (ev.wind === 'required') {
      if (!windRaw) windState = 'missing';
      else {
        const parsed = parseWind(windRaw);
        if (!parsed.ok) fieldErrors.wind = parsed.error;
        else {
          wind = { ...parsed, ...assessWind(parsed.cents) };
          windState = wind.legal ? 'legal' : 'assisted';
        }
      }
    } else if (windRaw) {
      const parsed = parseWind(windRaw);
      if (!parsed.ok) fieldErrors.wind = parsed.error;
      else {
        wind = { ...parsed, ...assessWind(parsed.cents) };
        windState = wind.legal ? 'legal' : 'assisted';
      }
    }
  }

  const labels = { event: '项目', performance: '成绩', timing: '计时方式', date: '日期', venue: '场地', wind: '风速' };
  for (const key of ['event', 'performance', 'timing', 'date', 'venue', 'wind']) {
    if (fieldErrors[key]) gaps.push({ field: labels[key], text: fieldErrors[key] });
  }
  if (ev && ev.wind === 'required' && !windRaw && !fieldErrors.wind) {
    gaps.push({ field: '风速', text: '需要测风的项目缺少风速读数（缺测）；按默认口径不计入 PB/SB，仅可作全条件参考。' });
  }

  if (ev && perf.ok && (perf.seconds < ev.min || perf.seconds > ev.max)) {
    reminders.push('成绩 ' + perf.seconds + ' 秒超出 ' + ev.label + ' 的常见区间（约 ' + ev.min + '–' + ev.max + ' 秒），请确认单位是秒、项目选择无误。');
  }
  if (timing === 'hand' && perf.ok) {
    const recorded = Math.ceil(perf.seconds * 10 - 1e-9) / 10;
    if (Math.abs(recorded - perf.seconds) > 1e-9) {
      reminders.push('手计时按规则应进位到 0.1 秒记录：' + formatPerf(perf.seconds) + ' 秒 → ' + recorded.toFixed(1) + ' 秒；请以官方成绩单的记载为准。');
    } else {
      reminders.push('手计时成绩按 0.1 秒精度记载；默认口径不把手计时计入 PB/SB。');
    }
  }
  if (ev && venue) {
    const outdoor = venue.id === 'outdoor-standard' || venue.id === 'outdoor-other';
    if (ev.id === '60' && outdoor) {
      reminders.push('60 米通常为室内短道项目；室外 60 米请核对赛会是否另设测风，并以赛会规程为准。');
    }
    if (venue.id === 'indoor-short') {
      reminders.push(ev.id === '60'
        ? '室内短道成绩需与室外成绩分开分组记录。'
        : '室内短道成绩须与室外成绩分开分组；200 米及以上的短道成绩不适用于部分达标与排名口径。');
      if (ev.id === '60' && windRaw && !fieldErrors.wind) {
        reminders.push('室内短道不测风：填写的风速仅作备注，不参与判定。');
      }
    }
    if (venue.id === 'outdoor-other') reminders.push('非标准场地：请记录跑道长度与规格，并与 400 米标准场地成绩分开分组。');
    if (venue.id === 'road') reminders.push('所选项目为场地赛，场地却为公路赛道，请核对；场地赛与路跑成绩不可共用 PB/SB 分组。');
    if (venue.id === 'unknown') reminders.push('场地规格不确定：PB/SB 必须按场地规格分组，请补齐标准场地、室内短道或非标准场地等信息。');
    if (ev.wind === 'required' && windState === 'legal') {
      reminders.push('风速合规：官方记录值 ' + wind.official + ' m/s，未超过 +2.0 m/s 上限（仍需满足计时方式、赛事级别等条件）。');
    }
    if (windState === 'assisted') {
      reminders.push(ev.wind === 'required'
        ? '超风速：官方记录值 ' + wind.official + ' m/s 超过 +2.0 m/s，不计入 PB/SB、纪录与达标，仅可作全条件参考。'
        : (ev.id === '60' && outdoor)
          ? '室外 60 米填写的风速 ' + wind.official + ' m/s 超过 +2.0 m/s；请核对赛会测风要求，建议仅作全条件参考，不计入 PB/SB。'
          : '填写的风速 ' + wind.official + ' m/s 超过 +2.0 m/s；该项目通常不设测风要求，此处仅作备注，不参与判定。');
    }
  }
  if (ev && windState === 'missing') {
    reminders.push('风速缺测：需测风项目缺少读数，默认不计入 PB/SB，仅可作全条件参考。');
  }

  reminders.push('PB/SB 默认口径：只收电子计时（排除手计时）、需测风项目风速官方值 ≤ +2.0 m/s 且非缺测；超风速或缺测仅可作全条件参考。');
  reminders.push('PB/SB 需按完整规格分组：项目 × 年龄组（U18 / U20 / 公开组 / 大师组）× 场地规格（室外 / 室内短道）× 器械重量与栏高；不同规格不可混用。');
  reminders.push('建议同时保存：赛事名称与级别（达标一般需 Category C 及以上）、轮次、官方成绩单链接，以及风速原始读数与来源。');
  reminders.push('世界田联不定义 PB/SB，以上为本站默认口径；本检查仅作提示，不是合规证书，最终以官方成绩单、裁判与规则原文为准。');

  const complete = Object.keys(fieldErrors).length === 0;
  const exclusions = [];
  if (complete) {
    if (timing === 'hand') exclusions.push('手计时：默认排除出 PB/SB（手计时只作参考成绩）。');
    if (ev.wind === 'required' && windState === 'missing') exclusions.push('风速缺测：默认排除出 PB/SB，仅可作全条件参考。');
    if (ev.wind === 'required' && windState === 'assisted') exclusions.push('超风速（官方 ' + wind.official + ' m/s）：不计入 PB/SB、纪录与达标，仅可作全条件参考。');
    if (ev.id === '60' && venue && (venue.id === 'outdoor-standard' || venue.id === 'outdoor-other') && windState === 'assisted') {
      exclusions.push('室外 60 米风速超限（官方 ' + wind.official + ' m/s）：建议只作全条件参考，不计入 PB/SB。');
    }
  }
  const eligible = complete && exclusions.length === 0;
  let headline = '';
  if (!complete) headline = '还不能判定：请先补齐或修正标出的字段。';
  else if (eligible) headline = '字段齐全，按默认口径可计入 PB/SB 候选。';
  else headline = '字段齐全，但按默认口径暂不计入 PB/SB。';

  return {
    ok: complete, eligible, fieldErrors, gaps, reminders, exclusions, headline,
    event: ev || null, wind, windState, performance: perf.ok ? perf : null,
    timing: timing || null, venue: venue || null, date: dateStr, today: todayStr
  };
}

// ---------- 资料台中心页 ----------
function ruleCard(rule) {
  const body = '<div class="td-card-top"><span class="td-chip">' + esc(rule.category) + '</span></div>' +
    '<h3>' + esc(rule.title) + '</h3>' +
    (rule.summary ? '<p class="td-card-text">' + esc(rule.summary) + '</p>' : '') +
    '<span class="td-more" aria-hidden="true">→</span>';
  return okSlug(rule.slug)
    ? '<a class="td-rule-card" href="#/track-desk/' + esc(rule.slug) + '">' + body + '</a>'
    : '<div class="td-rule-card">' + body + '</div>';
}

function eventCard(ev, today) {
  const body = '<div class="td-card-top">' +
    (ev.level ? '<span class="td-chip">' + esc(ev.level) + '</span>' : '<span></span>') +
    statusBadge(ev, today) + '</div>' +
    '<h3>' + esc(ev.name) + '</h3>' +
    (ev.englishName ? '<p class="td-card-en" lang="en">' + esc(ev.englishName) + '</p>' : '') +
    '<dl class="td-facts">' +
      '<div><dt>日期</dt><dd>' + rangeTag(ev.startDate, ev.endDate) + '</dd></div>' +
      '<div><dt>地点</dt><dd>' + esc(ev.location || '地点待确认') + '</dd></div>' +
      (ev.cycle ? '<div><dt>周期</dt><dd>' + esc(ev.cycle) + '</dd></div>' : '') +
    '</dl>' +
    '<span class="td-more" aria-hidden="true">→</span>';
  return okSlug(ev.slug)
    ? '<a class="td-event-card" href="#/track/event/' + esc(ev.slug) + '">' + body + '</a>'
    : '<div class="td-event-card">' + body + '</div>';
}

function newsCard(item) {
  const title = okSlug(item.id)
    ? '<h3><a href="#/track-desk/news/' + esc(item.id) + '">' + esc(item.title) + '</a></h3>'
    : '<h3>' + esc(item.title) + '</h3>';
  return '<li class="td-news-item">' +
    '<div class="td-news-meta">' + timeTag(item.date) +
      '<span class="td-chip">' + esc(item.tag) + '</span>' +
      '<span>来源：' + esc(item.sourceName) + '</span></div>' +
    title +
    (item.summary ? '<p class="td-card-text">' + esc(item.summary) + '</p>' : '') +
  '</li>';
}

function authorityGroups() {
  const groups = AUTH_CATEGORIES.map(([key, label]) => ({
    key, label, items: authorities.filter(item => item.category === key)
  }));
  const unknown = authorities.filter(item => !AUTH_CATEGORIES.some(([key]) => key === item.category));
  if (unknown.length) groups.push({ key: 'other', label: '其他官方入口', items: unknown });
  return groups.filter(group => group.items.length);
}

function authoritiesMarkup() {
  const groups = authorityGroups();
  if (!groups.length) return emptyNote('权威官网入口正在整理。');
  return '<div class="td-authorities">' + groups.map(group => {
    const items = group.items.map(item =>
      '<li class="td-auth-item">' +
        extLink(item.url, item.name, 'td-auth-link') +
        (item.note ? '<p class="td-auth-note">' + esc(item.note) + '</p>' : '') +
        '<p class="td-auth-date">核实于 ' + timeTag(item.verifiedAt || updated) + '</p>' +
      '</li>').join('');
    return '<section class="td-auth-group" aria-labelledby="td-auth-' + esc(group.key) + '">' +
      '<h3 id="td-auth-' + esc(group.key) + '">' + esc(group.label) + '</h3>' +
      '<ul role="list">' + items + '</ul></section>';
  }).join('') + '</div>';
}

function optionsFrom(items, selected = '') {
  return items.map(([value, label]) =>
    '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>').join('');
}

const deskSections = [
  ['rules', '规则'], ['events', '赛事'], ['news', '导读'],
  ['official', '官网'], ['tools', '判定工具'], ['sources', '资料说明']
];

function deskURL(key) {
  return key === 'rules' ? '#/track-desk' : '#/track-desk?section=' + key;
}

function deskMarkup(section) {
  const navigation = deskSections.map(([key, label]) =>
    '<a href="' + deskURL(key) + '"' + (key === section ? ' aria-current="page"' : '') + '>' + label + '</a>'
  ).join('');
  const today = todayString();
  const counts = rules.length + ' 条规则 · ' + events.length + ' 场赛事专题 · ' + news.length + ' 篇战报与导读 · ' + authorities.length + ' 个权威入口';
  const ruleCards = rules.length ? rules.map(ruleCard).join('') : emptyNote('规则资料正在整理。');
  const eventCards = events.length ? events.map(ev => eventCard(ev, today)).join('') : emptyNote('赛事专题正在整理。');
  const newsCards = newsSorted.length ? newsSorted.map(newsCard).join('') : '<li>' + emptyNote('战报与导读正在整理。') + '</li>';

  const windEventOptions = WIND_EVENTS.map(ev => '<option value="' + esc(ev.id) + '">' + esc(ev.label) + '</option>').join('');
  const perfEventOptions = PERF_EVENTS.map(ev => '<option value="' + esc(ev.id) + '">' + esc(ev.label) + '</option>').join('');
  const venueOptions = optionsFrom(VENUES.map(v => [v.id, v.label]));

  return '<div class="td-page">' +
    '<header class="td-hero">' +
      '<h1>田径资料台</h1>' +
      '<p class="td-updated">核实于 ' + timeTag(updated) + '</p>' +
      '<nav class="td-zone" aria-label="田径资料台分区">' + navigation + '</nav>' +
    '</header>' +

    '<section class="td-section" id="rules" aria-labelledby="td-rules-title">' +
      '<header><div><h2 id="td-rules-title">规则与判定</h2>' +
      '<p>收录 ' + rules.length + ' 条规则，可查原文与核实日期。</p></div></header>' +
      '<div class="td-grid td-grid-rules">' + ruleCards + '</div>' +
    '</section>' +

    '<section class="td-section" id="events" aria-labelledby="td-events-title">' +
      '<header><div><h2 id="td-events-title">赛事专题</h2>' +
      '<p>2027 年共 ' + events.length + ' 场重点赛事，可单独下载赛历。</p></div></header>' +
      '<div class="td-grid td-grid-events">' + eventCards + '</div>' +
    '</section>' +

    '<section class="td-section" id="news" aria-labelledby="td-news-title">' +
      '<header><div><h2 id="td-news-title">最新战报与导读</h2>' +
      '<p>共 ' + news.length + ' 篇，按发布日期从新到旧排列。</p></div></header>' +
      '<ul class="td-news-list" role="list">' + newsCards + '</ul>' +
    '</section>' +

    '<section class="td-section" id="official" aria-labelledby="td-official-title">' +
      '<header><div><h2 id="td-official-title">权威官网</h2>' +
      '<p>共 ' + authorities.length + ' 个入口，点击可在新窗口打开官网。</p></div></header>' +
      authoritiesMarkup() +
    '</section>' +

    '<section class="td-section" id="tools" aria-labelledby="td-tools-title">' +
      '<header><div><h2 id="td-tools-title">风速与成绩判定</h2>' +
      '<p>仅在本机计算，不保存输入。以裁判和官方成绩单为准。</p></div></header>' +
      '<div class="td-tools-grid">' +

        '<form class="td-tool" id="td-wind-form" novalidate aria-labelledby="td-wind-title">' +
          '<header class="td-tool-head">' +
            '<h3 id="td-wind-title">风速合规判定</h3>' +
            '<p class="td-tool-desc">把仪表读数按“向正方向进位到 0.1 m/s”折算为官方记录值，再对照 +2.0 m/s 上限。</p>' +
          '</header>' +
          '<div class="td-field">' +
            '<label for="td-wind-event">项目</label>' +
            '<select id="td-wind-event" name="windEvent">' + windEventOptions + '</select>' +
            '<p class="td-hint" id="td-wind-event-hint"></p>' +
          '</div>' +
          '<div class="td-field" id="td-wind-field">' +
            '<label for="td-wind-value">风速读数（m/s）</label>' +
            '<input id="td-wind-value" name="windValue" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="10" placeholder="如 +1.2、-0.6、2.03" aria-describedby="td-wind-hint td-wind-error">' +
            '<p class="td-hint" id="td-wind-hint">支持正负号与一位或两位小数，例如 +2.00、+2.03、-0.4；合理范围 -20.00 至 +20.00。</p>' +
            '<p class="td-error" id="td-wind-error" role="alert" hidden></p>' +
          '</div>' +
          '<button class="btn ghost td-submit" type="submit">判定风速</button>' +
          '<div class="td-tool-result" id="td-wind-result" role="status" aria-live="polite" aria-atomic="true"></div>' +
        '</form>' +

        '<form class="td-tool" id="td-perf-form" novalidate aria-labelledby="td-perf-title">' +
          '<header class="td-tool-head">' +
            '<h3 id="td-perf-title">成绩记录完整性检查</h3>' +
            '<p class="td-tool-desc">检查一条径赛成绩是否具备进入默认口径 PB/SB 候选的字段，列出需要补齐的项目与分组提醒。</p>' +
          '</header>' +
          '<div class="td-tool-grid2">' +
            '<div class="td-field">' +
              '<label for="td-perf-event">项目</label>' +
              '<select id="td-perf-event" name="perfEvent">' + perfEventOptions + '</select>' +
              '<p class="td-error" id="td-perf-event-error" role="alert" hidden></p>' +
            '</div>' +
            '<div class="td-field">' +
              '<label for="td-perf-performance">成绩（秒，或 分:秒）</label>' +
              '<input id="td-perf-performance" name="performance" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="12" placeholder="如 9.86 或 14:30.00" aria-describedby="td-perf-performance-hint td-perf-performance-error">' +
              '<p class="td-hint" id="td-perf-performance-hint">电子计时最多两位小数；手计时按 0.1 秒记载。</p>' +
              '<p class="td-error" id="td-perf-performance-error" role="alert" hidden></p>' +
            '</div>' +
            '<div class="td-field">' +
              '<label for="td-perf-timing">计时方式</label>' +
              '<select id="td-perf-timing" name="timing">' +
                '<option value="">请选择</option>' +
                '<option value="electronic">电子计时（FAT）</option>' +
                '<option value="hand">手计时（HT）</option>' +
              '</select>' +
              '<p class="td-error" id="td-perf-timing-error" role="alert" hidden></p>' +
            '</div>' +
            '<div class="td-field">' +
              '<label for="td-perf-date">比赛日期</label>' +
              '<input id="td-perf-date" name="date" type="date">' +
              '<p class="td-error" id="td-perf-date-error" role="alert" hidden></p>' +
            '</div>' +
            '<div class="td-field">' +
              '<label for="td-perf-venue">场地规格</label>' +
              '<select id="td-perf-venue" name="venue">' +
                '<option value="">请选择</option>' + venueOptions +
              '</select>' +
              '<p class="td-error" id="td-perf-venue-error" role="alert" hidden></p>' +
            '</div>' +
            '<div class="td-field">' +
              '<label for="td-perf-wind">风速（选填，m/s）</label>' +
              '<input id="td-perf-wind" name="perfWind" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="10" placeholder="如 +0.4、-1.2" aria-describedby="td-perf-wind-hint td-perf-wind-error">' +
              '<p class="td-hint" id="td-perf-wind-hint"></p>' +
              '<p class="td-error" id="td-perf-wind-error" role="alert" hidden></p>' +
            '</div>' +
          '</div>' +
          '<button class="btn ghost td-submit" type="submit">检查记录</button>' +
          '<div class="td-tool-result" id="td-perf-result" role="status" aria-live="polite" aria-atomic="true"></div>' +
        '</form>' +
      '</div>' +
    '</section>' +

    '<section class="td-section" id="sources" aria-labelledby="td-sources-title">' +
      '<header><div><h2 id="td-sources-title">来源与核实说明</h2>' +
      '<p>所有外部链接均经人工核验，并在新窗口打开。</p></div></header>' +
      '<div class="td-notes">' +
        '<dl class="td-notes-list">' +
          '<div><dt>核实日期</dt><dd>' + timeTag(updated) + '（Asia/Shanghai）</dd></div>' +
          '<div><dt>覆盖范围</dt><dd>' + esc(counts) + '</dd></div>' +
          '<div><dt>规则口径</dt><dd>中文为要点整理，条款以世界田联现行英文规则与官方页面版本为准。风速按“向正方向进位到 0.1 m/s”记录，单项官方值不超过 +2.0 m/s 才可计入纪录；示例：+2.00 → +2.0 合规，+2.03 → +2.1 超限，-2.03 → -2.0 合规。</dd></div>' +
          '<div><dt>PB/SB 口径</dt><dd>世界田联不定义 PB/SB。本站默认只收电子计时、风速合规（官方值 ≤ +2.0 m/s 且非缺测）的成绩，并按项目、年龄组、器械/栏高与场地规格分组；该口径不是合规证书。</dd></div>' +
          '<div><dt>工具边界</dt><dd>两个工具均在浏览器本地计算，不上传、不保存输入；结果只作提示，不替代裁判、官方成绩单与竞赛规程。</dd></div>' +
          '<div><dt>外链说明</dt><dd>外部事实均附来源链接、域名与核实日期；赛事日期、赛程与票务状态以官方页面为准，可能调整。发现失效链接可通过<a href="#/contact">联系反馈</a>告知。</dd></div>' +
        '</dl>' +
      '</div>' +
    '</section>' +
    '<nav class="td-related" aria-label="更多田径应用">' +
      '<a href="#/track">田径频道</a>' +
      '<a href="#/track?view=calendar">2027 赛历</a>' +
      '<a href="#/pb">个人成绩</a>' +
      '<a href="#/tools">田径工具箱</a>' +
      '<a href="#/region/hefei">合肥地区</a>' +
    '</nav>' +
  '</div>';
}

function clearError(input, error) {
  if (error) { error.hidden = true; error.textContent = ''; }
  if (input) input.removeAttribute('aria-invalid');
}
function setError(input, error, message) {
  if (error) { error.textContent = message; error.hidden = false; }
  if (input) input.setAttribute('aria-invalid', 'true');
}

function showWindNotApplicable(box, ev) {
  box.replaceChildren();
  const wrap = document.createElement('div');
  wrap.className = 'td-verdict is-neutral';
  const title = document.createElement('strong');
  title.textContent = '不适用：' + ev.label + ' 不按 +2.0 m/s 上限判定';
  const detail = document.createElement('p');
  detail.className = 'td-verdict-detail';
  detail.textContent = ev.note;
  wrap.append(title, detail);
  box.append(wrap);
}

function showWindResult(box, ev, parsed) {
  const assessed = assessWind(parsed.cents);
  box.replaceChildren();
  const verdict = document.createElement('div');
  verdict.className = 'td-verdict ' + (assessed.legal ? 'is-ok' : 'is-bad');
  const label = document.createElement('p');
  label.className = 'eyebrow2';
  label.textContent = ev.label + ' · 判定结果';
  const figure = document.createElement('p');
  figure.className = 'td-figure';
  figure.textContent = assessed.official + ' m/s';
  const title = document.createElement('strong');
  title.textContent = assessed.legal
    ? '合规：可计入纪录、达标与默认口径 PB/SB（仍需满足其他条件）'
    : '超限：不计入纪录、达标与默认口径 PB/SB';
  const detail = document.createElement('p');
  detail.className = 'td-verdict-detail';
  detail.textContent = '仪表读数 ' + parsed.display + ' m/s → 官方记录值 ' + assessed.official +
    ' m/s（向正方向进位到 0.1 m/s）；上限 +2.0 m/s。' + (assessed.rounded ? '读数已按规则进位。' : '读数已是 0.1 m/s 精度。');
  verdict.append(label, figure, title, detail);
  if (!assessed.legal) {
    const extra = document.createElement('p');
    extra.className = 'td-verdict-detail';
    extra.textContent = '超风速成绩仅可作“全条件最佳”参考，不能作为 PB/SB、世界纪录或达标依据。';
    verdict.append(extra);
  }
  const basis = document.createElement('p');
  basis.className = 'td-result-basis';
  basis.append('依据：');
  const rule = rules.find(item => item.category === '风速合规' || /风速/.test(item.title));
  if (rule && okSlug(rule.slug)) {
    const a = document.createElement('a');
    a.href = '#/track-desk/' + rule.slug;
    a.textContent = rule.title;
    basis.append(a, '，');
  }
  const wa = document.createElement('a');
  wa.href = 'https://www.worldathletics.org/en/organisation/documents/book-of-rules';
  wa.target = '_blank';
  wa.rel = 'noopener noreferrer';
  wa.textContent = '世界田联 Book of Rules';
  basis.append(wa, '（外部网站，新窗口打开）');
  const note = document.createElement('p');
  note.className = 'td-result-note';
  note.textContent = '规则要点：风速以 0.1 m/s 记录，向正方向进位（第二位小数为 0 时不变），单项官方值不超过 +2.0 m/s 才可计入纪录；不同赛事规程可能另有规定。以官方规则与裁判判定为准。';
  box.append(verdict, basis, note);
}

function subResult(title, items) {
  const wrap = document.createElement('div');
  wrap.className = 'td-subresult';
  const heading = document.createElement('h4');
  heading.textContent = title;
  const ul = document.createElement('ul');
  ul.className = 'td-result-list';
  for (const entry of items) {
    const li = document.createElement('li');
    li.textContent = entry;
    ul.append(li);
  }
  wrap.append(heading, ul);
  return wrap;
}

function showPerfResult(box, outcome) {
  box.replaceChildren();
  const verdict = document.createElement('div');
  verdict.className = 'td-verdict ' + (!outcome.ok ? 'is-warn' : outcome.eligible ? 'is-ok' : 'is-bad');
  const headline = document.createElement('strong');
  headline.textContent = outcome.headline;
  verdict.append(headline);
  if (outcome.ok) {
    const parts = [];
    if (outcome.performance) parts.push('成绩 ' + (outcome.performance.seconds >= 60
      ? formatPerf(outcome.performance.seconds) + '（' + outcome.performance.seconds + ' 秒）'
      : formatPerf(outcome.performance.seconds) + ' 秒'));
    if (outcome.timing) parts.push(outcome.timing === 'hand' ? '手计时' : '电子计时');
    if (outcome.wind) parts.push('风速 ' + outcome.wind.official + ' m/s' + (outcome.wind.legal ? '（合规）' : '（超限）'));
    if (outcome.date) parts.push('日期 ' + dateText(outcome.date));
    if (outcome.venue) parts.push(outcome.venue.label);
    const line = document.createElement('p');
    line.className = 'td-verdict-detail';
    line.textContent = parts.join(' · ') + '。';
    verdict.append(line);
    if (outcome.exclusions.length) {
      const ul = document.createElement('ul');
      ul.className = 'td-result-list';
      for (const entry of outcome.exclusions) {
        const li = document.createElement('li');
        li.textContent = entry;
        ul.append(li);
      }
      verdict.append(ul);
    }
  }
  box.append(verdict);
  const gapItems = outcome.gaps.length
    ? outcome.gaps.map(item => item.field + '：' + item.text)
    : (outcome.ok ? ['无：必填字段已填写完整，格式校验通过。'] : []);
  if (gapItems.length) box.append(subResult('需要补齐的字段', gapItems));
  box.append(subResult('提醒', outcome.reminders));
  const note = document.createElement('p');
  note.className = 'td-result-note';
  note.textContent = '“需要补齐的字段”只包含本次检查涉及的表单项；年龄组、器械、栏高、赛事级别与官方成绩单仍需另行核对记录。';
  box.append(note);
}

function wireWindForm(view, signal) {
  const form = view.querySelector('#td-wind-form');
  if (!form) return;
  const eventSelect = form.querySelector('#td-wind-event');
  const windInput = form.querySelector('#td-wind-value');
  const windField = form.querySelector('#td-wind-field');
  const eventHint = form.querySelector('#td-wind-event-hint');
  const windError = form.querySelector('#td-wind-error');
  const resultBox = form.querySelector('#td-wind-result');
  const current = () => WIND_EVENTS.find(item => item.id === eventSelect.value) || WIND_EVENTS[0];
  const sync = () => {
    const ev = current();
    eventHint.textContent = ev.applies ? ev.appliesNote : ev.note;
    windField.hidden = !ev.applies;
    windInput.disabled = !ev.applies;
    if (!ev.applies) clearError(windInput, windError);
  };
  eventSelect.addEventListener('change', () => { sync(); resultBox.replaceChildren(); }, { signal });
  windInput.addEventListener('input', () => {
    if (!windError.hidden) clearError(windInput, windError);
  }, { signal });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const ev = current();
    if (!ev.applies) {
      clearError(windInput, windError);
      showWindNotApplicable(resultBox, ev);
      return;
    }
    const parsed = parseWind(windInput.value);
    if (!parsed.ok) {
      setError(windInput, windError, parsed.error);
      resultBox.replaceChildren();
      const warn = document.createElement('p');
      warn.className = 'td-verdict is-warn';
      warn.textContent = '还不能判定：请先修正风速读数。';
      resultBox.append(warn);
      windInput.focus();
      return;
    }
    clearError(windInput, windError);
    showWindResult(resultBox, ev, parsed);
  }, { signal });
  sync();
}

function wirePerfForm(view, signal) {
  const form = view.querySelector('#td-perf-form');
  if (!form) return;
  const fields = {
    event: [form.querySelector('#td-perf-event'), form.querySelector('#td-perf-event-error')],
    performance: [form.querySelector('#td-perf-performance'), form.querySelector('#td-perf-performance-error')],
    timing: [form.querySelector('#td-perf-timing'), form.querySelector('#td-perf-timing-error')],
    date: [form.querySelector('#td-perf-date'), form.querySelector('#td-perf-date-error')],
    venue: [form.querySelector('#td-perf-venue'), form.querySelector('#td-perf-venue-error')],
    wind: [form.querySelector('#td-perf-wind'), form.querySelector('#td-perf-wind-error')]
  };
  const resultBox = form.querySelector('#td-perf-result');
  const dateInput = fields.date[0];
  const windHint = form.querySelector('#td-perf-wind-hint');
  dateInput.max = todayString();
  const syncHint = () => {
    const id = fields.event[0].value;
    if (id === '100' || id === '200') windHint.textContent = '该项目需要测风：填写读数用于合规判定；留空视为缺测，默认不计入 PB/SB。';
    else if (id === '60') windHint.textContent = '60 米通常为室内短道，不测风；选填仅作备注，不参与判定。';
    else windHint.textContent = '该项目不设风速要求；选填仅作备注，不参与判定。';
  };
  for (const key of Object.keys(fields)) {
    const [input] = fields[key];
    const clear = () => { if (!fields[key][1].hidden) clearError(input, fields[key][1]); };
    input.addEventListener('input', clear, { signal });
    input.addEventListener('change', clear, { signal });
  }
  fields.event[0].addEventListener('change', syncHint, { signal });
  form.addEventListener('submit', event => {
    event.preventDefault();
    for (const key of Object.keys(fields)) clearError(fields[key][0], fields[key][1]);
    const outcome = completenessCheck({
      eventId: fields.event[0].value,
      performanceRaw: fields.performance[0].value,
      timing: fields.timing[0].value,
      dateRaw: fields.date[0].value,
      venueId: fields.venue[0].value,
      windRaw: fields.wind[0].value
    });
    let firstInvalid = null;
    for (const key of Object.keys(fields)) {
      const message = outcome.fieldErrors[key];
      if (message) {
        setError(fields[key][0], fields[key][1], message);
        if (!firstInvalid) firstInvalid = fields[key][0];
      }
    }
    showPerfResult(resultBox, outcome);
    if (firstInvalid) firstInvalid.focus();
  }, { signal });
  syncHint();
}

function renderDesk(view, signal, params) {
  const requested = params?.get('section');
  const section = deskSections.some(([key]) => key === requested) ? requested : 'rules';
  view.innerHTML = deskMarkup(section);
  for (const panel of view.querySelectorAll('.td-section')) panel.hidden = panel.id !== section;
  if (section === 'tools') {
    wireWindForm(view, signal);
    wirePerfForm(view, signal);
  }
}

// ---------- 详情页 ----------
function crumbs(current, section = 'rules') {
  return '<nav class="td-crumbs" aria-label="面包屑"><ol>' +
    '<li><a href="#/home">首页</a></li>' +
    '<li><a href="#/track">田径频道</a></li>' +
    '<li><a href="' + deskURL(section) + '">田径资料台</a></li>' +
    '<li aria-current="page">' + esc(current) + '</li>' +
  '</ol></nav>';
}

function renderNotFound(view, detail) {
  view.innerHTML = '<section class="error-state td-404">' +
    '<p>404</p>' +
    '<h1>找不到这条田径资料</h1>' +
    '<p>' + esc(detail || '这个地址没有对应的规则、新闻或赛事专题。链接可能写错了，或资料已调整。') + '</p>' +
    '<div class="td-404-actions">' +
      '<a class="btn primary" href="#/track-desk">回到田径资料台</a> ' +
      '<a class="btn ghost" href="#/track">去田径频道</a>' +
    '</div>' +
  '</section>';
  focusHeading(view);
}

function renderRule(view, slug) {
  const rule = rules.find(item => item.slug === slug);
  if (!rule) { renderNotFound(view, '没有找到这条规则资料，可能链接已变更。'); return; }
  const points = rule.keyPoints.length
    ? '<ul class="td-points">' + rule.keyPoints.map(point => '<li>' + esc(point) + '</li>').join('') + '</ul>'
    : emptyNote('规则要点正在整理。');
  const basis = rule.basis.length
    ? '<ul class="td-source-list" role="list">' + rule.basis.map(item =>
        '<li>' + extLink(item.url, item.label, 'td-link-card') + '</li>').join('') + '</ul>'
    : emptyNote('暂无官方依据链接。');
  view.innerHTML = '<article class="td-detail">' +
    crumbs('规则详情') +
    '<header class="td-detail-head">' +
      '<div class="td-card-top"><span class="td-chip">' + esc(rule.category) + '</span>' +
        '<span class="td-meta-date">核实于 ' + timeTag(rule.verifiedAt || updated) + '</span></div>' +
      '<h1 tabindex="-1">' + esc(rule.title) + '</h1>' +
      (rule.summary ? '<p class="td-lede">' + esc(rule.summary) + '</p>' : '') +
    '</header>' +
    '<section class="td-block" aria-labelledby="td-rule-points">' +
      '<h2 id="td-rule-points">规则要点</h2>' + points +
    '</section>' +
    '<section class="td-block" aria-labelledby="td-rule-basis">' +
      '<h2 id="td-rule-basis">官方依据</h2>' + basis +
      '<p class="td-result-note">中文为要点整理，条款以世界田联现行英文规则原文为准；核实日期 ' + timeTag(rule.verifiedAt || updated) + '。</p>' +
    '</section>' +
    '<div class="td-detail-foot">' +
      '<a class="btn ghost" data-route-back href="' + deskURL('rules') + '">← 返回</a>' +
      '<a class="btn ghost" href="#/track">去田径频道</a>' +
    '</div>' +
  '</article>';
  focusHeading(view);
}

function renderNews(view, id) {
  const item = news.find(entry => entry.id === id);
  if (!item) { renderNotFound(view, '没有找到这篇战报或导读，可能链接已变更。'); return; }
  const original = /原创/.test(item.sourceName) || item.tag === '资料导读';
  const sourceLink = item.sourceUrl
    ? extLink(item.sourceUrl, item.sourceName, 'td-link-card')
    : '<p class="td-empty">来源：' + esc(item.sourceName) + '（链接暂缺）</p>';
  const points = item.points.length
    ? '<section class="td-block" aria-labelledby="td-news-points"><h2 id="td-news-points">要点导读</h2>' +
      '<ul class="td-points">' + item.points.map(point => '<li>' + esc(point) + '</li>').join('') + '</ul></section>'
    : '';
  view.innerHTML = '<article class="td-detail">' +
    crumbs('战报与导读', 'news') +
    '<header class="td-detail-head">' +
      '<div class="td-card-top"><span class="td-chip">' + esc(item.tag) + '</span>' +
        '<span class="td-meta-date">' + timeTag(item.date) + '</span></div>' +
      '<h1 tabindex="-1">' + esc(item.title) + '</h1>' +
      '<p class="td-detail-meta">来源：' + esc(item.sourceName) + ' · 核实日期 ' + timeTag(item.verifiedAt || updated) + '</p>' +
      (item.summary ? '<p class="td-lede">' + esc(item.summary) + '</p>' : '') +
    '</header>' +
    points +
    '<section class="td-block" aria-labelledby="td-news-source">' +
      '<h2 id="td-news-source">' + (original ? '依据来源' : '原文来源') + '</h2>' +
      '<ul class="td-source-list" role="list"><li>' + sourceLink + '</li></ul>' +
      '<p class="td-result-note">' + (original
        ? '本文为 HLGDW 原创资料导读，所依据的官方页面已在上方列出。'
        : '以上为来源页面，内容以原文为准。') + ' 核实日期 ' + timeTag(item.verifiedAt || updated) + '。</p>' +
    '</section>' +
    '<div class="td-detail-foot">' +
      '<a class="btn ghost" data-route-back href="' + deskURL('news') + '">← 返回</a>' +
      '<a class="btn ghost" href="#/track">去田径频道</a>' +
    '</div>' +
  '</article>';
  focusHeading(view);
}

function renderEvent(view, slug, signal) {
  const ev = events.find(item => item.slug === slug);
  if (!ev) { renderNotFound(view, '没有找到这场赛事的专题资料，可能链接已变更。'); return; }
  const today = todayString();
  const st = eventStatus(ev, today);
  const meet = CALENDAR_2027.find(item => item.name === ev.calendarName);
  const highlights = ev.highlights.length
    ? '<section class="td-block" aria-labelledby="td-event-highlights"><h2 id="td-event-highlights">赛事看点</h2>' +
      '<ul class="td-points">' + ev.highlights.map(point => '<li>' + esc(point) + '</li>').join('') + '</ul></section>'
    : '';
  const schedule = ev.schedule.length
    ? '<section class="td-block" aria-labelledby="td-event-schedule"><h2 id="td-event-schedule">赛程节点</h2>' +
      '<ol class="td-schedule" role="list">' + ev.schedule.map(row =>
        '<li>' + (row.date
          ? '<time datetime="' + esc(normDate(row.date)) + '">' + esc(dateText(row.date)) + '</time>'
          : '<span class="td-schedule-date">赛期</span>') +
        '<span>' + esc(row.label || '赛程节点待更新') + '</span></li>').join('') + '</ol></section>'
    : '';
  const linkItems = OFFICIAL_KEYS.map(([key, label]) => {
    const url = ev.officialLinks[key];
    return url ? '<li>' + extLink(url, label, 'td-link-card td-official-link') + '</li>' : '';
  }).join('');
  const links = linkItems
    ? '<section class="td-block" aria-labelledby="td-event-official"><h2 id="td-event-official">官方入口</h2>' +
      '<ul class="td-link-row" role="list">' + linkItems + '</ul>' +
      '<p class="td-result-note">官方入口由赛事或主管机构维护；票务、直播与赛程状态以官方页面为准，可能调整。</p></section>'
    : '';
  const sources = ev.sources.length
    ? ev.sources.map(src => '<li>' + extLink(src.url, src.label, 'td-link-card') + '</li>').join('')
    : '<li>' + emptyNote('暂无来源记录，内容为本站整理。') + '</li>';
  const ics = meet
    ? '<div class="td-detail-actions">' +
        '<button type="button" class="btn primary td-ics-btn"><span aria-hidden="true">↓</span> 下载 .ics</button>' +
        '<span class="td-ics-note">全天事件 · 与赛历页共用同一 UID，已导入的不会重复</span>' +
      '</div>'
    : '';
  view.innerHTML = '<article class="td-detail" data-event="' + esc(ev.slug) + '">' +
    crumbs('赛事专题', 'events') +
    '<header class="td-detail-head">' +
      '<div class="td-card-top">' +
        '<span class="td-chip">' + esc(ev.level || '赛事') + '</span>' +
        (ev.cycle ? '<span class="td-chip">' + esc(ev.cycle) + '</span>' : '') +
        '<span class="td-status is-' + st.key + '">' + esc(st.label) + '</span>' +
      '</div>' +
      '<h1 tabindex="-1">' + esc(ev.name) + '</h1>' +
      (ev.englishName ? '<p class="td-title-en" lang="en">' + esc(ev.englishName) + '</p>' : '') +
      '<p class="td-detail-meta">' + rangeTag(ev.startDate, ev.endDate) + ' · ' + esc(ev.location || '地点待确认') + '</p>' +
      (ev.summary ? '<p class="td-lede">' + esc(ev.summary) + '</p>' : '') +
      ics +
    '</header>' +
    '<dl class="td-fact-grid">' +
      '<div><dt>比赛日期</dt><dd>' + rangeTag(ev.startDate, ev.endDate) + '</dd></div>' +
      '<div><dt>地点</dt><dd>' + esc(ev.location || '地点待确认') + '</dd></div>' +
      '<div><dt>状态</dt><dd>' + esc(st.label) + '（按比赛地日历日计算）</dd></div>' +
      '<div><dt>级别</dt><dd>' + esc(ev.level || '未收录') + '</dd></div>' +
      '<div><dt>周期</dt><dd>' + esc(ev.cycle || '未收录') + '</dd></div>' +
      '<div><dt>比赛地时区</dt><dd>' + esc(ev.zone || '未收录') + '</dd></div>' +
    '</dl>' +
    highlights + schedule + links +
    '<section class="td-block" aria-labelledby="td-event-sources">' +
      '<h2 id="td-event-sources">来源与核实</h2>' +
      '<ul class="td-source-list" role="list">' + sources + '</ul>' +
      '<p class="td-result-note">以上资料核实于 ' + timeTag(ev.verifiedAt || updated) + '；日期为主办城市比赛日，具体发枪时间以官方赛程为准。</p>' +
    '</section>' +
    '<div class="td-detail-foot">' +
      '<a class="btn ghost" data-route-back href="' + deskURL('events') + '">← 返回</a>' +
      '<a class="btn ghost" href="#/track?view=calendar">查看 2027 赛历</a>' +
    '</div>' +
  '</article>';
  const icsButton = view.querySelector('.td-ics-btn');
  if (icsButton && meet) icsButton.addEventListener('click', () => downloadMeetICS(meet), { signal });
  focusHeading(view);
}

function decodePart(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export default function render(view, ctx = {}) {
  const key = text(ctx.key);
  const hashKey = text(ctx.hash).replace(/^#\/?/, '').split('?')[0];
  const routeKey = key || hashKey;
  const type = text(ctx.type);
  const signal = ctx.signal;
  if (type === 'track-event' || routeKey.startsWith('track/event/')) {
    renderEvent(view, decodePart(routeKey.replace(/^track\/event\//, '')), signal);
    return;
  }
  const sub = routeKey.startsWith('track-desk/') ? routeKey.slice('track-desk/'.length) : '';
  if (!sub) { renderDesk(view, signal, ctx.params); return; }
  const slash = sub.indexOf('/');
  if (slash < 0) { renderRule(view, decodePart(sub)); return; }
  const section = sub.slice(0, slash), rest = sub.slice(slash + 1);
  if (section === 'news' && rest && !rest.includes('/')) { renderNews(view, decodePart(rest)); return; }
  renderNotFound(view, '这个地址没有对应的田径资料。');
}
