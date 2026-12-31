import { blank, labels, legacyData, names, storageKey, valid } from './schema.js';
import { exact, sizeOf, tapes, unlockBackup } from './tape.js';

const maxBytes = 6 * 1024 * 1024;
export const maxFile = 10 * 1024 * 1024;
const bad = '备份格式不正确，原记录未改动。';
const fresh = '记录已在其他页面更新，请刷新后重试。';
const tooLarge = '备份超过 6 MiB，请先单独保存训练记录并整理空间。';
const blocked = '本地存储不可用，请检查浏览器权限。';

export async function readSpace(storage, readTape = tapes) {
  const raw = {}, data = {}, issues = {};
  await Promise.all(names.map(async name => {
    data[name] = blank(name);
    try {
      raw[name] = name === 'tape' ? await readTape() : (storage ?? localStorage).getItem(storageKey(name));
    } catch {
      issues[name] = name === 'tape' ? '时间胶囊读取失败，原记录已保留。' : blocked;
      return;
    }
    try {
      const value = name === 'tape' ? raw[name] : raw[name] === null ? blank(name) : JSON.parse(raw[name]);
      if (!await valid(name, value)) throw new Error();
      data[name] = value;
    } catch { issues[name] = '格式异常或组件不可用，原记录已保留。'; }
  }));
  return { raw, data, issues };
}

function assertReadable(state, groups) {
  const unreadable = groups.filter(name => !names.includes(name) || state.issues[name]);
  if (unreadable.length) throw new Error('暂时无法操作以下分组：' + unreadable.map(n => labels[n] || '未知分组').join('、'));
}
async function validateGroups(data) {
  for (const [name, value] of Object.entries(data)) {
    if (!await valid(name, value)) throw new Error((labels[name] || '未知分组') + '格式不正确。');
  }
}
export async function backupV4(state) {
  assertReadable(state, names);
  const data = { ...state.data };
  if (data.studio.length) data.studio = (await import('../studio/drafts.js')).backupDrafts(data.studio);
  const file = { type: 'HLGDW-space', version: 4, created: new Date().toISOString(), data };
  if (!exact(data, names)) throw new Error(bad);
  await validateGroups(data);
  if (sizeOf(file) > maxBytes) throw new Error(tooLarge);
  return file;
}
function checkKeys(item, depth = 0) {
  if (depth > 18) throw new Error(bad);
  if (item && typeof item === 'object') {
    for (const [key, row] of Object.entries(item)) {
      if (['__proto__','constructor','prototype'].includes(key)) throw new Error(bad);
      checkKeys(row, depth + 1);
    }
  }
}

export async function prepareImport(input, state, secret = '') {
  if (sizeOf(input) > maxFile) throw new Error('文件过大。');
  const file = input?.type === 'HLGDW-space-enc' ? await unlockBackup(input, secret) : input;
  if (file?.type !== 'HLGDW-space' || !file.data || Array.isArray(file.data) || typeof file.data !== 'object') {
    throw new Error(bad);
  }
  if (sizeOf(file) > maxBytes) throw new Error(tooLarge);
  checkKeys(file);
  const { version, created, data } = file;
  let changes = data;
  if (version === 4) {
    if (!exact(file, ['version','type','created','data']) || !exact(data, names) ||
        typeof created !== 'string' || created.length > 64 || !Number.isFinite(Date.parse(created))) throw new Error(bad);
  } else {
    if (!exact(file, created === undefined ? ['version','type','data'] : ['version','type','created','data'])
        || !await legacyData(version, data, created)) throw new Error(bad);
    changes = (await import('../pages/space.js')).restoreGroups(file, state.raw);
  }
  assertReadable(state, Object.keys(changes));
  await validateGroups(changes);
  if (changes.studio?.some(row => row.photo !== null)) throw new Error('旧版草稿不应包含本机照片标识。');
  return { version, changes };
}

// IndexedDB and localStorage are not a single transaction. Check both snapshots,
// shrink local records before growing them and compensate only our own writes.
export async function commit(state, changes, storage, writeTape = tapes) {
  const groups = Object.keys(changes);
  assertReadable(state, groups);
  await validateGroups(Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== null)));
  const edits = groups.filter(name => name !== 'tape').map(name => {
    const before = state.raw[name];
    const after = changes[name] === null ? null : JSON.stringify(changes[name]);
    return { key: storageKey(name), before, after, diff: (after?.length || 0) - (before?.length || 0) };
  }).sort((a, b) => a.diff - b.diff);
  const store = edits.length ? storage ?? localStorage : null;
  function compare() {
    if (edits.some(row => store.getItem(row.key) !== row.before)) throw new Error(fresh);
  }
  compare();
  const put = (key, value) => value === null ? store.removeItem(key) : store.setItem(key, value);
  const written = [];
  const next = Object.hasOwn(changes, 'tape') ? changes.tape ?? blank('tape') : null;
  if (next) await writeTape(state.raw.tape, next);
  try {
    compare();
    for (const row of edits) {
      if (row.before === row.after) continue;
      if (store.getItem(row.key) !== row.before) throw new Error(fresh);
      put(row.key, row.after);
      written.push(row);
    }
  } catch (error) {
    let restored = true;
    for (const row of written.reverse()) {
      try {
        if (store.getItem(row.key) === row.after) put(row.key, row.before);
        else restored = false;
      } catch { restored = false; }
    }
    if (next) {
      try { await writeTape(next, state.raw.tape); }
      catch { restored = false; }
    }
    if (!restored) throw new Error('部分记录未能恢复，请检查本地权限并用备份恢复。');
    throw new Error(error.message === fresh ? fresh : '写入失败，已恢复原记录。请检查浏览器剩余空间。');
  }
}
