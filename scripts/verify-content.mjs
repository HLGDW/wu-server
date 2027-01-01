#!/usr/bin/env node
// 内容完整性校验（零依赖 Node ESM）。
// 用法：node scripts/verify-content.mjs
// 成功 exit 0；发现任何错误时逐条输出到 stderr 并 exit 1。
// 只读取仓库公开数据模块、catalogue 与 downloads/assets/share 文件，不访问网络。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = resolve(HERE, '..');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OLD_IDS = ['handbook', 'wallpaper', 'tee', 'badge', 'slides', 'training', 'wallpaper-2', 'mat',
  'calendar', 'posters', 'scores', 'workflows', 'lab-notes', 'cap', 'towel', 'bottle'];
const NEW_IDS = ['rules-card', 'training-pro', 'wallpaper-3', 'pcb-ruler', 'bib-pocket', 'brass-bookmark', 'mark-8k'];
const TOOLS = 'split-board relay-plan meet-order pace-band lap-watch adc-steps uart-clock fixed-point fft-bins ai-budget ai-votes shot-list brief-pack time-block publish-check'.split(' ');
const CITY_IDS = 'hefei fuyang shanghai beijing guangzhou shenzhen hangzhou chengdu tokyo london berlin eugene'.split(' ').map(slug => 'city-' + slug);
const ALL_IDS = [...OLD_IDS, ...NEW_IDS, ...TOOLS, ...CITY_IDS];
const NEW_DOWNLOADS = {
  'rules-card': 'rules-card.pdf',
  'training-pro': 'training-pro.xlsx',
  'wallpaper-3': 'wallpaper-3.zip',
  'mark-8k': 'hlgdw-black-8k.png',
};
const NEW_MERCH = ['pcb-ruler', 'bib-pocket', 'brass-bookmark'];
const BUNDLE_TASKS = ['code', 'study', 'write', 'image', 'math', 'agent', 'long', 'budget'];
const MIN_COUNTS = { rules: 8, events: 6, trackNews: 8, officialLinks: 10, aiNews: 12, aiModels: 6, bundles: 8 };

export function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch { return false; }
}

function isNonEmptyString(value) { return typeof value === 'string' && value.trim().length > 0; }
function isStringArray(value, min = 0) {
  return Array.isArray(value) && value.length >= min && value.every(item => isNonEmptyString(item));
}

export async function validateContent({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  const stats = {};
  const add = (scope, message) => errors.push(`${scope}: ${message}`);
  const rel = (scope, name) => `${scope}.${name}`;
  const load = async relPath => {
    const absolute = join(root, relPath);
    if (!existsSync(absolute)) { add(relPath, '文件不存在'); return null; }
    try { return await import(pathToFileURL(absolute).href); }
    catch (error) { add(relPath, '无法导入：' + error.message); return null; }
  };
  const fileExists = relPath => existsSync(join(root, relPath));
  const webpOk = relPath => {
    if (!fileExists(relPath)) return false;
    const bytes = readFileSync(join(root, relPath));
    return bytes.length > 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  };
  const requireDate = (scope, label, value, required = true) => {
    if ((value === undefined || value === null || value === '') && !required) return;
    if (!isValidDate(value)) add(scope, `${label} 不是 YYYY-MM-DD 日期：${JSON.stringify(value)}`);
  };
  const requireText = (scope, label, value) => {
    if (!isNonEmptyString(value)) add(scope, `${label} 不能为空`);
  };
  const requireUrl = (scope, label, value, required = true) => {
    if ((value === undefined || value === null || value === '') && !required) return;
    if (!isHttpUrl(value)) add(scope, `${label} 不是 http(s) 链接：${JSON.stringify(value)}`);
  };
  const requireWebp = (scope, relPath) => {
    if (!fileExists(relPath)) add(scope, `缺少图片 ${relPath}`);
    else if (!webpOk(relPath)) add(scope, `图片不是有效 WebP：${relPath}`);
  };
  const checkUnique = (scope, label, values) => {
    const seen = new Set();
    for (const value of values) {
      if (seen.has(value)) add(scope, `${label} 重复：${JSON.stringify(value)}`);
      seen.add(value);
    }
  };

  const [catalogueMod, flowsMod, regionMod, trackMod, aiMod, trustMod, trackPage, contentMod, cityMod, studioMod, shareMod] =
    await Promise.all([
      load('js/catalogue.js'), load('js/flows.js'), load('js/regions.js'), load('js/track-desk.js'),
      load('js/ai-desk.js'), load('js/trust-data.js'), load('js/pages/track.js'), load('js/content.js'),
      load('js/city/index.js'), load('js/studio/registry.js'), load('js/share-manifest.js'),
    ]);

  // ---------- 索引 ----------
  const items = catalogueMod && typeof catalogueMod.getCatalogue === 'function'
    ? await catalogueMod.getCatalogue() : [];
  const WORKFLOWS = flowsMod?.WORKFLOWS ?? [];
  const flowIds = new Set(WORKFLOWS.map(flow => flow.id));
  const CALENDAR_2027 = trackPage?.CALENDAR_2027 ?? [];
  const calendarNames = new Set(CALENDAR_2027.map(meet => meet.name));
  const NEW = contentMod?.NEWS ?? [];
  const ARTICLES = contentMod?.ARTICLES ?? {};
  const newsIds = new Set();
  NEW.forEach((item, index) => {
    newsIds.add(String(index));
    if (item.id !== undefined) newsIds.add(String(item.id));
    if (item.legacyIndex !== undefined) newsIds.add(String(item.legacyIndex));
  });
  const weeklyIds = new Set(Object.keys(ARTICLES));
  const catalogueIds = new Set(items.map(item => item.id));
  const ruleSlugs = new Set((trackMod?.TRACK_RULES ?? []).map(rule => rule.slug));
  const eventSlugs = new Set((trackMod?.TRACK_EVENTS ?? []).map(event => event.slug));
  const trackNewsIds = new Set((trackMod?.TRACK_NEWS ?? []).map(item => item.id));
  const aiNewsIds = new Set((aiMod?.AI_NEWS ?? []).map(item => item.id));
  const aiModelIds = new Set((aiMod?.AI_MODELS ?? []).map(item => item.id));
  const regionSlugs = new Set((cityMod?.cities ?? []).map(region => region.slug));
  const templateIds = new Set((studioMod?.templates ?? []).map(item => item.id));
  if (regionSlugs.size !== 12 || CITY_IDS.some(id => !regionSlugs.has(id.slice(5)))) add('city', '12 城清单不匹配');
  stats.cities = regionSlugs.size;
  stats.templates = templateIds.size;
  if (templateIds.size !== 15) add('studio', '模板清单应有 15 项');
  const noteSlugs = new Set((trustMod?.NOTES ?? []).map(note => note.slug));

  const world = new Set((await import('../js/world/nodes.js')).nodes.map(city => city.slug));
  const STATIC_ROUTES = new Set(['', 'home', 'story', 'join', 'contact', 'poll', 'discuss', 'weekly',
    'track', 'track-lab', 'track-desk', 'ai', 'ai-ranking', 'ai/arena', 'ai-desk', 'ai-assistant',
    'field-notes', 'store', 'sponsor', 'changelog', 'workflows', 'tools', 'pb', 'bib', 'space', 'my',
    'v1', 'arena', 'arena/race', 'arena/baton', 'lab', 'lab/tools', 'lab/intelligence',
    'world', 'world/cities', 'studio/collection', 'studio/templates', 'studio/works', 'journal', 'journal/issues/001',
    'training', 'pace', 'credits', 'reaction', 'labs', 'region', 'studio', 'race-lab', 'features', 'ai/real-test', 'privacy', 'standards', 'notes']);

  const checkInternal = (raw, scope) => {
    if (!isNonEmptyString(raw)) { add(scope, '内部链接为空'); return; }
    if (raw.startsWith('?id=')) {
      const id = new URLSearchParams(raw.slice(1)).get('id');
      if (!id || !flowIds.has(id)) add(scope, `?id= 指向不存在的工作流：${JSON.stringify(id)}`);
      return;
    }
    if (!raw.startsWith('#/')) { add(scope, `内部链接必须以 #/ 或 ?id= 开头：${raw}`); return; }
    const [pathPart, query = ''] = raw.slice(2).split('?');
    const params = new URLSearchParams(query);
    const segments = pathPart.split('/');
    let ok = false;
    if (STATIC_ROUTES.has(pathPart)) ok = true;
    else if (segments.length === 2) {
      const [head, tail] = segments;
      if (head === 'store') ok = catalogueIds.has(tail);
      else if (head === 'studio') ok = templateIds.has(tail) &&
        (!params.has('city') || regionSlugs.has(params.get('city'))) &&
        (!params.has('work') || ['poster', 'wallpaper', 'bib', 'card'].includes(params.get('work')));
      else if (head === 'region') ok = regionSlugs.has(tail);
      else if (head === 'news') ok = newsIds.has(tail);
      else if (head === 'weekly') ok = weeklyIds.has(tail);
      else if (head === 'post') ok = newsIds.has(tail) || weeklyIds.has(tail);
      else if (head === 'notes') ok = noteSlugs.has(tail);
      else if (head === 'track-desk') ok = ruleSlugs.has(tail);
      else if (head === 'ai-desk') ok = aiNewsIds.has(tail);
    } else if (segments.length === 3) {
      const [head, middle, tail] = segments;
      if (head === 'world' && middle === 'cities') ok = world.has(tail);
      else if (head === 'track-desk' && middle === 'news') ok = trackNewsIds.has(tail);
      else if (head === 'track' && middle === 'event') ok = eventSlugs.has(tail);
      else if (head === 'ai-desk' && middle === 'model') ok = aiModelIds.has(tail);
    }
    if (!ok) { add(scope, `内链目标不存在：${raw}`); return; }
    if (pathPart === 'workflows' && params.has('id') && !flowIds.has(params.get('id'))) {
      add(scope, `工作流 id 不存在：${raw}`);
    }
    if (pathPart === 'track' && params.has('event')) {
      const event = params.get('event');
      if (/^\d+$/.test(event) && Number(event) >= CALENDAR_2027.length) add(scope, `赛历事件越界：${raw}`);
    }
  };

  const scanValue = (scope, value, path, key = '') => {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => scanValue(scope, entry, `${path}[${index}]`, key));
      return;
    }
    if (value && typeof value === 'object') {
      for (const [childKey, child] of Object.entries(value)) {
        const childPath = path ? `${path}.${childKey}` : childKey;
        if (childKey === 'relatedWorkflows' || childKey === 'workflows') {
          if (!Array.isArray(child)) add(scope, `${childPath} 必须是数组`);
          else for (const entry of child) {
            const id = typeof entry === 'string' ? entry : entry && typeof entry === 'object' ? entry.id : '';
            if (!id || !flowIds.has(id)) add(scope, `${childPath} 引用了不存在的工作流 id：${JSON.stringify(id)}`);
          }
        }
        scanValue(scope, child, childPath, childKey);
      }
      return;
    }
    if (typeof value !== 'string') return;
    const text = value.trim();
    if (!text) return;
    if (/^(javascript|data|vbscript):/i.test(text)) add(scope, `${path} 含禁止协议：${text.slice(0, 60)}`);
    if (text.startsWith('#/') || text.startsWith('?id=')) checkInternal(text, path);
    const urlKey = /^(url|sourceUrl|officialUrl|website|link|href|source|licenseUrl|docsUrl|repoUrl)$/i.test(key)
      || /Url$/i.test(key);
    if (urlKey && !text.startsWith('#/') && !text.startsWith('?id=')) {
      if (!isHttpUrl(text)) add(scope, `${path} 不是 http(s) 链接：${text}`);
    } else if (/^https?:\/\//i.test(text) && !isHttpUrl(text)) {
      add(scope, `${path} 链接格式无效：${text}`);
    }
    if (/^(date|startDate|endDate|verifiedAt|updatedAt|publishedAt|releaseDate|releasedAt|checkedAt|lastCheckedAt|retrievedAt)$/.test(key)) {
      if (!isValidDate(text)) add(scope, `${path} 不是 YYYY-MM-DD 日期：${text}`);
    }
  };

  // ---------- 好物目录 ----------
  const catScope = 'catalogue';
  if (catalogueMod) {
    if (items.length !== 50) add(catScope, `商品总数应为 50，实际 ${items.length}`);
    const ids = items.map(item => item.id);
    checkUnique(catScope, 'id', ids);
    for (const id of ALL_IDS) {
      if (!catalogueIds.has(id)) add(catScope, `缺少商品 id：${id}`);
    }
    for (const id of ids) {
      if (!ALL_IDS.includes(id)) add(catScope, `出现未登记商品 id：${id}`);
    }
    const modes = { download: [], online: [], interest: [] };
    for (const item of items) {
      const scope = `catalogue.${item.id}`;
      if (!SLUG_RE.test(String(item.id))) add(scope, 'id 不是小写 slug');
      for (const field of ['name', 'short', 'desc', 'story', 'spec', 'cat', 'format', 'price']) {
        requireText(scope, field, item[field]);
      }
      if (!['download', 'online', 'interest'].includes(item.mode)) add(scope, `未知 mode：${item.mode}`);
      else modes[item.mode].push(item);
      if (item.href !== `#/store/${item.id}`) add(scope, `href 应为 #/store/${item.id}`);
      const image = TOOLS.includes(item.id) ? `assets/store/${item.id}.webp`
        : CITY_IDS.includes(item.id) ? `assets/cities/${item.id.slice(5)}-sm.webp` : `assets/product-${item.id}.webp`;
      if (item.image !== '/' + image) add(scope, 'image 应为 /' + image);
      requireWebp(scope, image);
      if (TOOLS.includes(item.id) && (item.mode !== 'download' || item.file !== item.id + '.zip')) add(scope, '工具包不匹配');
      if (CITY_IDS.includes(item.id) && (item.mode !== 'online' || item.route !== '#/world/cities/' + item.city)) add(scope, '实景档案应指向城市巡礼');
      if (item.mode === 'download') {
        if (!isNonEmptyString(item.file) || item.file.includes('/') || item.file.includes('\\')) {
          add(scope, `file 必须是 downloads/ 下的文件名：${JSON.stringify(item.file)}`);
        } else {
          const file = `downloads/${item.file}`;
          if (!fileExists(file)) add(scope, `缺少下载文件 ${file}`);
          else {
            const actual = statSync(join(root, file)).size;
            if (!Number.isInteger(item.bytes) || item.bytes !== actual) {
              add(scope, `bytes 不匹配：catalogue=${item.bytes} 实际=${actual} (${file})`);
            }
          }
        }
        if (item.download !== `/downloads/${item.file}`) add(scope, `download 应为 /downloads/${item.file}`);
      } else if (item.mode === 'online') {
        if (!isNonEmptyString(item.route)) add(scope, '在线商品缺少 route');
        else checkInternal(item.route, `${scope}.route`);
        if (item.file || item.download) add(scope, '在线商品不应有 file/download');
      } else if (item.mode === 'interest') {
        if (!isNonEmptyString(item.detailImage) && !fileExists(`assets/detail-${item.id}.webp`)) {
          add(scope, `缺少概念图 assets/detail-${item.id}.webp`);
        }
        const detail = item.detailImage || `/assets/detail-${item.id}.webp`;
        if (detail !== `/assets/detail-${item.id}.webp`) add(scope, `detailImage 应为 /assets/detail-${item.id}.webp`);
        requireWebp(scope, `assets/detail-${item.id}.webp`);
      }
      if (item.preview !== undefined) {
        if (!isStringArray(item.preview, 1)) add(scope, 'preview 必须是非空字符串数组');
        else item.preview.forEach((caption, index) => {
          requireWebp(scope, `assets/preview-${item.id}-${index + 1}.webp`);
        });
      }
      if (!Array.isArray(item.related) || item.related.length === 0) add(scope, 'related 不能为空');
      else {
        checkUnique(scope, 'related', item.related);
        for (const related of item.related) {
          if (!catalogueIds.has(related)) add(scope, `related 指向不存在的商品：${related}`);
          if (related === item.id) add(scope, 'related 不能指向自己');
        }
      }
      if (item.read !== undefined) {
        const list = Array.isArray(item.read) ? item.read : null;
        if (!list) add(scope, 'read 必须是 [href, label] 数组');
        else {
          const pairs = list.length > 0 && Array.isArray(list[0])
            ? list
            : (list.length % 2 === 0 ? list.reduce((all, value, index) => index % 2 ? all : [...all, [list[index], list[index + 1]]], []) : null);
          if (!pairs) add(scope, 'read 必须是 [href, label] 成对数组');
          else for (const entry of pairs) {
            if (!Array.isArray(entry) || entry.length !== 2 || !isNonEmptyString(entry[1])) {
              add(scope, `read 条目格式应为 [href, label]：${JSON.stringify(entry)}`);
              continue;
            }
            checkInternal(entry[0], `${scope}.read`);
          }
        }
      }
      if (item.aliases !== undefined) {
        if (!isStringArray(item.aliases, 1)) add(scope, 'aliases 必须是非空字符串数组');
      }
      scanValue(scope, item);
    }
    stats.catalogue = { total: items.length, download: modes.download.length,
      online: modes.online.length, interest: modes.interest.length };
    if (modes.download.length !== 28) add(catScope, `下载类商品应为 28，实际 ${modes.download.length}`);
    if (modes.online.length !== 13) add(catScope, `在线商品应为 13，实际 ${modes.online.length}`);
    if (modes.interest.length !== 9) add(catScope, `概念周边应为 9，实际 ${modes.interest.length}`);
    for (const id of OLD_IDS) if (!catalogueIds.has(id)) add(catScope, `旧商品 id 丢失：${id}`);
    for (const id of NEW_IDS) {
      const item = items.find(row => row.id === id);
      if (item && (!Array.isArray(item.aliases) || item.aliases.length === 0)) add(catScope, `新品 ${id} 缺少 aliases`);
    }
    const training = items.find(row => row.id === 'training');
    if (!training || !Array.isArray(training.aliases) || !training.aliases.includes('训练表')) {
      add(catScope, 'training.aliases 必须包含「训练表」');
    }
    for (const [id, file] of Object.entries(NEW_DOWNLOADS)) {
      const item = items.find(row => row.id === id);
      if (!item) continue;
      if (item.file !== file) add(catScope, `${id}.file 应为 ${file}`);
      if (item.mode !== 'download') add(catScope, `${id} 应提供直接下载`);
      if (id === 'mark-8k') {
        const path = `downloads/${file}`;
        if (!fileExists(path)) continue;
        const png = readFileSync(join(root, path));
        if (png.length !== 1078831 || png.subarray(0, 16).toString('hex') !== '89504e470d0a1a0a0000000d49484452' ||
            png.readUInt32BE(16) !== 7680 || png.readUInt32BE(20) !== 4800 ||
            png.subarray(-12).toString('hex') !== '0000000049454e44ae426082') {
          add(catScope, `${id} 应为完整的 7680 × 4800 PNG 原图`);
        }
      } else if (!Array.isArray(item.preview) || item.preview.length < 2) {
        add(catScope, `${id} 应有 2 个预览`);
      }
    }
    if (catalogueMod.NEW_GOODS !== undefined) {
      const newGoods = catalogueMod.NEW_GOODS;
      if (!Array.isArray(newGoods) || newGoods.length < NEW_IDS.length) add(catScope, 'NEW_GOODS 必须列出 7 件新品');
      else for (const good of newGoods) {
        if (!isStringArray(good.aliases, 1)) add(catScope, `NEW_GOODS.${good.id || '?'} 缺少 aliases`);
      }
    }
  }

  // ---------- 工作流 ----------
  const flowScope = 'flows';
  if (flowsMod) {
    if (WORKFLOWS.length !== 12) add(flowScope, `工作流应为 12 套，实际 ${WORKFLOWS.length}`);
    checkUnique(flowScope, 'id', WORKFLOWS.map(flow => flow.id));
    for (const flow of WORKFLOWS) {
      const scope = `flows.${flow.id}`;
      for (const field of ['cat', 'title', 'desc', 'need', 'goal', 'output', 'example', 'sample', 'check']) requireText(scope, field, flow[field]);
      if (!isStringArray(flow.steps, 1)) add(scope, 'steps 不能为空');
      if (!isStringArray(flow.aliases, 1)) add(scope, 'aliases 不能为空');
    }
  }

  // ---------- 地区 ----------
  const regionScope = 'regions';
  if (regionMod) {
    requireDate(regionScope, 'REGIONS_UPDATED', regionMod.REGIONS_UPDATED);
    const regions = regionMod.REGIONS;
    if (!Array.isArray(regions) || regions.length !== 1) add(regionScope, `REGIONS 必须只包含 1 个地区（hefei），实际 ${Array.isArray(regions) ? regions.length : typeof regions}`);
    if (!Array.isArray(regions)) { add(regionScope, 'REGIONS 必须是数组'); }
    else {
      const region = regions[0] || {};
      if (region.slug !== 'hefei') add(regionScope, `REGIONS[0].slug 必须为 hefei：${JSON.stringify(region.slug)}`);
      const rscope = `regions.${region.slug || 'hefei'}`;
      for (const field of ['code', 'name', 'province', 'kind', 'timezone', 'intro']) requireText(rscope, field, region[field]);
      if (region.nameEn !== undefined) requireText(rscope, 'nameEn', region.nameEn);
      requireDate(rscope, 'verifiedAt', region.verifiedAt);
      if (!Array.isArray(region.official) || region.official.length === 0) add(rscope, 'official 必须是非空数组');
      if (!Array.isArray(region.venues) || region.venues.length === 0) add(rscope, 'venues 必须是非空数组');
      if (Array.isArray(region.official)) region.official.forEach((entry, index) => {
        const es = `${rscope}.official[${index}]`;
        if (!entry || typeof entry !== 'object') { add(es, '条目必须是对象'); return; }
        if (!isNonEmptyString(entry.label) && !isNonEmptyString(entry.name) && !isNonEmptyString(entry.title)) add(es, '缺少 label/name');
        const url = entry.url ?? entry.href;
        if (!isNonEmptyString(url)) add(es, '缺少 url');
        else if (!isHttpUrl(url)) add(es, `url 不是 http(s)：${url}`);
        if (entry.verifiedAt !== undefined) requireDate(es, 'verifiedAt', entry.verifiedAt);
      });
      if (Array.isArray(region.venues)) region.venues.forEach((entry, index) => {
        const es = `${rscope}.venues[${index}]`;
        if (!entry || typeof entry !== 'object') { add(es, '条目必须是对象'); return; }
        if (!SLUG_RE.test(String(entry.id))) add(es, 'id 不是小写 slug');
        if (!isNonEmptyString(entry.name)) add(es, '缺少 name');
        if (!isHttpUrl(entry.url)) add(es, '缺少 http(s) url');
        if (entry.verifiedAt !== undefined) requireDate(es, 'verifiedAt', entry.verifiedAt);
      });
      if (region.events !== undefined) {
        if (!Array.isArray(region.events)) add(rscope, 'events 必须是数组');
        else {
          checkUnique(rscope, 'event slug', region.events.map(event => event.slug));
          for (const event of region.events) {
            const es = `${rscope}.events.${event.slug || '?'}`;
            if (!SLUG_RE.test(String(event.slug))) add(es, 'slug 不是小写 slug');
            requireText(es, 'name', event.name);
            requireDate(es, 'date', event.date);
            requireUrl(es, 'url', event.url);
            requireDate(es, 'verifiedAt', event.verifiedAt);
          }
        }
      }
      if (!isStringArray(region.notes, 1)) add(rscope, 'notes 不能为空');
      if (region.updatedAt !== undefined) requireDate(rscope, 'updatedAt', region.updatedAt);
      if (region.verifiedAt !== undefined) requireDate(rscope, 'verifiedAt', region.verifiedAt);
      scanValue(rscope, region);
    }
    stats.regions = Array.isArray(regions) ? regions.length : 0;
  }

  // ---------- 田径资料台 ----------
  const trackScope = 'track';
  if (trackMod) {
    requireDate(trackScope, 'TRACK_DESK_UPDATED', trackMod.TRACK_DESK_UPDATED);
    const rules = trackMod.TRACK_RULES ?? [];
    const events = trackMod.TRACK_EVENTS ?? [];
    const news = trackMod.TRACK_NEWS ?? [];
    const links = trackMod.TRACK_OFFICIAL_LINKS ?? [];
    if (rules.length < MIN_COUNTS.rules) add(trackScope, `TRACK_RULES 至少 ${MIN_COUNTS.rules} 条，实际 ${rules.length}`);
    if (events.length < MIN_COUNTS.events) add(trackScope, `TRACK_EVENTS 至少 ${MIN_COUNTS.events} 条，实际 ${events.length}`);
    if (news.length < MIN_COUNTS.trackNews) add(trackScope, `TRACK_NEWS 至少 ${MIN_COUNTS.trackNews} 条，实际 ${news.length}`);
    if (links.length < MIN_COUNTS.officialLinks) add(trackScope, `TRACK_OFFICIAL_LINKS 至少 ${MIN_COUNTS.officialLinks} 条，实际 ${links.length}`);
    checkUnique(`${trackScope}.rules`, 'slug', rules.map(rule => rule.slug));
    for (const rule of rules) {
      const scope = `track.rules.${rule.slug || '?'}`;
      if (!SLUG_RE.test(String(rule.slug))) add(scope, 'slug 不是小写 slug');
      for (const field of ['title', 'category', 'summary']) requireText(scope, field, rule[field]);
      if (!isStringArray(rule.keyPoints, 1)) add(scope, 'keyPoints 不能为空');
      if (!Array.isArray(rule.basis) || rule.basis.length === 0) add(scope, 'basis 不能为空');
      else rule.basis.forEach((entry, index) => {
        if (!entry || !isNonEmptyString(entry.label)) add(scope, `basis[${index}] 缺少 label`);
        if (!entry || !isHttpUrl(entry.url)) add(scope, `basis[${index}].url 不是 http(s)`);
      });
      requireDate(scope, 'verifiedAt', rule.verifiedAt);
      scanValue(scope, rule);
    }
    checkUnique(`${trackScope}.events`, 'slug', events.map(event => event.slug));
    if (calendarNames.size === 0) add(trackScope, '无法从 js/pages/track.js 读取 CALENDAR_2027 名称');
    const eventCalendarNames = [];
    for (const event of events) {
      const scope = `track.events.${event.slug || '?'}`;
      if (!SLUG_RE.test(String(event.slug))) add(scope, 'slug 不是小写 slug');
      for (const field of ['name', 'englishName', 'calendarName', 'level', 'cycle', 'summary', 'location', 'zone']) requireText(scope, field, event[field]);
      requireDate(scope, 'startDate', event.startDate);
      requireDate(scope, 'endDate', event.endDate);
      if (isValidDate(event.startDate) && isValidDate(event.endDate) && event.startDate > event.endDate) add(scope, 'startDate 晚于 endDate');
      if (calendarNames.size && !calendarNames.has(event.calendarName)) add(scope, `calendarName 不在 CALENDAR_2027：${JSON.stringify(event.calendarName)}`);
      eventCalendarNames.push(event.calendarName);
      if (!Array.isArray(event.highlights) || event.highlights.length === 0) add(scope, 'highlights 不能为空');
      if (!Array.isArray(event.schedule) || event.schedule.length === 0) add(scope, 'schedule 不能为空');
      else event.schedule.forEach((entry, index) => {
        if (!entry || !isNonEmptyString(entry.label)) add(scope, `schedule[${index}] 缺少 label`);
        if (entry && entry.date !== undefined) requireDate(scope, `schedule[${index}].date`, entry.date);
      });
      if (!event.officialLinks || typeof event.officialLinks !== 'object') add(scope, 'officialLinks 不能为空');
      else for (const [key, value] of Object.entries(event.officialLinks)) {
        if (value === '' || value === undefined || value === null) continue;
        if (!isHttpUrl(value)) add(scope, `officialLinks.${key} 不是 http(s)：${JSON.stringify(value)}`);
      }
      if (!Array.isArray(event.sources) || event.sources.length === 0) add(scope, 'sources 不能为空');
      else event.sources.forEach((entry, index) => {
        if (!entry || !isNonEmptyString(entry.label)) add(scope, `sources[${index}] 缺少 label`);
        if (!entry || !isHttpUrl(entry.url)) add(scope, `sources[${index}].url 不是 http(s)`);
      });
      requireDate(scope, 'verifiedAt', event.verifiedAt);
      scanValue(scope, event);
    }
    checkUnique(`${trackScope}.events.calendarName`, 'calendarName', eventCalendarNames);
    checkUnique(`${trackScope}.news`, 'id', news.map(item => item.id));
    for (const item of news) {
      const scope = `track.news.${item.id || '?'}`;
      if (!SLUG_RE.test(String(item.id))) add(scope, 'id 不是小写 slug');
      for (const field of ['title', 'date', 'sourceName', 'sourceUrl', 'summary', 'tag']) {
        if (field === 'date') continue;
        if (field === 'sourceUrl') requireUrl(scope, field, item[field]);
        else requireText(scope, field, item[field]);
      }
      requireDate(scope, 'date', item.date);
      if (!isStringArray(item.points, 1)) add(scope, 'points 不能为空');
      requireDate(scope, 'verifiedAt', item.verifiedAt);
      scanValue(scope, item);
    }
    checkUnique(`${trackScope}.officialLinks`, 'name', links.map(item => item.name));
    checkUnique(`${trackScope}.officialLinks`, 'url', links.map(item => item.url));
    for (const item of links) {
      const scope = `track.links.${item.name || item.url || '?'}`;
      for (const field of ['name', 'category', 'note']) requireText(scope, field, item[field]);
      requireUrl(scope, 'url', item.url);
      requireDate(scope, 'verifiedAt', item.verifiedAt);
      scanValue(scope, item);
    }
    stats.track = { rules: rules.length, events: events.length, news: news.length, officialLinks: links.length };
  }

  // ---------- AI 动态 ----------
  const aiScope = 'ai-desk';
  if (aiMod) {
    requireDate(aiScope, 'AI_DESK_UPDATED', aiMod.AI_DESK_UPDATED);
    const news = aiMod.AI_NEWS ?? [];
    const models = aiMod.AI_MODELS ?? [];
    const bundles = aiMod.AI_BUNDLES ?? [];
    if (news.length < MIN_COUNTS.aiNews) add(aiScope, `AI_NEWS 至少 ${MIN_COUNTS.aiNews} 条，实际 ${news.length}`);
    if (models.length < MIN_COUNTS.aiModels) add(aiScope, `AI_MODELS 至少 ${MIN_COUNTS.aiModels} 条，实际 ${models.length}`);
    if (bundles.length !== MIN_COUNTS.bundles) add(aiScope, `AI_BUNDLES 应为 ${MIN_COUNTS.bundles} 条，实际 ${bundles.length}`);
    checkUnique(`${aiScope}.news`, 'id', news.map(item => item.id));
    for (const item of news) {
      const scope = `ai.news.${item.id || '?'}`;
      if (!SLUG_RE.test(String(item.id))) add(scope, 'id 不是小写 slug');
      for (const field of ['title', 'category', 'sourceName', 'summary', 'why']) requireText(scope, field, item[field]);
      requireDate(scope, 'date', item.date);
      requireDate(scope, 'verifiedAt', item.verifiedAt);
      requireUrl(scope, 'sourceUrl', item.sourceUrl);
      if (!isStringArray(item.points, 1)) add(scope, 'points 不能为空');
      if (item.relatedModels !== undefined) {
        if (!Array.isArray(item.relatedModels)) add(scope, 'relatedModels 必须是数组');
        else for (const id of item.relatedModels) if (!aiModelIds.has(id)) add(scope, `relatedModels 引用了不存在的模型：${id}`);
      }
      if (item.relatedWorkflows !== undefined && !Array.isArray(item.relatedWorkflows)) add(scope, 'relatedWorkflows 必须是数组');
      scanValue(scope, item);
    }
    checkUnique(`${aiScope}.models`, 'id', models.map(item => item.id));
    for (const model of models) {
      const scope = `ai.models.${model.id || '?'}`;
      if (!SLUG_RE.test(String(model.id))) add(scope, 'id 不是小写 slug');
      for (const field of ['name', 'maker', 'summary', 'context', 'publishedAt']) {
        if (field === 'publishedAt') requireDate(scope, field, model[field]);
        else requireText(scope, field, model[field]);
      }
      if (!isStringArray(model.modalities, 1)) add(scope, 'modalities 不能为空');
      if (!isStringArray(model.bestFor, 1)) add(scope, 'bestFor 不能为空');
      if (typeof model.openWeights !== 'boolean') add(scope, 'openWeights 必须是布尔值');
      requireUrl(scope, 'officialUrl', model.officialUrl);
      requireDate(scope, 'verifiedAt', model.verifiedAt);
      scanValue(scope, model);
    }
    checkUnique(`${aiScope}.bundles`, 'task', bundles.map(item => item.task));
    const tasks = [];
    for (const bundle of bundles) {
      const scope = `ai.bundles.${bundle.task || bundle.id || '?'}`;
      if (!isNonEmptyString(bundle.task)) add(scope, '缺少 task');
      else if (!BUNDLE_TASKS.includes(bundle.task)) add(scope, `task 不在封面清单：${bundle.task}`);
      tasks.push(bundle.task);
      if (bundle.id !== undefined && !SLUG_RE.test(String(bundle.id))) add(scope, 'id 不是小写 slug');
      for (const field of ['title', 'summary']) requireText(scope, field, bundle[field]);
      if (!Array.isArray(bundle.models) || bundle.models.length === 0) add(scope, 'models 不能为空');
      else bundle.models.forEach((entry, index) => {
        const id = typeof entry === 'string' ? entry : entry && typeof entry === 'object' ? entry.id : '';
        if (!id || !aiModelIds.has(id)) add(scope, `models[${index}] 引用了不存在的模型：${JSON.stringify(id)}`);
      });
      if (!Array.isArray(bundle.workflows) || bundle.workflows.length === 0) add(scope, 'workflows 不能为空');
      if (!isStringArray(bundle.notes, 1)) add(scope, 'notes 不能为空');
      scanValue(scope, bundle);
    }
    for (const task of BUNDLE_TASKS) if (!tasks.includes(task)) add(aiScope, `AI_BUNDLES 缺少 task：${task}`);
    for (const task of tasks) if (!BUNDLE_TASKS.includes(task)) add(aiScope, `AI_BUNDLES 出现未约定 task：${task}`);
    stats.ai = { news: news.length, models: models.length, bundles: bundles.length };
  }

  // ---------- 信任页与制作手记 ----------
  const trustScope = 'trust';
  if (trustMod) {
    const pages = trustMod.TRUST_PAGES;
    const notes = trustMod.NOTES ?? [];
    const checkBlocks = (scope, blocks) => {
      if (!Array.isArray(blocks) || blocks.length === 0) { add(scope, 'body 不能为空'); return; }
      const types = new Set(['p', 'h2', 'h3', 'ul', 'ol', 'steps', 'quote', 'links']);
      blocks.forEach((block, index) => {
        const bs = `${scope}.body[${index}]`;
        if (!block || typeof block !== 'object') { add(bs, 'block 必须是对象'); return; }
        if (!types.has(block.type)) add(bs, `未知 block 类型：${JSON.stringify(block.type)}`);
        if (['p', 'h2', 'h3', 'quote'].includes(block.type)) requireText(bs, 'text', block.text);
        else if (['ul', 'ol', 'steps'].includes(block.type)) { if (!isStringArray(block.items, 1)) add(bs, 'items 不能为空'); }
        else if (block.type === 'links') {
          if (!Array.isArray(block.items) || block.items.length === 0) add(bs, 'links.items 不能为空');
          else block.items.forEach((item, i) => {
            const is = `${bs}.items[${i}]`;
            if (!item || !isNonEmptyString(item.label)) add(is, '缺少 label');
            if (!item || !isNonEmptyString(item.href)) add(is, '缺少 href');
          });
        }
      });
    };
    if (!pages || typeof pages !== 'object') add(trustScope, 'TRUST_PAGES 必须是对象');
    else {
      for (const key of ['privacy', 'standards']) {
        const page = pages[key];
        if (!page) { add(trustScope, `TRUST_PAGES 缺少 ${key}`); continue; }
        const scope = `trust.${key}`;
        for (const field of ['title', 'summary', 'eyebrow']) requireText(scope, field, page[field]);
        requireDate(scope, 'updatedAt', page.updatedAt);
        if (!Array.isArray(page.sections) || page.sections.length === 0) add(scope, 'sections 不能为空');
        else {
          checkUnique(scope, 'section id', page.sections.map(section => section.id));
          for (const section of page.sections) {
            const ss = `${scope}.${section.id || '?'}`;
            if (!SLUG_RE.test(String(section.id))) add(ss, 'section id 不是小写 slug');
            requireText(ss, 'title', section.title);
            checkBlocks(ss, section.body);
          }
        }
        scanValue(scope, page);
      }
    }
    if (notes.length !== 2) add(trustScope, `NOTES 应为 2 篇，实际 ${notes.length}`);
    checkUnique(`${trustScope}.notes`, 'slug', notes.map(note => note.slug));
    for (const required of ['pb-to-bib', 'zero-build-release']) {
      if (!noteSlugs.has(required)) add(trustScope, `NOTES 缺少 slug：${required}`);
    }
    for (const note of notes) {
      const scope = `trust.notes.${note.slug || '?'}`;
      if (!SLUG_RE.test(String(note.slug))) add(scope, 'slug 不是小写 slug');
      for (const field of ['title', 'tag', 'summary']) requireText(scope, field, note[field]);
      requireDate(scope, 'date', note.date);
      checkBlocks(scope, note.body);
      scanValue(scope, note);
    }
    stats.trust = { pages: pages ? Object.keys(pages).length : 0, notes: notes.length };
  }

  // ---------- 分享页与站点地图 ----------
  if (catalogueMod) {
    const shareScope = 'share';
    for (const id of catalogueIds) {
      const relPath = `share/store-${id}.html`;
      if (!fileExists(relPath)) add(shareScope, `缺少分享页 ${relPath}`);
      else if (!readFileSync(join(root, relPath), 'utf8').includes(`data-entry="#/store/${id}"`)) {
        add(shareScope, `好物分享页入口不匹配 ${relPath}`);
      }
    }
    if (fileExists('share/')) {
      const shares = readdirSync(join(root, 'share')).filter(name => name.endsWith('.html'));
      const shareCount = shares.length;
      let storeShareCount = 0;
      for (const id of catalogueIds) {
        if (fileExists(`share/store-${id}.html`)) storeShareCount += 1;
      }
      const entries = await shareMod?.getShareManifest() ?? [];
      const expectedShares = entries.length;
      if (expectedShares < 118) add(shareScope, '5.0 基础分享页缺失');
      checkUnique(shareScope, 'key', entries.map(entry => entry.key));
      for (const entry of entries) {
        const path = 'share/' + entry.key + '.html';
        if (!shares.includes(entry.key + '.html') || !readFileSync(join(root, path), 'utf8').includes('data-entry="' + entry.href.replaceAll('&', '&amp;') + '"')) add(shareScope, '分享入口不匹配 ' + path);
        if (!fileExists(entry.cover.slice(1))) add(shareScope, '缺少封面 ' + entry.cover);
      }
      if (shareCount !== expectedShares) add(shareScope, `分享页总数应为 ${expectedShares}，实际 ${shareCount}`);
      if (storeShareCount !== ALL_IDS.length) add(shareScope, `商品分享页应为 50 个，实际 ${storeShareCount}`);
      if (!fileExists('share/news-su-bingtian-tokyo-983.html')) add(shareScope, '缺少旧新闻分享页');
      if (!fileExists('sitemap.xml')) add(shareScope, '缺少 sitemap.xml');
      else {
        const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
        const site = 'https://hlgdw.pages.dev/';
        const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
        checkUnique(shareScope, 'sitemap.xml URL', urls);
        const published = entries.filter(row => !row.archived);
        if (urls.length !== published.length + 2) add(shareScope, `sitemap.xml 应有 ${published.length + 2} 条，实际 ${urls.length}`);
        for (const path of ['', 'rss', ...published.map(row => 'share/' + row.key)]) {
          if (!urls.includes(site + path)) add(shareScope, `sitemap.xml 缺少 ${site + path}`);
        }
      }
      stats.share = { expected: expectedShares, total: shareCount, cataloguePages: storeShareCount };
    }
  }

  stats.errors = errors.length;
  return { ok: errors.length === 0, errors, stats };
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const report = await validateContent();
  if (!report.ok) {
    console.error(`内容校验失败：共 ${report.errors.length} 项`);
    for (const error of report.errors) console.error(' - ' + error);
    process.exitCode = 1;
  } else {
    console.log('内容校验通过：' + JSON.stringify(report.stats));
  }
}
