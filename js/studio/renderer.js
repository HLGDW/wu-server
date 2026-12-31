import { sizes, getTemplate, works, allowedSize } from './registry.js';

const display = 'Anton, Impact, "Arial Narrow", sans-serif';
const system = '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
const mono = 'Consolas, Menlo, monospace';
const ice = '#f5f5f7';
const muted = '#c5c5cd';
export function capabilities() {
  return { width: innerWidth, fine: matchMedia('(pointer: fine)').matches, memory: navigator.deviceMemory };
}

export function loadArt(src) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}
export async function localImage(blob) {
  if (!blob || !['image/jpeg','image/webp','image/png'].includes(blob.type) || blob.size > 20 * 1024 * 1024) {
    throw new Error('请选择 20 MB 内的 JPG、PNG 或 WebP');
  }
  if (typeof createImageBitmap === 'function') {
    let image = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    const scale = Math.min(1, (capabilities().fine ? 3840 : 2160) / Math.max(image.width, image.height));
    if (scale < 1) {
      try {
        const small = await createImageBitmap(image, {
          resizeWidth: Math.max(1,Math.round(image.width * scale)),
          resizeHeight: Math.max(1,Math.round(image.height * scale)),
          resizeQuality: 'high'
        });
        image.close();
        image = small;
      } catch { /* 个别环境没有缩放选项，保留已解码的图像。 */ }
    }
    return image;
  }
  const src = URL.createObjectURL(blob);
  try { return await loadArt(src); }
  finally { URL.revokeObjectURL(src); }
}

function textRows(ctx, str, width, lines) {
  const rows = [];
  const units = str.trim().match(/(?:[a-z\d]+(?:[./+-][a-z\d]+)*|.)[，。？、！）」』％：]*/giu) || [];
  let line = '';
  for (const token of units) {
    if (ctx.measureText(line + token).width > width && line) {
      rows.push(line.trimEnd());
      line = '';
      if (rows.length >= lines) return null;
    }
    line = (line + token).trimStart();
    if (ctx.measureText(line).width > width) return null;
  }
  if (line) rows.push(line);
  return rows;
}

// 相同的设计坐标用于预览和导出。文本按真实字宽缩放，保留成绩与来源的完整字串。
function print(ctx, value, x, y, w, h, options = {}) {
  if (!value) return;
  const { weight = 650, face = system, color = ice, align = 'left', lines = 1 } = options;
  const font = px => weight + ' ' + px + 'px ' + face;
  let lo = 5, hi = Math.floor(Math.min(h * .87, options.maxSize ?? h));
  let rows = [value], px = lo;
  while (lo <= hi) {
    const size = Math.floor((lo + hi)/2);
    ctx.font = font(size);
    const attempt = textRows(ctx, value, w, lines);
    if (attempt && attempt.length * size * 1.16 <= h + 1) {
      rows = attempt;
      px = size;
      lo = size + 1;
    } else hi = size - 1;
  }
  ctx.font = font(px);
  // 换行后重新平衡两行，避免末行只剩一两个汉字。
  if (rows.length === 2 && rows[1].length < rows[0].length / 2) {
    for (let proportion = .56; proportion < .97; proportion += .05) {
      const balanced = textRows(ctx, value, w * proportion, 2);
      if (balanced) { rows = balanced; break; }
    }
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  const start = align === 'right' ? x+w : align === 'center' ? x+w/2 : x;
  const cy = y + h/2 - (rows.length-1) * px * .58;
  rows.forEach((row, i) => {
    const measure = ctx.measureText(row);
    const offset = ((measure.actualBoundingBoxAscent || px * .77) - measure.actualBoundingBoxDescent) / 2;
    ctx.fillText(row, start, cy + offset + i * px * 1.16, w);
  });
}

// 城市中图与缩略图从原片裁出。以下是非居中照片在可裁切高度内的起点比例。
const cityOffsetY = { berlin:.39, eugene:.34, fuyang:.43, tokyo:.52 };
function placeImage(ctx, photo, w, h, crop, frame, city) {
  const iw = photo.naturalWidth || photo.width, ih = photo.naturalHeight || photo.height;
  const ratio = frame ? frame.naturalWidth / frame.naturalHeight : iw / ih;
  const fw = Math.min(iw,ih * ratio), fh = Math.min(ih,iw / ratio);
  const zoom = Math.max(w / fw, h / fh) * crop.zoom / 100;
  const sw = w / zoom, sh = h / zoom;
  const x = (iw - fw) / 2 + (fw - sw) * crop.x / 100;
  const y = (ih - fh) * (cityOffsetY[city] ?? .5) + (fh - sh) * crop.y / 100;
  ctx.drawImage(photo, x, y, sw, sh, 0, 0, w, h);
}
export function sourceLabel(state) {
  if (state.template === 'duel') return state.source === 'race' ? '跨场次模拟' : '模拟排版';
  if (state.template === 'city') return works[state.work] + ' · 非官方';
  if (state.source === 'sample' && state.template !== 'brand') return '示例';
  return '个人创作';
}

export function render(canvas, state, { logo, photo, credit, frame }, preview = 1080) {
  const [w,h] = sizes[state.size];
  if (!preview && !allowedSize(state.size, capabilities())) throw new Error('当前设备请选较小画幅');
  const limit = typeof preview === 'number' ? Math.min(1080, preview) : 1080;
  const ratio = preview ? Math.min(1, limit / Math.max(w,h)) : 1;
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('请关闭其他制图标签或改用较小尺寸');
  const W = 1080, H = h / w * W, wide = H < 900, square = H === W;
  ctx.scale(canvas.width/W, canvas.height/H);
  const pad = wide ? 45 : 61, inner = W-pad*2;
  const { theme, template } = state;
  // 城市摄影始终有独立完整的版式。清空文本时保留摄影题名与本站署名。
  const fields = credit ? {
    ...state.fields,
    value: state.fields.value.trim() || state.city.toUpperCase(),
    detail: state.fields.detail.trim() || credit.title || 'HLGDW CITY'
  } : state.fields;
  const isBrand = template === 'brand' && theme === 'obsidian';
  const titleFirst = theme === 'editorial';
  const centered = theme === 'obsidian' || state.work === 'bib';
  const align = centered ? 'center' : 'left';
  const engineering = theme === 'engineering';
  const accent = engineering ? '#65d5c9' : theme === 'finish' ? '#f2c230' : ice;
  const info = getTemplate(template);
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = engineering ? '#0b1113' : theme === 'finish' ? '#111114' : '#060607';
  ctx.fillRect(0,0,W,H);
  if (photo) {
    placeImage(ctx,photo,W,H,state.crop,frame,state.city);
    const shade = ctx.createLinearGradient(0,0,0,H);
    shade.addColorStop(0, 'rgba(0,0,0,.72)');
    shade.addColorStop(.20, 'rgba(0,0,0,.14)');
    shade.addColorStop(.38, theme === 'city' ? 'rgba(0,0,0,.24)' : 'rgba(0,0,0,.59)');
    shade.addColorStop(.54, 'rgba(0,0,0,.58)');
    shade.addColorStop(.75, 'rgba(0,0,0,.71)');
    shade.addColorStop(1, 'rgba(0,0,0,.94)');
    ctx.fillStyle = shade;
    ctx.fillRect(0,0,W,H);
  }
  const logoW = isBrand ? (wide ? 255 : 468) : wide ? 138 : 190;
  const logoH = logoW*534/1521;
  const top = wide ? 34 : square ? 51 : 62;
  if (logo) ctx.drawImage(logo, isBrand ? (W-logoW)/2 : pad,
    isBrand ? H*.35-logoH/2 : top, logoW, logoH);
  const label = (x) => ({ face: display, weight: 400, ...x });
  if (!isBrand) {
    print(ctx, info.masthead, W*.4,top, W*.6-pad,logoH,label({align:'right'}));
  }
  const footer = credit ? H*.845 : H*.873;
  const end = footer - H*.028;
  const begin = isBrand ? .46 : theme === 'city' ? .455 : theme === 'finish' ? .28 :
    engineering ? .285 : titleFirst ? .31 : .335;
  const start = H * (wide && !isBrand ? .235 : begin);
  const available = end-start;
  const titleH = available * (titleFirst ? .48 : .225);
  const valueH = available * (titleFirst ? .245 : .485);
  const detailH = available * .18;
  const noteH = available * .11;
  const valueY = titleFirst || engineering ? start+titleH : start;
  const titleY = titleFirst || engineering ? start : start+valueH;
  const lower = start+valueH+titleH;
  const title = fields.title.trim() || info.name;
  if (wide && !centered) {
    // 横版利用左右阅读顺序，让主数字与说明各自有足够高度。
    const split = pad + inner * .59;
    const side = W - split - pad;
    const head = titleFirst ? title : fields.value;
    const caption = titleFirst ? fields.value : title;
    const latin = /^[\x20-\x7E]+$/.test(head);
    print(ctx,head,pad,start,inner*.545,available,{
      weight:latin && !engineering ? 400 : 800,
      face:latin ? (engineering ? mono : display) : system,
      color:accent,lines:titleFirst ? 3 : 1
    });
    print(ctx,caption,split,start,side,available*.4,{weight:800,lines:3,maxSize:65});
    print(ctx,fields.detail,split,start+available*.42,side,available*.32,{lines:3,maxSize:32});
    print(ctx,fields.note,split,start+available*.76,side,available*.22,{lines:3,color:muted,maxSize:23});
  } else {
    if (engineering || state.work === 'bib') {
      ctx.fillStyle = engineering ? '#65d5c9' : ice;
      ctx.fillRect(pad, valueY - 3, inner, 2);
      ctx.fillRect(pad, valueY + valueH + 3, inner, 2);
    }
    print(ctx, title, pad,titleY,inner,titleH,{align, weight:800, lines: titleFirst ? 3 : 2,maxSize:titleFirst ? 170 : 94});
    const isLatin = /^[\x20-\x7E]+$/.test(fields.value);
    print(ctx, fields.value, pad, valueY, inner,valueH, {
      color: accent, align, weight: isLatin ? (engineering ? 700 : 400) : 800,
      face: isLatin ? (engineering ? mono : display) : system
    });
    print(ctx, fields.detail, pad, lower+detailH*.05, inner,detailH*.9, {align,lines:2,weight:550,maxSize:55});
    print(ctx, fields.note, pad, lower+detailH, inner,noteH, {align,color:muted,lines:2,weight:500,maxSize:36});
  }
  ctx.fillStyle = 'rgba(255,255,255,.36)';
  ctx.fillRect(pad,footer,inner,1.25);
  const subY = footer + H*.012;
  const subH = Math.min(wide ? 24 : 36, H*.046);
  print(ctx, sourceLabel(state),pad,subY,inner*.38,subH,{color:muted});
  const url = 'hlgdw.pages.dev/' + (credit ? '#/region/' + state.city : '');
  print(ctx, url,pad+inner*.4,subY,inner*.6,subH,{align:'right',face:mono,color:muted});
  if (credit) {
    const line = '摄影 ' + credit.author + ' · ' + credit.license + ' · 已裁切排版 · 原图与许可见城市页';
    print(ctx,line,pad,subY+subH*1.22,inner,subH*1.12,{weight:500,color:muted,lines:2});
  }
  canvas.setAttribute('aria-label',[info.name,...Object.values(fields),sourceLabel(state),url].filter(Boolean).join('，'));
}

export async function encode(state, art, type) {
  if (!['png','jpeg','webp'].includes(type)) throw new TypeError('请选择图片格式');
  const output = document.createElement('canvas');
  try {
    render(output,state,art,false);
    const blob = await new Promise(resolve => output.toBlob(resolve,'image/' + type,.92));
    if (!blob?.size) throw new Error('导出失败，请换用较小尺寸或 PNG');
    return blob;
  } finally { output.width = output.height = 0; }
}
