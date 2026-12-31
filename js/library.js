// 个人空间仅管理明确列出的本地数据。永远不枚举其他来源、缓存、表单或投票凭据。
import { storageGet, storageSet, toast } from './utils.js';
import { resolveArticle } from './content.js';

export const localKey = name => 'hlgdw25:' + name;
// The original seven groups are the immutable v2 exchange format, including training.
export const managedKeys = Object.freeze(['saved', 'reading', 'recent', 'pb', 'ranks', 'search', 'training']);
export const spaceKeys = Object.freeze([...managedKeys, 'passport', 'duels', 'studio']);
export const legacyKinds = Object.freeze(['文章', '模型', '好物', '赛事', '工作流', '工具']);
export const kinds = [...legacyKinds, '城市', '运动员', '专题', 'AI 实测', '模板'];
const follows = kind => kind === '模型' || kind === '运动员';
const limits = { saved: 500, reading: 100, recent: 30 };
const selector = 'button.save-item[data-save]';
const titleOK = value => typeof value === 'string' && !!value.trim() && value.length <= 240;
const hrefOK = href => typeof href === 'string' && href.length <= 420 &&
  /^#\/[a-z0-9-]+(?:\/(?!\.{1,2}(?:[/?#]|$))[a-zA-Z0-9._-]+){0,3}(?:\?[a-zA-Z0-9_.~%=&,+-]+)?$/.test(href);
const unique = rows => new Set(rows.map(r => r.href)).size === rows.length;
const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const dated = row => integer(row.at, 0, 8640000000000000);

function validItem(row, group) {
  if (!row || !hrefOK(row.href) || !titleOK(row.title)) return false;
  if (Object.keys(row).length !== (group === 'reading' ? 9 : 3)) return false;
  if (group === 'saved') return kinds.includes(row.kind);
  if (!dated(row)) return false;
  if (group === 'recent') return true;
  return (row.href === resolveArticle(row.href)?.href || /^#\/(?:journal\/)?features\/[a-z0-9-]+$/.test(row.href)) &&
    typeof row.done === 'boolean' &&
    integer(row.percent, 0, 100) && integer(row.pixel, 0, 10000000) &&
    integer(row.width, 0, 100000) && integer(row.anchor, -1, 10000) &&
    integer(row.offset, -100000, 100000);
}

export function validList(rows, name) {
  return Object.hasOwn(limits, name) && Array.isArray(rows) && rows.length <= limits[name] &&
    rows.every(row => validItem(row, name)) && unique(rows);
}

export function localList(name) {
  try {
    const rows = JSON.parse(storageGet(localKey(name), '[]'));
    if (validList(rows, name)) return rows;
  } catch { /* 存储被禁用或已有记录无法解析。 */ }
  return [];
}

const notify = name => window.dispatchEvent(new Event('hlgdw:' + name));
const channel = name => name === 'saved' ? 'saves' : name;
function persist(name, rows) {
  // 若有其他版本的数据或磁盘损坏，浏览本页不应把它们当作空记录覆盖。
  try {
    if (!validList(JSON.parse(storageGet(localKey(name), '[]')), name)) return false;
  } catch { return false; }
  if (!validList(rows, name) || !storageSet(localKey(name), JSON.stringify(rows))) return false;
  notify(channel(name));
  return true;
}
export const listSaved = () => localList('saved');
export const isSaved = href => listSaved().some(row => row.href === href);
export const readState = href => localList('reading').find(item => item.href === href);
export function getResume() {
  const entry = localList('reading').find(item => !item.done && item.pixel > 0 && item.percent < 100);
  return entry ? { href: entry.href, title: entry.title, percent: entry.percent } : null;
}

function putFirst(name, row) {
  const rows = localList(name).filter(item => item.href !== row.href);
  return persist(name, [row, ...rows].slice(0, limits[name]));
}

export function remember(href, title) {
  if (!titleOK(title) || typeof href !== 'string') return;
  // 不记录来源页、表单预填信息、成绩参数或访客自定义内容。
  const safeDetail = /^#\/(?:workflows\?id=[a-z0-9-]+|tools\?tool=[a-z-]+|track\?event=\d+)$/.test(href);
  const route = safeDetail ? href : resolveArticle(href)?.href || href.split('?')[0];
  if (!hrefOK(route) || ['#/space', '#/my', '#/home', '#/contact', '#/join'].includes(route)) return;
  putFirst('recent', { href: route, title: title.trim(), at: Date.now() });
}

export function recordReading(state) {
  return putFirst('reading', { ...state, at: Date.now() });
}

function toggleSave(button) {
  const { save: href, kind, title } = button.dataset;
  const record = { href, kind, title };
  if (!validItem(record, 'saved')) {
    toast('这项内容暂时无法收藏，请刷新后重试。');
    return;
  }
  const previous = listSaved();
  const exists = previous.some(item => item.href === href);
  if (!exists && previous.length >= limits.saved) {
    toast('已存 500 项，请先移除一项。');
    return;
  }
  const next = exists ? previous.filter(item => item.href !== href) : [record, ...previous];
  const message = exists ? (follows(kind) ? '已取消关注' : '已取消收藏')
    : (follows(kind) ? '已关注' + kind : '已收藏到我的空间');
  toast(persist('saved', next) ? message : '无法保存，请检查浏览器的存储权限和可用空间。');
}

function syncButton(button, saved) {
  const active = saved.has(button.dataset.save);
  const verb = follows(button.dataset.kind) ? '关注' : '收藏';
  const label = active ? '已' + verb : verb;
  if (button.textContent !== label) button.textContent = label;
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', verb + '，' + button.dataset.title);
  button.title = active ? '取消' + verb : label;
}

let initialized = false;
export function initLibrary() {
  if (initialized) return;
  initialized = true;
  let saved;
  const sync = () => {
    saved = new Set(listSaved().map(row => row.href));
    document.querySelectorAll(selector).forEach(button => syncButton(button, saved));
  };
  sync();
  window.addEventListener('hlgdw:saves', sync);
  window.addEventListener('storage', event => {
    if (event.key == null) spaceKeys.forEach(name => notify(channel(name)));
    else {
      const key = spaceKeys.find(name => localKey(name) === event.key);
      if (key) notify(channel(key));
    }
  });
  document.addEventListener('click', event => {
    const button = event.target.closest?.(selector);
    if (button && !button.disabled) toggleSave(button);
  });
  // 各模块异步插入卡片，仅同步新节点。文字更新不会触发重复渲染。
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes' && record.target.matches(selector)) syncButton(record.target, saved);
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches(selector)) syncButton(node, saved);
        node.querySelectorAll(selector).forEach(button => syncButton(button, saved));
      }
    }
  }).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['data-save', 'data-kind', 'data-title']
  });
}

export function notifyLibraryChange(names) {
  names.forEach(name => notify(channel(name)));
}
