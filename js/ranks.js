// 一期对应一个榜单文件日期。没有打开网站的周不补点，排名按榜单独立保存。
import { storageGet, storageSet } from './utils.js';

const KEY = 'hlgdw25:ranks';
const MAX_DATES = 26;
const VALID_ID = /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,119}$/u;

// 名次每周会变。保留推理档位，消除两榜大小写、空格及分隔符差异。
export function modelId(model) {
  const supplied = String(model.model_id || model.slug || '').trim();
  if (/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(supplied)) return supplied;
  return String(supplied || model.name || '').normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function validBoard(ids) {
  return Array.isArray(ids) && ids.length === 20 && new Set(ids).size === ids.length &&
    ids.every(id => typeof id === 'string' && VALID_ID.test(id));
}

export function validateRanks(values) {
  return Array.isArray(values) && values.length <= MAX_DATES && values.every((row, i) =>
    row && Object.keys(row).length === 3 && validDate(row.date) && validBoard(row.aa) &&
    validBoard(row.arena) && (i === 0 || row.date > values[i - 1].date));
}

export function recordRanks(data, modelId) {
  const ids = key => data.boards[key].models.map((model, i) => model.rank === i + 1 ? modelId(model) : null);
  const current = { date: data.updatedAt, aa: ids('aa'), arena: ids('arena') };
  if (!validateRanks([current])) return { rows: [], message: '本期数据不完整，未纳入本机趋势。' };
  let prior;
  try { prior = JSON.parse(storageGet(KEY, '[]')); } catch { /* 不覆盖异常数据。 */ }
  if (!validateRanks(prior)) return { rows: [current], message: '本机记录格式异常，未覆盖原记录。' };
  if (prior.at(-1)?.date > current.date) {
    return { rows: [current], message: '当前榜单早于本机记录，已暂停比较。' };
  }
  const rows = [...prior.filter(row => row.date < current.date), current].slice(-MAX_DATES);
  const encoded = JSON.stringify(rows);
  const saved = encoded === JSON.stringify(prior) || storageSet(KEY, encoded);
  return { rows, message: saved ? '' : '本机无法写入新记录，变化仅在本次访问中可见。' };
}

export function historyFor(rows, key, id) {
  return rows.map(row => ({ date: row.date, rank: row[key].indexOf(id) + 1 || null }));
}

// 有两期本机记录才比较。初访仅引用榜单文件明确给出的上期信息。
export function movement(rows, key, id, model) {
  if (rows.length < 2) {
    if (!model || model.previousRank === undefined) return { kind: 'unknown', text: '暂无对照' };
    if (model.previousRank === null) return { kind: 'new', text: '新上榜' };
    if (!Number.isInteger(model.previousRank) || !Number.isInteger(model.rank) ||
        model.previousRank < 1 || model.previousRank > 20) return { kind: 'unknown', text: '暂无对照' };
    return shift(model.previousRank - model.rank);
  }
  const [before, now] = historyFor(rows.slice(-2), key, id);
  if (!now.rank) return before.rank
    ? { kind: 'down', text: '移出前 20' } : { kind: 'out', text: '未入前 20' };
  if (!before.rank) return { kind: 'new', text: '新入榜' };
  return shift(before.rank - now.rank);
}

function shift(value) {
  return value > 0 ? { kind: 'up', text: '↑ ' + value }
    : value < 0 ? { kind: 'down', text: '↓ ' + Math.abs(value) }
    : { kind: 'same', text: '持平' };
}
