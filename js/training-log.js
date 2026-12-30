import { storageGet } from './utils.js';

export const TRAINING_KEY = 'hlgdw25:training';
export const EVENTS = Object.freeze({ sprint: '短跑', interval: '间歇', endurance: '耐力', test: '测试' });
export const TIMINGS = Object.freeze({ hand: '手计时', auto: '电子计时' });
export const TRAINING_LIMIT = 2000;
const fields = ['date', 'event', 'distance', 'sets', 'seconds', 'timing', 'wind', 'note'];
const titles = ['日期', '项目', '单组距离（米）', '组数', '单组用时（秒）', '计时方式', '风速（米/秒）', '备注'];
const inRange = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export const seconds = cs => (cs / 100).toFixed(2);
export const byDate = (a, b) => b.date.localeCompare(a.date);

export function localDate(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function validDate(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= '1900-01-01'
    && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
}

function problem(row) {
  if (!validDate(row.date)) return '请输入有效日期。';
  if (typeof row.event !== 'string' || !Object.hasOwn(EVENTS, row.event)) return '请选择短跑、间歇、耐力或测试。';
  if (!inRange(row.distance, 1, 100000)) return '单组距离需为 1 到 100000 米的整数。';
  if (!inRange(row.sets, 1, 999)) return '组数需为 1 到 999 的整数。';
  if (!inRange(row.cs, row.distance * 5, 8640000)) return '请检查单组用时和距离，秒数最多两位小数，最长一天。';
  if (typeof row.timing !== 'string' || !Object.hasOwn(TIMINGS, row.timing)) return '请选择计时方式。';
  if (row.wind !== null && !(Number.isFinite(row.wind) && Math.abs(row.wind) <= 50 && Number.isInteger(row.wind * 10))) {
    return '风速可留空，或填 −50 至 50 的数值，最多一位小数。';
  }
  if (typeof row.note !== 'string' || row.note.length > 120 || /[\u0000-\u001f\u007f\ufffe\uffff]/.test(row.note)) {
    return '备注最多 120 字，不能包含换行或控制字符。';
  }
  return '';
}

export function validTraining(rows) {
  if (!Array.isArray(rows) || rows.length > TRAINING_LIMIT) return false;
  const seen = new Set();
  for (const r of rows) {
    if (!r || typeof r !== 'object' || Array.isArray(r) || Object.keys(r).length !== 9 ||
        typeof r.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(r.id) || seen.has(r.id) || problem(r)) return false;
    seen.add(r.id);
  }
  return true;
}

export function readTraining(raw) {
  try {
    const rows = JSON.parse(raw);
    if (validTraining(rows)) return rows;
  } catch { /* Preserve the damaged value for recovery. */ }
  return null;
}

export function getTraining() {
  return readTraining(storageGet(TRAINING_KEY, '[]')) ?? [];
}

// UTC date arithmetic on local YYYY-MM-DD keys avoids DST shifts and week-year boundaries.
export function weeklyTraining(rows, refDate = localDate()) {
  const ref = new Date(refDate + 'T00:00:00Z');
  const monday = ref.getTime() - ((ref.getUTCDay() + 6) % 7) * 86400000;
  const start = new Date(monday).toISOString().slice(0, 10);
  const end = new Date(monday + 6 * 86400000).toISOString().slice(0, 10);
  const days = new Set();
  let meters = 0, sets = 0;
  for (const r of rows) {
    if (r.date < start || r.date > end) continue;
    days.add(r.date);
    sets += r.sets;
    meters += r.distance * r.sets;
  }
  return { start, end, days: days.size, sets, meters };
}

export function groupKey(row) {
  return [row.date.slice(0, 4), row.distance, row.event, row.timing].join('-');
}

// A day's fastest recorded repetition, never multiplied by the set count.
export function seasonTraining(rows, key) {
  const days = new Map();
  let best = null;
  for (const row of rows) {
    if (groupKey(row) !== key) continue;
    if (!best || row.cs < best.cs) best = row;
    if (!days.has(row.date) || days.get(row.date).cs > row.cs) days.set(row.date, row);
  }
  return { best, trend: [...days.values()].sort(byDate).reverse() };
}

export function parseTraining(values, id, today = localDate()) {
  const value = name => String(values[name] ?? '').trim();
  const integer = name => /^\d+$/.test(value(name)) ? Number(value(name)) : NaN;
  const time = value('seconds').replace(',', '.');
  const wind = value('wind').replace('−', '-').replace(',', '.');
  const row = {
    id, date: value('date'), event: value('event'), distance: integer('distance'), sets: integer('sets'),
    cs: /^\d{1,5}(?:\.\d{1,2})?$/.test(time) ? Math.round(Number(time) * 100) : NaN,
    timing: value('timing'), wind: !wind ? null : /^[+-]?\d{1,2}(?:\.\d)?$/.test(wind) ? Number(wind) : NaN,
    note: value('note')
  };
  const error = problem(row);
  if (error) throw new Error(error);
  if (row.date > today) throw new Error('只记录已完成的训练，请勿填写未来日期。');
  return row;
}

export const newTrainingId = () => crypto.getRandomValues(new Uint32Array(3)).join('-');
export const fingerprint = r => JSON.stringify([r.date, r.event, r.distance, r.sets, r.cs, r.timing, r.wind, r.note]);

// Prefix formula-like free text for spreadsheets, including a literal leading apostrophe.
const formula = /^(?:'|[=+\-@＝＋－＠])/u;
const quote = s => '"' + String(s).replaceAll('"', '""') + '"';
export function trainingCSV(rows) {
  const lines = [titles, ...rows.map(r => [
    r.date, EVENTS[r.event], r.distance, r.sets, seconds(r.cs), TIMINGS[r.timing],
    r.wind ?? '', formula.test(r.note.trimStart()) ? "'" + r.note : r.note
  ])];
  return '\ufeff' + lines.map(line => line.map(quote).join(',')).join('\r\n') + '\r\n';
}

function splitCSV(line) {
  const cells = [];
  let field = '', quoted = false, closed = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (line[i+1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === ',') {
      cells.push(field);
      field = '';
      closed = false;
    } else if (closed || (c === '"' && field)) throw new Error('引号格式有误。');
    else if (c === '"') quoted = true;
    else field += c;
  }
  if (quoted) throw new Error('缺少结束引号。');
  return [...cells, field];
}

function enumKey(dict, text) {
  return Object.keys(dict).find(key => key === text || dict[key] === text) ?? '';
}

// Validate all rows before returning a batch. No writes on partial failure.
export function importTrainingCSV(text, existing, today = localDate()) {
  if (text.includes('\ufffd')) throw new Error('文件编码有误，请另存为 UTF-8 CSV。');
  const lines = text.replace(/^\ufeff/, '').split(/\r\n?|\n/);
  const header = splitCSV(lines.shift()).map(s => s.trim());
  if (header.length !== fields.length || header.some((s, i) => s !== titles[i] && s !== fields[i])) {
    throw new Error('表头与训练日模板不一致，请下载模板核对。');
  }
  const seen = new Set(existing.map(fingerprint)), added = [];
  let duplicates = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    try {
      const cells = splitCSV(lines[i]);
      if (cells.length !== fields.length) throw new Error('应有 8 列。');
      const obj = Object.fromEntries(fields.map((key, index) => [key, cells[index].trim()]));
      obj.event = enumKey(EVENTS, obj.event);
      obj.timing = enumKey(TIMINGS, obj.timing);
      if (obj.note.startsWith("'") && formula.test(obj.note.slice(1))) obj.note = obj.note.slice(1);
      const row = parseTraining(obj, newTrainingId(), today);
      const key = fingerprint(row);
      if (seen.has(key)) { duplicates++; continue; }
      if (existing.length + added.length >= TRAINING_LIMIT) throw new Error('本机最多可保存 2000 条记录。');
      seen.add(key);
      added.push(row);
    } catch (error) {
      throw new Error('第 ' + (i + 2) + ' 行，' + error.message);
    }
  }
  if (!added.length && !duplicates) throw new Error('文件只有表头，请填写训练记录。');
  return { added, duplicates };
}
