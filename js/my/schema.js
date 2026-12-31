// MY owns only these explicitly named records. No key enumeration or API fallback.
import { validList, spaceKeys, localKey } from '../library.js';
import { shortcuts } from '../lab/index.js';
import { validTraining, localDate } from '../training-log.js';
import { validateRanks } from '../ranks.js';
import { validPassport, emptyPassport } from '../space/passport.js';
import { validTape, sizeOf, exact, stamp } from './tape.js';

export const labels = Object.freeze({
  saved: '收藏与关注', reading: '阅读进度', recent: '最近浏览', pb: '个人成绩',
  ranks: '榜单记录', search: '搜索历史', training: '训练日志', passport: '城市足迹',
  duels: '第九道记录', studio: '经典创作草稿', 'journal-highlights': '期刊划线',
  downloads: '下载记录', 'arena:baton': '接力链', 'arena:races': '竞技场对决',
  'arena:settings': '赛道偏好', watch: '模型笔记', lab: '实验存档', annual: '年度快照',
  settings: '空间偏好', works: '创作工程', tape: '时间胶囊'
});
export const names = Object.keys(labels);
export const storageKey = name => localKey(name === 'works' ? 'pressDrafts' : name);
export function blank(name) {
  switch (name) {
    case 'passport': return emptyPassport();
    case 'downloads': case 'lab': case 'tape': return { v: 1, items: [] };
    case 'arena:races': return { version: 1, rows: [] };
    case 'arena:settings': return { version: 1, view: 'broadcast', quality: 'auto' };
    case 'watch': return { v: 1, notes: [] };
    case 'annual': return { v: 1, snaps: [] };
    case 'settings': return { v: 1, tourSeen: false, lastBackupAt: null };
    default: return [];
  }
}

const line = (s, n) => typeof s === 'string' && s.length <= n && !/[\x00-\x1f\x7f]/.test(s);
const text = (s, n) => typeof s === 'string' && s.length <= n && !/[\x00-\x08\x0b-\x1f\x7f]/.test(s);
const code = v => line(v, 120) && /^[\p{L}\p{N}][\p{L}\p{N}._:-]*$/u.test(v);
const uint = n => Number.isSafeInteger(n) && n >= 0;
const rowsOK = (rows, n, valid, key = 'id') => Array.isArray(rows) && rows.length <= n &&
  rows.every(valid) && new Set(rows.map(r => r[key])).size === rows.length;
const items = (v, n, valid, key = 'items', id = 'id') => exact(v, ['v', key]) &&
  v.v === 1 && rowsOK(v[key], n, valid, id);

function highlight(r) {
  return exact(r, ['id', 'href', 'articleId', 'articleVersion', 'chapterId', 'quote', 'prefix', 'suffix',
    'offset', 'color', 'createdAt', 'updatedAt']) && code(r.id) && line(r.href, 420) &&
    /^#\/journal\/(?:features|issues|news|notes)\/[a-z0-9-]+$/.test(r.href) &&
    code(r.articleId) && code(r.articleVersion) && code(r.chapterId) && text(r.quote, 280) && !!r.quote.trim()
    && text(r.prefix, 32) && text(r.suffix, 32) && uint(r.offset) && r.offset <= 10000000
    && ['gold', 'red', 'gray'].includes(r.color) && stamp(r.createdAt) && stamp(r.updatedAt) && r.createdAt <= r.updatedAt;
}
const tools = ['chrono', 'scope', 'logic', 'circuit', 'clock', 'embed', 'hardware', 'cost', ...shortcuts.map(([id]) => id)];
function experiment(r) {
  return exact(r, ['id', 'tool', 'at', 'title', 'summary', 'note', 'href']) && code(r.id) && stamp(r.at) &&
    tools.includes(r.tool) && line(r.title, 120) && !!r.title.trim() && line(r.summary, 200) && text(r.note, 280) &&
    line(r.href, 420) && /^#\/lab\/(?:chrono|scope|logic|circuit|clock|embed|intelligence\/(?:hardware|cost)|tools\/[a-z0-9-]+)(?:\?[a-zA-Z0-9_.~%=&,+-]+)?$/.test(r.href);
}
function download(r) {
  return exact(r, ['id', 'itemId', 'href', 'title', 'kind', 'at']) && code(r.id) && code(r.itemId) &&
    r.href === '#/store/' + r.itemId && /^[a-z0-9-]+$/.test(r.itemId) && line(r.title, 160) &&
    !!r.title.trim() && r.kind === 'download' && stamp(r.at);
}
export const metricLabels = Object.freeze({
  trainingDays: '训练天数', meters: '累计米数', pbCount: '成绩条数', citiesCount: '城市足迹',
  duelsCount: '对决记录', batonCount: '接力链', worksCount: '更新的草稿', highlightsCount: '阅读划线',
  labCount: '实验存档', tapeOpenedCount: '拆开的胶囊'
});
function annualSnap(r) {
  return exact(r, ['id', 'year', 'savedAt', 'metrics']) && code(r.id) && stamp(r.savedAt)
    && Number.isInteger(r.year) && r.year >= 1900 && r.year <= 9999 &&
    exact(r.metrics, Object.keys(metricLabels)) && Object.values(r.metrics).every(uint);
}
const emptyList = rows => Array.isArray(rows) && !rows.length;

// Reuse the original readers without loading every other page for a first-time visitor.
export async function valid(name, value) {
  switch (name) {
    case 'saved': case 'reading': case 'recent': return validList(value, name);
    case 'pb': return emptyList(value) || (await import('../pages/pb.js')).validatePB(value);
    case 'ranks': return validateRanks(value);
    case 'search': return Array.isArray(value) && value.length <= 30 && value.every(q => typeof q === 'string' && q.length <= 256);
    case 'training': return validTraining(value);
    case 'passport': return validPassport(value);
    case 'duels': return emptyList(value) || (await import('../space/duels.js')).validDuels(value);
    case 'studio': return emptyList(value) || (await import('../studio/drafts.js')).validDrafts(value);
    case 'journal-highlights': return rowsOK(value, 300, highlight) && sizeOf(value) <= 300000;
    case 'downloads': return items(value, 200, download);
    case 'arena:baton': return emptyList(value) || (await import('../arena/storage.js')).isBatonList(value);
    case 'arena:races': return (exact(value, ['version', 'rows']) && value.version === 1 && emptyList(value.rows)) ||
      (await import('../arena/storage.js')).isRaceList(value);
    case 'arena:settings': return exact(value, ['version', 'view', 'quality']) && value.version === 1 &&
      ['broadcast', 'first', 'photo'].includes(value.view) && ['auto', '2d', 'high'].includes(value.quality);
    case 'watch': return items(value, 50, r => exact(r, ['modelId', 'note', 'at']) && code(r.modelId) &&
      text(r.note, 200) && stamp(r.at), 'notes', 'modelId');
    case 'lab': return items(value, 80, experiment);
    case 'annual': return items(value, 6, annualSnap, 'snaps');
    case 'settings': return exact(value, ['v', 'tourSeen', 'lastBackupAt']) && value.v === 1 &&
      typeof value.tourSeen === 'boolean' && (value.lastBackupAt === null || stamp(value.lastBackupAt));
    case 'works': return emptyList(value) || (await import('../press/model.js')).validWorks(value);
    case 'tape': return validTape(value);
    default: return false;
  }
}

export function rows(value) {
  return Array.isArray(value) ? value : value.cities || value.rows || value.items || value.notes || value.snaps || [value];
}

export function annual(data, year, now = new Date()) {
  const today = localDate(now);
  const inYear = day => Number(day.slice(0, 4)) === year && day <= today;
  const at = ms => ms !== null && ms <= +now && new Date(ms).getFullYear() === year;
  const training = data.training.filter(r => inYear(r.date));
  return {
    trainingDays: new Set(training.map(r => r.date)).size,
    meters: training.reduce((n, r) => n + r.distance * r.sets, 0),
    pbCount: data.pb.filter(r => inYear(r.date)).length,
    citiesCount: data.passport.cities.filter(r => at(r.at)).length,
    duelsCount: [...data.duels, ...data['arena:races'].rows].filter(r => at(r.at)).length,
    batonCount: data['arena:baton'].filter(r => at(r.at)).length,
    worksCount: [...data.studio, ...data.works].filter(r => at(Date.parse(r.updatedAt))).length,
    highlightsCount: data['journal-highlights'].filter(r => at(r.createdAt)).length,
    labCount: data.lab.items.filter(r => at(r.at)).length,
    tapeOpenedCount: data.tape.items.filter(r => at(r.openedAt)).length
  };
}

export async function legacyData(version, data, created) {
  if (![1, 2, 3].includes(version)) return false;
  const backup = { type: 'HLGDW-space', version, data };
  if (created !== undefined) backup.created = created;
  if (!Object.keys(data).every(name => spaceKeys.includes(name))) return false;
  return (await import('../pages/space.js')).validBackup(backup);
}
