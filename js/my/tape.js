import { localDate } from '../training-log.js';

export const exact = (obj, keys) => !!obj && typeof obj === 'object' && !Array.isArray(obj)
  && Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k));
export const stamp = v => Number.isSafeInteger(v) && v >= 0 && v <= 253402214399999;
export const sizeOf = value => new TextEncoder().encode(JSON.stringify(value)).length;
const isoDay = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
  && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
const clean = (s, limit) => typeof s === 'string' && s.length <= limit && !/[\x00-\x09\x0b-\x1f\x7f]/.test(s);
const validText = v => exact(v, ['title', 'body']) && clean(v.title, 40) && clean(v.body, 600) && !!v.body.trim();
const targetOK = t => exact(t, ['distance', 'timing', 'cs']) && [60, 100, 200, 400].includes(t.distance)
  && ['auto', 'hand'].includes(t.timing) && Number.isInteger(t.cs) && t.cs >= t.distance * 5 && t.cs < 60000;
const core = ['id', 'createdAt', 'unlockType', 'unlockAt', 'target', 'sealColor', 'encrypted'];
const keys = [...core, 'sealNo', 'enc', 'cipher', 'payload', 'openedAt', 'archived'];
const random = n => crypto.getRandomValues(new Uint8Array(n));
const encode = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x4000) s += String.fromCharCode(...bytes.subarray(i, i + 0x4000));
  return btoa(s);
};
const decode = str => {
  const raw = atob(str);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
};
const b64 = (s, n) => {
  try { return typeof s === 'string' && s.length <= n * 2 && decode(s).length === n && encode(decode(s)) === s; }
  catch { return false; }
};
const validParams = (kdf, cipher) => exact(kdf, ['name', 'hash', 'iterations', 'salt']) &&
  kdf.name === 'PBKDF2' && kdf.hash === 'SHA-256' && kdf.iterations === 600000 && b64(kdf.salt, 16)
  && exact(cipher, ['name', 'iv', 'tagLength']) && cipher.name === 'AES-GCM' && b64(cipher.iv, 12)
  && cipher.tagLength === 128;
export const encryptionAvailable = () => !!globalThis.crypto?.subtle;
function header() {
  return { kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: encode(random(16)) },
    cipher: { name: 'AES-GCM', iv: encode(random(12)), tagLength: 128 } };
}
async function transform(mode, payload, secret, kdf, cipher, context) {
  if (!encryptionAvailable()) throw new Error('当前环境不支持本机加密，请使用 HTTPS 访问。');
  if (!validParams(kdf, cipher)) throw new Error('加密参数不正确。');
  const utf8 = new TextEncoder();
  if (typeof secret !== 'string' || !secret || secret.length > 256) throw new Error('请输入口令，最多 256 个字符。');
  const base = await crypto.subtle.importKey('raw', utf8.encode(secret), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ ...kdf, salt: decode(kdf.salt) }, base,
    { name: 'AES-GCM', length: 256 }, false, [mode]);
  const spec = { ...cipher, iv: decode(cipher.iv), additionalData: utf8.encode(JSON.stringify(context)) };
  if (mode === 'encrypt') {
    return encode(new Uint8Array(await crypto.subtle.encrypt(spec, key, utf8.encode(JSON.stringify(payload)))));
  }
  try {
    const bytes = await crypto.subtle.decrypt(spec, key, decode(payload));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch { throw new Error('口令错误或文件损坏。'); }
}

export async function lockBackup(file, secret) {
  if (secret.length < 12) throw new Error('口令至少需要 12 个字符。');
  const meta = { type: 'HLGDW-space-enc', version: 4, created: file.created, ...header() };
  return { ...meta, payload: await transform('encrypt', file, secret, meta.kdf, meta.cipher, meta) };
}

export async function unlockBackup(file, secret) {
  if (!exact(file, ['type', 'version', 'created', 'kdf', 'cipher', 'payload'])
    || file.type !== 'HLGDW-space-enc' || file.version !== 4 || typeof file.created !== 'string'
    || file.created.length !== 24 || typeof file.payload !== 'string' || file.payload.length > 9 * 1024 * 1024) {
    throw new Error('不是可用的加密备份。');
  }
  const { payload, ...meta } = file;
  return transform('decrypt', payload, secret, meta.kdf, meta.cipher, meta);
}

function validEntry(item) {
  return exact(item, keys) && /^[a-f0-9]{24}$/.test(item.id) && typeof item.id === 'string'
    && stamp(item.createdAt) && typeof item.sealNo === 'string' && /^T-\d{8}-[A-F0-9]{6}$/.test(item.sealNo)
    && ['H', 'L', 'G', 'D', 'W'].includes(item.sealColor) && typeof item.encrypted === 'boolean'
    && typeof item.archived === 'boolean' && (!item.archived || item.openedAt !== null)
    && (item.openedAt === null || (stamp(item.openedAt) && item.openedAt >= item.createdAt))
    && (item.unlockType === 'date' ? isoDay(item.unlockAt) && item.target === null
      : item.unlockType === 'pb' && item.unlockAt === null && targetOK(item.target))
    && (item.encrypted ? validParams(item.enc, item.cipher) && typeof item.payload === 'string'
      && /^[a-zA-Z0-9+/]{32,}={0,2}$/.test(item.payload) && item.payload.length % 4 === 0
      : item.enc === null && item.cipher === null && validText(item.payload))
    && sizeOf(item) <= 8192;
}

export const validTape = value => exact(value, ['v', 'items']) && value.v === 1
  && Array.isArray(value.items) && value.items.length <= 30 && value.items.every(validEntry)
  && new Set(value.items.map(entry => entry.id)).size === value.items.length && sizeOf(value) <= 262144;

export function achieved(target, records, today = localDate()) {
  return records.some(r => r.date <= today && r.timing === target.timing
    && r.distance === target.distance && r.cs <= target.cs);
}
export function canOpen(item, records, today = localDate()) {
  return item.openedAt !== null || (item.unlockType === 'date' ? today >= item.unlockAt
    : achieved(item.target, records, today));
}
const context = item => ['HLGDW-tape', ...core.map(k => item[k]), item.sealNo];

export async function seal({ title, body, day, target = null, color = 'G', secret = '' }, records, now = new Date()) {
  const today = localDate(now);
  if (!validText({ title, body })) throw new Error('请填写 1 至 600 字的正文，标题最多 40 字。');
  if (target) {
    if (!targetOK(target)) throw new Error('请检查项目、计时方式与目标秒数。');
    if (achieved(target, records, today)) throw new Error('目标要快于本机同距离、同计时方式的个人最佳。');
  } else if (!isoDay(day) || day <= today) throw new Error('请选今天之后的日期。');
  if (secret && secret.length < 12) throw new Error('口令至少需要 12 个字符。');
  const id = Array.from(random(12), b => b.toString(16).padStart(2, '0')).join('');
  const item = { id, createdAt: now.getTime(), unlockType: target ? 'pb' : 'date',
    unlockAt: target ? null : day, target, sealColor: color, encrypted: !!secret,
    sealNo: 'T-' + today.replaceAll('-', '') + '-' + id.slice(-6).toUpperCase(),
    enc: null, cipher: null, payload: { title, body }, openedAt: null, archived: false };
  if (secret) {
    const { kdf, cipher } = header();
    item.enc = kdf;
    item.cipher = cipher;
    item.payload = await transform('encrypt', item.payload, secret, kdf, cipher, context(item));
  }
  if (!validEntry(item)) throw new Error('无法封存，请检查胶囊内容。');
  return item;
}

export async function unseal(item, records, secret, now = new Date()) {
  if (!validEntry(item) || !canOpen(item, records, localDate(now))) throw new Error('尚未达到开启条件。');
  const letter = item.encrypted ?
    await transform('decrypt', item.payload, secret, item.enc, item.cipher, context(item)) : item.payload;
  if (!validText(letter)) throw new Error('正文不完整，原记录已保留。');
  return letter;
}

// Compare within the same read/write transaction. Another tab can never be
// silently overwritten between previewing the record and clicking confirm.
const ordered = value => ({ v: 1, items: [...value.items].sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id)) });
export function tapes(previous, next) {
  return new Promise((resolve, reject) => {
    if (next && !validTape(next)) return reject(new Error('时间胶囊记录异常或超出 30 条上限。'));
    let expired = false;
    const fail = () => {
      expired = true;
      reject(new Error('时间胶囊存储不可用，请检查浏览器权限。'));
    };
    const req = indexedDB.open('hlgdw25-my', 1);
    req.onblocked = req.onerror = fail;
    req.onupgradeneeded = () => req.result.createObjectStore('tape', { keyPath: 'id' });
    req.onsuccess = () => {
      const db = req.result;
      if (expired) { db.close(); return; }
      let tx;
      try { tx = db.transaction('tape', next ? 'readwrite' : 'readonly'); }
      catch { db.close(); fail(); return; }
      let current;
      let issue;
      tx.oncomplete = () => { db.close(); resolve(next || current); };
      tx.onabort = () => { db.close(); issue ? reject(issue) : fail(); };
      const store = tx.objectStore('tape');
      const read = store.getAll();
      read.onsuccess = () => {
        current = { v: 1, items: read.result };
        if (!validTape(current)) issue = new Error('时间胶囊格式异常，原记录未改动。');
        else current = ordered(current);
        if (!issue && next && (!validTape(previous) || JSON.stringify(current) !== JSON.stringify(ordered(previous))))
          issue = new Error('另一处刚更新了胶囊，请刷新后重试。');
        if (issue) { tx.abort(); return; }
        if (next) {
          store.clear();
          next.items.forEach(item => store.put(item));
        }
      };
    };
  });
}
