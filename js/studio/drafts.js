import { describeItem } from '../pace-card.js';
import { limits, sizes, themes, works, initialState, fromFields, fieldText, getTemplate } from './registry.js';

const key = 'hlgdw25:studio';
const database = 'hlgdw25-studio';
const validId = id => typeof id === 'string' && /^[a-z0-9-]{6,48}$/.test(id);
const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const validDate = s => typeof s === 'string' && s.length === 24 && Number.isFinite(Date.parse(s));
const byteLength = value => new TextEncoder().encode(JSON.stringify(value)).byteLength;
export function createId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('-');
}

// 旧节奏卡仅接受原有公开字段，保留全部条目供下次导出，不读取本地个人资料。
function parsePace(obj) {
  if (!isObject(obj) || !['track','studio','city','black','local'].includes(obj.theme)
      || !['wide','portrait'].includes(obj.format) || typeof obj.quote !== 'string'
      || obj.quote.length > 48 || !isObject(obj.items)) throw new TypeError('节奏卡格式不正确');
  const items = {};
  for (const [name, v] of Object.entries(obj.items)) {
    if (name === 'pb' || name === 'training') {
      const training = name === 'training';
      if (!isObject(v) || !Number.isFinite(v.distance) || v.distance <= 0 ||
          !Number.isInteger(v.cs) || v.cs <= 0 || !['hand','auto'].includes(v.timing) ||
          (training && (!Number.isInteger(v.sets) || v.sets <= 0))) throw new TypeError('成绩格式不正确');
      items[name] = { distance: v.distance, cs: v.cs, timing: v.timing, ...(training && { sets: v.sets }) };
    } else if (name === 'saved' || name === 'models') {
      if (!Number.isSafeInteger(v) || v < 0) throw new TypeError('数量格式不正确');
      items[name] = v;
    } else if (name === 'event') {
      if (!isObject(v) || typeof v.name !== 'string' || v.name.length > 150
          || ![v.startDate,v.endDate].every(d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d))) {
        throw new TypeError('赛事格式不正确');
      }
      items.event = { name: v.name, startDate: v.startDate, endDate: v.endDate };
    } else throw new TypeError('节奏卡含未知条目');
  }
  return { theme: obj.theme, format: obj.format, quote: obj.quote, items };
}

export function readDesign(input, local = false) {
  if (isObject(input) && !('v' in input) && 'items' in input) {
    const pace = parsePace(input);
    const rows = Object.entries(pace.items).map(([k,v]) => describeItem(k,v));
    const draft = fromFields(initialState(pace.items.pb ? 'pb' : pace.items.training ? 'training' : 'annual'), {
      title: rows[0]?.[0] || '我的节奏', value: rows[0]?.slice(1).join(' ') || 'SET THE PACE.',
      detail: rows.slice(1).map(row => row.join(' ')).join(' · '), note: pace.quote
    });
    return { ...draft, size: pace.format === 'wide' ? 'og' : 'ig-portrait', pace };
  }
  if (!isObject(input) || input.v !== 1 || !getTemplate(input.template)
      || typeof input.theme !== 'string' || !Object.hasOwn(themes, input.theme)
      || typeof input.size !== 'string' || !Object.hasOwn(sizes, input.size)
      || typeof input.work !== 'string' || !Object.hasOwn(works, input.work)
      || typeof input.city !== 'string' || !/^[a-z-]{0,40}$/.test(input.city)
      || !['sample','custom','city','race'].includes(input.source)
      || !isObject(input.fields) || !isObject(input.crop)
      || (input.photo !== null && !validId(input.photo))) throw new TypeError('作品版本或模板无法识别');
  const { template, size, theme, city, work, source } = input;
  const fields = {};
  for (const k of Object.keys(limits)) {
    const str = input.fields[k];
    if (typeof str !== 'string' || fieldText(k, str) !== str) throw new TypeError('文字过长或含异常字符');
    fields[k] = str;
  }
  const { x, y, zoom } = input.crop;
  if (![x,y,zoom].every(Number.isInteger) || x < 0 || x > 100 || y < 0 || y > 100 || zoom < 100 || zoom > 300) {
    throw new TypeError('请检查取景范围');
  }
  const state = { v: 1, template, theme, size, fields, source, city, work,
    photo: local ? input.photo : null, crop: { x, y, zoom } };
  if (input.pace) state.pace = parsePace(input.pace);
  return state;
}

// 可携 JSON 只含排版、文字与裁剪参数，不信任外部文件中的本机照片键。
export function portableDesign(state) {
  return { ...readDesign(state), requiresPhoto: Boolean(state.photo) };
}
function metadata(row) {
  if (!validId(row.id) || !validDate(row.updatedAt)) throw new TypeError('草稿编号或日期异常');
  return { id: row.id, updatedAt: row.updatedAt };
}
export function validDrafts(rows) {
  try {
    return Array.isArray(rows) && rows.length <= 20 && byteLength(rows) <= 65536
      && new Set(rows.map(r => r.id)).size === rows.length && rows.every(row => {
        if (!isObject(row) || row.v !== 1) return false;
        const parsed = { ...readDesign(row, true), ...metadata(row) };
        return Object.keys(row).length === Object.keys(parsed).length
          && Object.keys(row).every(k => Object.hasOwn(parsed, k))
          && Object.keys(row.fields).length === 4 && Object.keys(row.crop).length === 3;
      });
  } catch { return false; }
}
export function backupDrafts(rows) {
  if (!validDrafts(rows)) throw new TypeError('草稿数据不完整');
  return rows.map(r => ({ ...readDesign(r), ...metadata(r) }));
}
function checkedList() {
  const rows = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (!validDrafts(rows)) throw new Error('草稿区异常，原数据已保留');
  return rows;
}
export function listDrafts() {
  try { return checkedList(); } catch { return []; }
}
export function saveDraft(id, state) {
  const rows = checkedList();
  const draft = { ...readDesign(state, true), id, updatedAt: new Date().toISOString() };
  const next = [draft, ...rows.filter(d => d.id !== id)];
  if (!validDrafts(next)) throw new Error('草稿已满。请导出 JSON 或清理旧稿。');
  localStorage.setItem(key, JSON.stringify(next));
  globalThis.window?.dispatchEvent(new Event('hlgdw:studio'));
  return draft;
}
export async function deleteDraft(id) {
  const rows = checkedList();
  const next = rows.filter(r => r.id !== id);
  localStorage.setItem(key, JSON.stringify(next));
  globalThis.window?.dispatchEvent(new Event('hlgdw:studio'));
  const photo = rows.find(r => r.id === id)?.photo;
  if (photo && !next.some(r => r.photo === photo)) await removePhoto(photo);
}

function photos(mode, action) {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('photos');
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('请关闭其他创作台标签再试'));
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction('photos', mode);
        const operation = action(tx.objectStore('photos'));
        tx.oncomplete = () => resolve(operation.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  });
}
export const savePhoto = (id, blob) => photos('readwrite', store => store.put(blob,id));
export const loadPhoto = id => photos('readonly', store => store.get(id));
export const removePhoto = id => photos('readwrite', store => store.delete(id));
export function clearPhotos() {
  return photos('readwrite', store => store.clear()).then(() => true, () => false);
}
export function remember(history, present, next) {
  const past = [...history.past.slice(-19), present];
  return { past, future: [], current: next };
}
