import { byId, formats, aliases } from './catalog.js';
import { cityPhotos } from '../data/city-photos.js';

export const worksKey = 'hlgdw25:pressDrafts';
export const limits = { title: 60, value: 32, detail: 140, note: 90, rows: 512 };
export const keys = Object.keys(limits);
export const swatches = ['ink','paper','slate','accent'];
export const inks = ['auto','white','black','accent','muted'];
export const faces = ['auto','display','sans','serif','mono'];
export const large = ['uhd','wall-8k','print-a3'];
export const clamp = (n,a,b) => Math.min(b, Math.max(a,n));
export const freshId = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('-');
export function clean(k,v) {
  const s = String(v ?? '').replace(/[\u0000-\u0009\u000B-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '');
  const value = k === 'rows' ? s.split(/[;\n]/).slice(0,8).join(';') : s;
  return Array.from(value).slice(0,limits[k]).join('');
}
export const newLayer = () => ({ x:0, y:0, scale:100, tracking:0, leading:112, align:'auto', font:'auto', ink:'auto', visible:true, locked:false });
const validTrace = points => Array.isArray(points) && points.length >= 2 && points.length <= 80
  && points.every(n => Number.isFinite(n) && Math.abs(n) <= 1e100);
function readTrace(params) {
  const s=params.get('trace');
  if (!s || s.length > 1500 || !/^[\d+.,eE-]+$/.test(s)) return {};
  const trace=s.split(',').map(v=>v?Number(v):NaN);
  return validTrace(trace) ? {trace} : {};
}
export function createDesign(id, params = new URLSearchParams()) {
  const t = byId(id);
  if (!t) throw new TypeError('未找到版式');
  const supplied = keys.some(k => params.get(k)?.trim()) || (params.has('city') && params.get('city')!==t.city);
  const fields = Object.fromEntries(keys.map(k => [k,clean(k,supplied ? params.get(k) : t.sample[k])]));
  const city = params.has('city') ? params.get('city') : (supplied && t.series === 'W' ? '' : t.city);
  const photo = city && Object.hasOwn(cityPhotos,city) ? city : '';
  if (params.has('city') && !fields.title && photo) {
    fields.title=cityPhotos[photo].title;
    fields.value=photo.toUpperCase();
  }
  return {
    template:id, size:t.sizes[0], fields, city:photo,
    ...(id === 'l-scope' ? readTrace(params) : {}),
    layers:Object.fromEntries(keys.map(k => [k,newLayer()])), order:[...keys],
    crop:{ x:id==='h-review'?78:id==='athlete'?8:50,y:50,zoom:100 }, requiresPhoto:false, guides:true,
    transparent:id === 'd-sticker' && !photo, palette:['h-letter','h-zine','h-review','g-bib','l-data-sheet'].includes(id) ? 'paper' : 'ink',
    grid:['l-chrono','l-circuit','l-logic'].includes(id)
  };
}
const exact = (obj,names) => Boolean(obj && typeof obj === 'object' && !Array.isArray(obj)
  && Object.getPrototypeOf(obj) === Object.prototype && Object.keys(obj).length === names.length && names.every(k => Object.hasOwn(obj,k)));
const num = (n,a,b) => Number.isInteger(n) && n >= a && n <= b;
const date = s => typeof s === 'string' && s.length === 24 && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;
const bool = v => typeof v === 'boolean';
const props = ['template','size','fields','city','layers','order','crop','requiresPhoto','guides','transparent','palette','grid'];
export function validDesign(v, local = false) {
  const schema = [...props];
  if (local) schema.push('id','updatedAt');
  if (v && Object.hasOwn(v,'trace')) {
    if (v.template!=='l-scope' || !validTrace(v.trace)) return false;
    schema.push('trace');
  }
  if (!exact(v, schema) || !byId(v.template)?.sizes.includes(v.size)) return false;
  if (local && !(typeof v.id === 'string' && /^[a-z0-9-]{6,48}$/.test(v.id) && date(v.updatedAt))) return false;
  return typeof v.city === 'string' && (!v.city || Object.hasOwn(cityPhotos,v.city))
    && [v.requiresPhoto,v.guides,v.transparent,v.grid].every(bool) && !(v.requiresPhoto && v.city)
    && (!v.transparent || (v.template === 'd-sticker' && !v.requiresPhoto && !v.city))
    && swatches.includes(v.palette) && exact(v.crop,['x','y','zoom'])
    && num(v.crop.x,0,100) && num(v.crop.y,0,100) && num(v.crop.zoom,100,300)
    && exact(v.fields,keys) && exact(v.layers,keys) && Array.isArray(v.order)
    && v.order.length === keys.length && keys.every(k => {
      const l = v.layers[k], f = v.fields[k];
      return v.order.includes(k) && typeof f === 'string' && f === clean(k,f)
        && exact(l,Object.keys(newLayer())) && num(l.x,-90,90) && num(l.y,-85,85)
        && num(l.scale,40,200) && num(l.tracking,-4,16) && num(l.leading,100,180)
        && ['auto','left','center','right'].includes(l.align) && faces.includes(l.font)
        && inks.includes(l.ink) && bool(l.visible) && bool(l.locked);
    });
}
export const emptyWorks = () => [];
export function validWorks(v) {
  try {
    return Array.isArray(v) && v.length <= 24 && v.every(r => validDesign(r,true)) && new Set(v.map(r => r.id)).size === v.length;
  } catch { return false; }
}
export function readWorks() {
  const data = JSON.parse(localStorage.getItem(worksKey) ?? '[]');
  if (!validWorks(data)) throw new TypeError('本机作品数据异常，已保留原数据');
  return data;
}
export function replaceWorks(v) {
  if (!validWorks(v)) throw new TypeError('请检查本机作品格式');
  if (v.length) localStorage.setItem(worksKey,JSON.stringify(v));
  else localStorage.removeItem(worksKey);
}
export function saveWork(design, id) {
  const list = readWorks().filter(r => r.id !== id);
  if (list.length >= 24) throw new Error('本机已存 24 份，请导出工程或清理草稿');
  const row = { ...design,id,updatedAt:new Date().toISOString() };
  replaceWorks([row,...list]);
  return row;
}
export function makeFile(design) {
  if (!validDesign(design)) throw new TypeError('请检查排版或图片引用');
  return JSON.stringify({ schema:'hlgdw.hgf/2', v:2, app:'HLGDW STUDIO', exportedAt:new Date().toISOString(), design });
}
export async function parseFile(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).byteLength > 2*1024*1024) throw new TypeError('工程上限为 2 MB');
  const v = JSON.parse(text.replace(/^\uFEFF/,''), (k,x) => {
    if (['constructor','__proto__','prototype'].includes(k)) throw new TypeError('不安全的字段');
    return x;
  });
  if (v?.v === 1 || (v?.items && !v.v)) {
    const { readDesign } = await import('../studio/drafts.js');
    const old = readDesign(v);
    const d = createDesign(Object.hasOwn(aliases,old.template) ? aliases[old.template] : old.template);
    for (const k of keys) d.fields[k] = clean(k,old.fields[k]);
    d.city = old.city && Object.hasOwn(cityPhotos, old.city) ? old.city : '';
    d.requiresPhoto = Boolean(v.requiresPhoto || v.photo);
    if (d.requiresPhoto) d.city = '';
    d.crop = old.crop;
    if (byId(d.template).sizes.includes(old.size)) d.size = old.size;
    return { design:d, legacy:true };
  }
  if (!exact(v,['v','schema','app','exportedAt','design']) || v.v !== 2 || v.schema !== 'hlgdw.hgf/2'
      || v.app !== 'HLGDW STUDIO' || !date(v.exportedAt) || !validDesign(v.design)) throw new TypeError('工程版本、图层或排版参数不符合规范');
  return { design:v.design, legacy:false };
}
export function capabilities() {
  const fine = matchMedia('(pointer:fine)').matches;
  return { desktop:fine && innerWidth >= 1024 && !navigator.userAgentData?.mobile && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    width:innerWidth, memory:navigator.deviceMemory || 0,
    worker: typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function'
      && typeof OffscreenCanvas.prototype.convertToBlob === 'function' };
}
export function canExport(size,caps = capabilities()) {
  if (!Object.hasOwn(formats,size)) return false;
  if (size === 'fhd') return caps.desktop;
  if (!large.includes(size)) return true;
  return Boolean(caps.desktop && caps.width >= 1280 && caps.worker && caps.memory >= 8);
}
export function availableSizes(template,caps = capabilities()) {
  return byId(template).sizes.filter(s => canExport(s,caps));
}
export function batchRows(input, max = 50) {
  if (typeof input !== 'string' || input.length > 60000) throw new TypeError('请减少粘贴的文字');
  const lines = input.trim().split(/\r?\n/).filter(s => s.trim());
  if (lines.length > max) throw new TypeError('一次最多处理 ' + max + ' 行');
  return lines.map((line,i) => {
    const sep = line.includes('\t') ? '\t' : line.includes(',') ? ',' : ';';
    let quote = false;
    const cols = [''];
    for (let j=0; j<line.length; j++) {
      if (line[j] === '"') {
        if (quote && line[j+1] === '"') { cols[cols.length-1] += '"'; j++; }
        else quote = !quote;
      } else if (line[j] === sep && !quote) cols.push('');
      else cols[cols.length-1] += line[j];
    }
    const data = { index:i+1, fields:{} };
    if (quote || !cols[0].trim() || cols.length > 4 || cols.some((c,n) => c !== clean(keys[n],c))) data.error = '请检查标题、引号、列数或字数';
    else cols.forEach((c,n) => { data.fields[keys[n]] = c.trim(); });
    return data;
  });
}
