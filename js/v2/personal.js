import { storageGet, storageSet, toast } from '../utils.js';

const prefix = 'hlgdw25:current:';
function list(key) {
  try {
    const items = JSON.parse(storageGet(prefix + key, '[]'));
    if (Array.isArray(items)) return items.filter(x => typeof x === 'string' && x.length <= 180);
  } catch { /* A bad local record should not block reading. */ }
  return [];
}
function save(key, values) {
  return storageSet(prefix + key, JSON.stringify(values));
}
export const following = () => list('topics');
export const follows = value => following().includes(value);
export const wasRead = id => list('read').includes(id);
export function markRead(id) {
  if (id) save('read', [id, ...list('read').filter(i => i !== id)].slice(0, 500));
}
export function toggleFollow(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 180) return false;
  const items = following();
  const active = items.includes(value);
  if (!active && items.length >= 100) {
    toast('最多关注 100 个话题。请先取消一个关注。');
    return false;
  }
  if (!save('topics', active ? items.filter(v => v !== value) : [...items, value])) {
    toast('浏览器未能保存关注，请检查本机存储。');
    return active;
  }
  return !active;
}
export function clearReads() { return save('read', []); }

export function readingBackup() {
  return {format:'hlgdw-current-1', topics:following(), read:list('read')};
}
export function mergeReading(data, current = readingBackup()) {
  const valid = (rows, limit, test) => Array.isArray(rows) && rows.length <= limit &&
    rows.every(s => typeof s === 'string' && test(s));
  if (data?.format !== 'hlgdw-current-1' ||
      !valid(data.topics, 100, x => x.trim() && x.length <= 180 && !/[\x00-\x1f\x7f]/.test(x)) ||
      !valid(data.read, 500, id => /^[a-zA-Z0-9_-]{1,180}$/.test(id)))
    throw new Error('请使用“导出关注与已读”保存的 JSON 文件。');
  const topics = [...new Set([...current.topics, ...data.topics])];
  const read = [...new Set([...current.read, ...data.read])];
  if (topics.length > 100 || read.length > 500) throw new Error('合并后超出 100 个话题或 500 条已读的上限，未导入。');
  return {topics, read};
}
export function restoreReading(data) {
  const current = readingBackup();
  const next = mergeReading(data, current);
  if (!save('topics',next.topics)) throw new Error('浏览器无法保存关注。');
  if (!save('read',next.read)) {
    save('topics',current.topics);
    throw new Error('浏览器无法保存已读记录。');
  }
}
