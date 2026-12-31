import { cityPhotos } from '../data/city-photos.js';
import { formats } from './catalog.js';
import { canExport,validDesign,large } from './model.js';
import { draw } from './layout.js';

export const types = { png:'image/png', jpg:'image/jpeg', webp:'image/webp' };
export const abortError = () => new DOMException('已取消','AbortError');
export function loadImage(src,signal) {
  return new Promise((resolve,reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    const img = new Image();
    const clear = () => {
      signal?.removeEventListener('abort',stop);
      img.onload = img.onerror = null;
    };
    const stop = () => { clear(); img.src = ''; reject(abortError()); };
    signal?.addEventListener('abort',stop,{once:true});
    img.onload = () => { clear(); resolve(img); };
    img.onerror = () => { clear(); reject(new Error('无法载入素材，请检查网络后重试')); };
    img.decoding = 'async';
    img.src = src;
  });
}
export async function loadMark(signal,high = false) {
  const [logo] = await Promise.all([
    loadImage('/assets/hlgdw-logo.'+(high?'png':'svg'),signal),
    document.fonts?.load('400 72px Anton').catch(() => [])
  ]);
  return logo;
}
export async function loadCity(city,signal,variant='hero') {
  if (!city) return null;
  if (!Object.hasOwn(cityPhotos,city) || !['src','thumb','hero'].includes(variant)) throw new Error('此城市暂无可用底图');
  return loadImage('/'+cityPhotos[city][variant],signal);
}
export async function importPhoto(file,signal) {
  if (!file || file.size > 20*1024*1024 || !['image/png','image/jpeg','image/webp'].includes(file.type)) {
    throw new Error('请选择 20 MB 内的 JPG、PNG 或 WebP');
  }
  // 不接受以图片后缀伪装的矢量文件。原件、文件名与 EXIF 都不进入工程。
  const h = new Uint8Array(await file.slice(0,12).arrayBuffer());
  const tag = String.fromCharCode(...h);
  if (!(tag.startsWith('\u0089PNG\r\n\u001a\n') || (h[0]===255 && h[1]===216 && h[2]===255)
    || tag.startsWith('RIFF') && tag.endsWith('WEBP'))) throw new Error('无法识别照片格式');
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url,signal);
    if (!img.naturalWidth || img.naturalWidth*img.naturalHeight > 40000000) throw new Error('请选用 4000 万像素以内的照片');
    return img;
  } finally { URL.revokeObjectURL(url); }
}
export async function seal(blob,mime,w,h) {
  if (!blob?.size || blob.type !== mime) throw new Error('当前浏览器不支持此格式，请尝试 PNG');
  if (typeof createImageBitmap === 'function') {
    const check = await createImageBitmap(blob);
    const ok = check.width===w && check.height===h;
    check.close();
    if (!ok) throw new Error('导出像素校验失败，请改用较小画幅');
  }
  return blob;
}
async function inWorker(d,assets,mime,signal) {
  const logo = await createImageBitmap(assets.logo);
  let photo,worker,timer;
  try {
    if (assets.photo) photo = await createImageBitmap(assets.photo);
    if (signal?.aborted) throw abortError();
    worker = new Worker(new URL('./output-worker.js',import.meta.url),{type:'module'});
    return await new Promise((resolve,reject) => {
      const stop = () => reject(abortError());
      signal?.addEventListener('abort',stop,{once:true});
      const finish = fn => value => {
        signal?.removeEventListener('abort',stop);
        fn(value);
      };
      const fail = finish(reject), done = finish(resolve);
      timer = setTimeout(() => fail(new Error('导出超时，请选择较小画幅重试')),45000);
      worker.onerror = e => { e.preventDefault(); fail(new Error('此设备无法使用离屏导出，请选择基础画幅')); };
      worker.onmessage = ({data}) => data.error ? fail(new Error(data.error)) : done(data.blob);
      try { worker.postMessage({d,logo,photo,mime},photo ? [logo,photo] : [logo]); }
      catch (error) { fail(error); }
    });
  } finally {
    clearTimeout(timer);
    worker?.terminate();
    logo.close(); photo?.close();
  }
}
// 调用方只传本机照片。城市图和商标在导出前重新从白名单加载原始尺寸。
export async function produce(design,{ format='png',local=null,signal,confirmed=false }={}) {
  const d = structuredClone(design);
  if (!validDesign(d) || !Object.hasOwn(types,format)) throw new Error('请先检查图层设置');
  if (d.requiresPhoto && !local) throw new Error('请重新选择本机照片，或切换为纯色背景');
  if (!canExport(d.size)) throw new Error('该尺寸需可用的桌面导出环境，请换用基础尺寸');
  if (large.includes(d.size) && !confirmed) throw new Error('请确认大画幅导出');
  const [w,h] = formats[d.size], mime = types[format];
  const [logo,photo] = await Promise.all([loadMark(signal,true), d.requiresPhoto ? local : loadCity(d.city,signal,'src')]);
  if (signal?.aborted) throw abortError();
  if (format==='jpg') d.transparent=false;
  if (large.includes(d.size)) return inWorker(d,{photo,logo},mime,signal);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  try {
    draw(canvas,d,{photo,logo});
    const blob = await new Promise(resolve => canvas.toBlob(resolve,mime,.94));
    if (signal?.aborted) throw abortError();
    return await seal(blob,mime,w,h);
  } finally { canvas.width = canvas.height = 0; }
}

// 批量下载使用 STORE，避免对已经压缩的 PNG 重复压缩。仅内部 ASCII 文件名。
const crcTable = Uint32Array.from({length:256},(_,i) => {
  for (let j=0;j<8;j++) i = (i & 1) ? 0xedb88320 ^ (i>>>1) : i>>>1;
  return i;
});
export async function pack(files,signal) {
  if (!files.length || files.length > 50) throw new TypeError('请检查批量文件数量');
  const parts = [], directory = [];
  const header = len => {
    const v = new DataView(new ArrayBuffer(len)); let i=0;
    return { bytes:v.buffer,u16:n=>{ v.setUint16(i,n,true); i+=2; },u32:n=>{ v.setUint32(i,n,true); i+=4; } };
  };
  let offset = 0, length = 0;
  for (const file of files) {
    if (signal?.aborted) throw abortError();
    if (!/^[a-z0-9-]+\.png$/.test(file.name)) throw new TypeError('文件名错误');
    const bytes = new Uint8Array(await file.blob.arrayBuffer());
    let crc = -1;
    for (const b of bytes) crc = crcTable[(crc ^ b)&255] ^ (crc>>>8);
    const name = new TextEncoder().encode(file.name);
    const common = h => {
      h.u16(20); h.u16(0); h.u16(0); h.u16(0); h.u16(33); h.u32(~crc);
      h.u32(bytes.length); h.u32(bytes.length); h.u16(name.length); h.u16(0);
    };
    const l = header(30),c = header(46);
    l.u32(0x04034b50); common(l);
    c.u32(0x02014b50); c.u16(20); common(c);
    c.u16(0); c.u16(0); c.u16(0); c.u32(0); c.u32(offset);
    parts.push(l.bytes,name,file.blob); directory.push(c.bytes,name);
    offset += 30+name.length+bytes.length; length += 46+name.length;
  }
  const e = header(22);
  e.u32(0x06054b50); e.u16(0); e.u16(0); e.u16(files.length); e.u16(files.length);
  e.u32(length); e.u32(offset); e.u16(0);
  return new Blob([...parts,...directory,e.bytes],{type:'application/zip'});
}
