// Public index only. Loading search must not initialize a canvas or browser storage.
import { templates, series, formats } from './press/catalog.js';
import { shortcuts } from './lab/index.js';
import { matchesSearch } from './search.js';

export const groups = Object.freeze({
  all:'全部', download:'文件下载', press:'排版模板', tool:'工程计算', online:'在线套组', interest:'概念周边'
});
export const root = '#/studio/collection';
const path = id => root + '/' + id;
export const newItems = [
  ...templates.map(t => ({
    id:'press-' + t.id, title:t.name, summary:t.description, href:path('press-' + t.id),
    source:t.id, mode:'press', kind:'模板', action:'开始排版',
    target:'#/studio/templates/' + t.id, tag:series[t.series][0], series:t.series,
    aliases:[series[t.series][1], t.sample.title, ...t.sizes.map(k => formats[k][2])]
  })),
  ...shortcuts.map(([id,title,summary,tags]) => ({
    id:'tool-' + id, title, summary, href:path('tool-' + id), source:id,
    mode:'tool', kind:'工具', action:'立即计算', target:'#/lab/tools/' + id, tag:'LAB',
    aliases:tags.split(' ')
  }))
];

function classic(item) {
  const mode = item.mode;
  return {
    id:item.id, title:item.name, summary:item.desc, href:path(item.id), source:item.id, mode,
    kind:'好物', action:mode === 'download' ? '下载 ' + item.format : mode === 'online' ? '打开使用' : '查看概念',
    target:item.download || item.route || item.href, tag:item.format,
    aliases:[item.series,item.scenario,item.spec,...item.aliases || []], item,
    image:item.art || item.id === 'mark-8k' ? item.image : '/assets/store/' + item.id + '.webp'
  };
}

// One entry per resource. Reuse the same file path, city photo and format as the classic store.
const featured = ['mark-8k','press-h-issue','city-hefei','tool-adc','training-pro','press-g-bib',
  'split-board','press-l-chrono','city-fuyang','tool-uart','press-d-announce','scores'];
export async function collection() {
  const { getCatalogue } = await import('./catalogue.js');
  const items = [...(await getCatalogue()).map(classic),...newItems];
  const byId = new Map(items.map(r => [r.id,r]));
  const selected = featured.map(id => byId.get(id)).filter(Boolean);
  return [...selected, ...items.filter(r=>!featured.includes(r.id))];
}
export function filterItems(items,{mode='all', query='', format=''}) {
  return items.filter(r => (mode === 'all' || mode === r.mode) && (!format || r.item?.format === format) &&
    matchesSearch(query,[r.title,r.summary,r.id,groups[r.mode],r.tag,...r.aliases]));
}

// Click metadata only, never claim the browser finished downloading a file.
export function recordDownload(item, storage, at = Date.now()) {
  try {
    if (!item?.download || item.href !== '#/store/' + item.id || !/^[a-z0-9-]+$/.test(item.id)) return false;
    const key = 'hlgdw25:downloads';
    const store = storage ?? localStorage;
    const current = JSON.parse(store.getItem(key) ?? '{"v":1,"items":[]}');
    const ok = r => !!r && Object.keys(r).length === 6 && typeof r.id === 'string' &&
      /^[\p{L}\p{N}][\p{L}\p{N}._:-]{0,119}$/u.test(r.id) && typeof r.itemId === 'string' &&
      /^[a-z0-9-]{1,120}$/.test(r.itemId) && r.href === '#/store/' + r.itemId && r.kind === 'download'
      && typeof r.title === 'string' && !!r.title.trim() && r.title.length <= 160 && !/[\x00-\x1f\x7f]/.test(r.title)
      && Number.isSafeInteger(r.at) && r.at >= 0 && r.at <= 253402214399999;
    if (current?.v !== 1 || Object.keys(current).length !== 2 || !Array.isArray(current.items)
      || current.items.length > 200 || !current.items.every(ok) || new Set(current.items.map(r=>r.id)).size !== current.items.length) return false;
    const row = { id:'dl-' + at.toString(36) + '-' + item.id, itemId:item.id, href:item.href,
      title:item.name, kind:'download', at };
    if (!ok(row)) return false;
    const items = [row,...current.items.filter(r=>r.id !== row.id)].slice(0,200);
    store.setItem(key,JSON.stringify({v:1,items}));
    return true;
  } catch { return false; }
}
