// Edition days follow Beijing. Overnight windows follow the reader's wall clock.
export const BEIJING = 'Asia/Shanghai';
const dayMs = 86400000;
const clock = new Map();
function formatter(zone) {
  if (!clock.has(zone)) {
    clock.set(zone, new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }));
  }
  return clock.get(zone);
}

export function resolveZone(requested) {
  try {
    const zone = requested || Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone && zone.length < 80 && /^[\w.+/-]+$/.test(zone)) {
      formatter(zone);
      return { zone, fallback: false };
    }
  } catch { /* Unknown zone or disabled internationalisation. */ }
  return { zone: BEIJING, fallback: true };
}

export function validDay(raw) {
  if (typeof raw !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(raw)) return false;
  const ms = Date.parse(raw + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === raw;
}
export function shiftDay(date, by) {
  return new Date(Date.parse(date + 'T00:00:00Z') + by * dayMs).toISOString().slice(0, 10);
}
export function localStamp(ms, zone = BEIJING) {
  if (!Number.isFinite(ms)) return '';
  try {
    const fields = Object.fromEntries(formatter(zone).formatToParts(ms).map(p => [p.type, p.value]));
    return fields.year + '-' + fields.month + '-' + fields.day + 'T' + fields.hour + ':' + fields.minute;
  } catch {
    return new Date(ms + 8 * 3600000).toISOString().slice(0, 16);
  }
}

// Date-only entries must never be treated as a midnight announcement.
export function instant(raw) {
  if (typeof raw !== 'string' || !validDay(raw.slice(0, 10)) ||
      !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/i.test(raw)) return NaN;
  return Date.parse(raw);
}
export function pubDay(row) {
  return validDay(row.published_at) ? row.published_at : localStamp(instant(row.published_at)).slice(0, 10);
}

function offset(ms, zone) {
  return Date.parse(localStamp(ms, zone) + ':00Z') - Math.floor(ms / 60000) * 60000;
}
export function offsetLabel(ms, zone) {
  const minutes = offset(ms, zone) / 60000;
  return 'UTC' + (minutes < 0 ? '−' : '+') + String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0') +
    ':' + String(Math.abs(minutes) % 60).padStart(2, '0');
}

// Resolve each boundary independently. Local midnight can be skipped or repeated.
// Choose the earlier occurrence of a repeated time and advance across a gap.
function boundary(date, hour, zone) {
  const target = Date.parse(date + 'T00:00:00Z') + hour * 3600000;
  const before = offset(target - dayMs, zone);
  const after = offset(target + dayMs, zone);
  const first = target - before;
  if (before === after || offset(first, zone) === before) return first;
  return after > before && offset(target - after, zone) !== after ? first : target - after;
}

export function nightWindow({ zone, date, hours, now = Date.now() }) {
  const today = localStamp(now, zone).slice(0, 10);
  const duration = [8, 10, 12].includes(Number(hours)) ? Number(hours) : 10;
  const day = validDay(date) && date <= today && date >= '2000-01-01' ? date : today;
  const start = boundary(shiftDay(day, -1), 32 - duration, zone);
  const end = boundary(day, 8, zone);
  return { day, today, hours: duration, start, end, active: now < end, cutoff: Math.min(end, now), zone };
}

export const verified = row => ['official', 'confirmed', 'reported'].includes(row.confidence);
export function entriesInNight(items, win, accept = verified) {
  const seen = new Set();
  const ordered = [];
  for (const item of items) {
    const timestamp = instant(item.published_at);
    if (!accept(item) || seen.has(item.id) || !Number.isFinite(timestamp) ||
        timestamp < win.start || timestamp >= win.end || timestamp > win.cutoff) continue;
    seen.add(item.id);
    ordered.push(item);
  }
  return ordered.sort((a, b) => instant(a.published_at) - instant(b.published_at));
}

export function groupSections(rows) {
  const groups = [
    { desk: 'ai', label: 'AI 资讯', url: '#/ai' },
    { desk: 'track', label: '田径', url: '#/track' },
    { desk: 'journal', label: '期刊', url: '#/journal' },
  ];
  return groups.map(group => ({ ...group, items: rows.filter(x => x.desk === group.desk) }));
}

// Every total has a list of visible source IDs. A missing desk stays unknown.
export function issueStats(rows) {
  const facts = rows.filter(verified);
  const categories = [
    ['ai', 'AI 选读', facts.filter(x => x.desk === 'ai')],
    ['track', '田径选读', facts.filter(x => x.desk === 'track')],
    ['talk', '社区讨论', rows.filter(x => x.confidence === 'community')],
  ];
  return categories.map(([desk, label, items]) => ({desk, label, items, count:items.length || null}));
}

export function plateStats(rows, date) {
  const facts = rows.filter(verified);
  const dated = facts.filter(item => pubDay(item) === date);
  const categories = [
    ['ai', 'AI 消息', dated.filter(x => x.desk === 'ai')],
    ['track', '当日赛事', facts.filter(x => x.desk === 'track' && x.event_date === date && x.confidence === 'official')],
    ['journal', '期刊新文', dated.filter(x => x.desk === 'journal')],
  ];
  return categories.map(([desk, label, items]) => ({
    desk, label, items, count: items.length || null,
  }));
}
