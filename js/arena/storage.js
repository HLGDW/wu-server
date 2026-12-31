import { batonPath, decodeB1 } from './baton.js';
import { getProfile } from './data.js';

const prefix = 'hlgdw25:arena:';
const validInt = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b;
const object = v => v != null && typeof v === 'object' && !Array.isArray(v);
const exact = (v, keys) => object(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
const timestamp = t => validInt(t, 1, 8640000000000000);
const validCs = cs => validInt(cs, 500, 6000);

export function isBatonURL(url) {
  if (typeof url !== 'string' || !url.startsWith(batonPath)) return false;
  try { decodeB1(url.slice(batonPath.length)); return true; }
  catch { return false; }
}
export function isBatonList(value) {
  return Array.isArray(value) && value.length <= 20 && value.every(row =>
    exact(row, ['url', 'at']) && isBatonURL(row.url) && timestamp(row.at));
}
export function validRow(row) {
  if (!exact(row, ['id', 'at', 'perfId', 'timeCs', 'reactionMs', 'splits', 'ghostCs', 'from'])
      || typeof row.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(row.id)
      || !timestamp(row.at) || !getProfile(row.perfId) || !validCs(row.timeCs)
      || !(row.ghostCs === null || validCs(row.ghostCs)) || ![null, 'chrono'].includes(row.from)
      || !(row.reactionMs === null || validInt(row.reactionMs, 80, 500)) || !object(row.splits)
      || !Object.keys(row.splits).every(k => ['s30', 's60', 's80'].includes(k))) return false;
  let prev = row.reactionMs ?? 150;
  for (const key of ['s30', 's60', 's80']) {
    if (!Object.hasOwn(row.splits, key)) continue;
    if (!validInt(row.splits[key], prev + 1, row.timeCs * 10 - 1)) return false;
    prev = row.splits[key];
  }
  return true;
}
export function isRaceList(value) {
  return exact(value, ['version', 'rows']) && value.version === 1 && Array.isArray(value.rows)
    && value.rows.length <= 50 && value.rows.every(validRow)
    && new Set(value.rows.map(r => r.id)).size === value.rows.length;
}
export function isSettings(value) {
  return exact(value, ['version', 'view', 'quality']) && value.version === 1
    && ['broadcast', 'first', 'photo'].includes(value.view) && ['auto', '2d', 'high'].includes(value.quality);
}
export function raceLink(row) {
  const q = new URLSearchParams({ v: '2', time: (row.timeCs / 100).toFixed(2), perf: row.perfId });
  if (row.reactionMs != null) q.set('reaction', (row.reactionMs / 1000).toFixed(3));
  if (row.ghostCs != null) q.set('ghost', (row.ghostCs / 100).toFixed(2));
  for (const k of ['s30', 's60', 's80']) if (row.splits[k] != null) q.set(k, (row.splits[k] / 1000).toFixed(3));
  if (row.from === 'chrono') q.set('from', row.from);
  return '#/arena/race?' + q;
}

const guards = { baton: isBatonList, races: isRaceList, settings: isSettings };
const defaults = { baton: [], races: { version: 1, rows: [] }, settings: { version: 1, view: 'broadcast', quality: 'auto' } };
export function readStore(key) {
  try {
    const raw = localStorage.getItem(prefix + key);
    if (raw === null) return defaults[key];
    const data = JSON.parse(raw);
    if (guards[key](data)) return data;
  } catch { /* A disabled or damaged store must never be overwritten. */ }
  return null;
}
function update(key, transform) {
  const existing = readStore(key);
  if (!existing) return false;
  const data = transform(existing);
  if (!guards[key](data)) return false;
  try { localStorage.setItem(prefix + key, JSON.stringify(data)); return true; }
  catch { return false; }
}
export const saveBaton = url => update('baton', rows =>
  [{ url, at: Date.now() }, ...rows.filter(r => r.url !== url)].slice(0, 20));
export const saveRace = row => update('races', data => {
  const at = Date.now();
  const record = { ...row, at, id: 'race-' + at.toString(36) + '-' + Math.random().toString(36).slice(2, 9) };
  return { version: 1, rows: [record, ...data.rows.filter(r => raceLink(r) !== raceLink(row))].slice(0, 50) };
});
export const saveView = view => update('settings', current => ({ ...current, view }));
