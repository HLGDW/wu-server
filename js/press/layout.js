import { byId,series,formats } from './catalog.js';
import { clamp } from './model.js';
import { cityPhotos } from '../data/city-photos.js';

// 每个矩形为 [左、上、宽、高、对齐、油墨、字体]，前四项用画幅百分比。
// 0–12 和 89–100 留作不可遮挡的刊头和素材出处，内容在中间自由编排。
const C = 'center', R = 'right', A = 'accent', M = 'muted', S = 'serif', F = 'mono';
export const plans = {
  'h-issue': {value:[5,13,89,36,'',A],title:[6,51,88,13],detail:[6,71,35,12],rows:[47,69,47,18],note:[6,84,35,3],rules:[[6,66,88]]},
  article: {title:[6,17,36,23,'','',S],value:[6,63,36,15,'',A],detail:[50,19,44,44,'','',S],note:[50,70,44,5],rows:[50,79,44,9],rules:[[46,13,0,74]]},
  'h-feature': {value:[6,25,89,41],title:[6,69,62,12,'',A],detail:[6,83,70,4],note:[6,15,44,4],rows:[73,69,21,12],scale:[6,21,88,100]},
  'h-quote': {title:[10,26,80,35,C,'',S],value:[37,13,26,9,C,A],detail:[12,66,76,7,C,M],note:[12,80,76,5,C],rules:[[10,24,80],[10,76,80]]},
  'h-review': {photo:[5,14,43,72],title:[53,16,41,19,'','',S],detail:[53,39,41,14],value:[53,62,41,11,'',A],note:[53,55,41,4],rows:[53,76,41,10]},
  'h-letter': {value:[10,18,71,12],title:[10,36,80,10,'','',S],detail:[10,49,80,15,'','',S],note:[46,74,44,6,R],rows:[10,82,20,5],rules:[[6,15,0,71],[10,70,80]]},
  'h-zine': {photo:[53,14,41,59],title:[6,20,39,24],value:[53,78,41,9],detail:[6,47,39,14,'','',S],note:[6,82,38,5],rows:[6,65,39,11],rules:[[49,13,0,75]]},
  'h-yearbook': {value:[6,32,88,32,C],title:[6,20,88,9,C],detail:[6,66,88,7,C,A],note:[6,13,88,4,C,M],rows:[6,78,88,9],mode:'columns',scale:[6,76,88,12]},
  'ai-model': {value:[8,16,84,20],title:[8,39,84,10],detail:[8,55,84,6],note:[8,82,84,4],rows:[8,63,84,15],band:[0,13,100,24],rules:[[8,52,84]]},
  'l-compare': {title:[6,14,56,10],value:[67,14,27,10,R,A],detail:[6,28,88,6],note:[6,83,88,4],rows:[6,38,88,39],mode:'columns',rules:[[6,36,88],[6,79,88]]},
  'l-ranking': {title:[6,15,31,17],value:[6,38,31,26,'',A],detail:[6,69,31,9],rows:[42,14,52,66],note:[42,84,52,4],mode:'index',rules:[[39,13,0,75]]},
  'l-chrono': {title:[6,14,68,10],value:[6,29,88,24,'',A],detail:[6,60,88,5],rows:[6,70,88,10],note:[6,84,88,4],scale:[6,55,88,60],mode:'columns'},
  'l-scope': {title:[6,15,58,10],value:[6,33,88,21,C,A],detail:[6,58,88,6,C],rows:[6,70,88,17],note:[67,15,27,9,R],scope:[5,28,90,39]},
  'l-logic': {title:[6,14,45,9],value:[6,27,45,19,'',A],detail:[6,51,41,11,'','',F],rows:[55,14,39,65],note:[6,82,88,5],mode:'cells'},
  'l-circuit': {title:[6,15,88,9],detail:[6,29,88,17,'','',F],value:[6,51,42,22,'',A],rows:[53,51,41,22],note:[6,81,88,5],rules:[[6,26,88],[6,48,88],[6,77,88]]},
  'l-data-sheet': {title:[6,14,58,8],value:[65,14,29,8,R,A],detail:[6,26,88,5],rows:[6,34,88,45],note:[6,82,88,4],mode:'cells'},
  pb: {title:[6,20,88,10,C],value:[5,35,90,29,C],detail:[6,69,88,5,C,A],note:[6,14,88,4,C,M],rows:[6,77,88,10],band:[0,32,100,35],mode:'columns'},
  result: {title:[6,16,88,10],value:[6,31,38,40,'',A],detail:[6,76,88,7],rows:[50,31,44,40],note:[6,84,88,4],rules:[[6,28,88],[6,73,88]]},
  meet: {title:[6,14,88,15],value:[6,31,88,19,'',A],detail:[6,54,30,14],rows:[42,54,52,33],note:[6,79,30,7],rules:[[6,52,88]]},
  athlete: {photo:[0,12,60,77],title:[64,14,31,14],value:[64,32,31,23,'',A],detail:[64,59,31,8],rows:[64,71,31,10],note:[64,84,31,4]},
  training: {title:[6,15,88,9],value:[6,28,88,23],detail:[6,53,88,6],rows:[6,64,88,16],note:[6,84,88,4],mode:'columns',rules:[[6,61,88]]},
  duel: {title:[7,14,86,11],value:[7,26,86,27,'',A],detail:[7,58,86,6],rows:[7,67,86,14],note:[7,84,86,4],scale:[7,54,86,50],mode:'lanes'},
  'g-split': {title:[6,15,88,11],value:[6,71,39,15],detail:[49,72,45,7],rows:[6,29,88,35],note:[49,82,45,4],scale:[0,67,100,45]},
  'g-bib': {title:[6,15,88,10,C],value:[8,31,84,36,C],detail:[6,73,88,7,C],note:[6,82,88,5,C],band:[0,13,100,14],rules:[[6,70,88]]},
  brand: {logo:[32,22,36,28],title:[6,66,88,7,C],value:[6,52,88,11,C],detail:[6,75,88,5,C,M],note:[6,84,88,4,C,M]},
  product: {photo:[6,13,88,45],title:[6,62,51,9],value:[61,62,33,9,R,A],detail:[6,75,51,6],note:[6,83,51,4],rows:[61,75,33,12]},
  'd-launch': {value:[7,13,86,43,C],title:[6,60,88,13,C],detail:[6,76,88,6,C],note:[6,84,88,4,C,M],stripe:[0,57,100,1]},
  'd-manifesto': {title:[12,19,82,21],value:[12,43,82,19],detail:[12,66,82,10,'',A],note:[12,82,82,5],stripe:[6,15,1,72]},
  'd-work': {photo:[0,12,100,55],title:[6,70,55,7],value:[65,70,29,7,R],detail:[6,79,55,4],note:[6,85,55,3],rows:[65,79,29,9]},
  'd-sig': {photo:[63,14,31,72],title:[6,26,52,13],value:[6,42,52,11,'',A],detail:[6,56,52,7],note:[6,79,52,6],rules:[[6,74,52]]},
  'd-sticker': {value:[10,24,80,30,C,A],title:[10,56,80,13,C],detail:[10,71,80,6,C],note:[10,81,80,4,C]},
  'd-announce': {title:[6,15,88,11],value:[6,31,31,29],rows:[44,31,50,29],detail:[6,66,88,10],note:[6,82,88,5],stripe:[6,79,88,.6],rules:[[6,28,88],[6,63,88]]},
  city: {photo:[0,0,100,100],bleed:true,title:[6,55,88,18],value:[6,74,88,9,'',A],detail:[6,84,88,4],note:[6,14,88,5]},
  'w-city-card': {photo:[6,13,88,51],title:[6,67,37,12],value:[46,67,48,12,R],detail:[6,82,53,5],note:[61,82,33,5,R]},
  'w-city-wallpaper': {photo:[0,0,100,100],bleed:true,title:[6,69,88,8,C],value:[6,15,88,13,C],detail:[6,79,88,4,C],note:[6,85,88,3,C]},
  'w-passport': {photo:[6,15,39,39],title:[51,15,43,10],value:[51,30,43,22,'',A],detail:[6,60,88,6],rows:[6,70,88,10],note:[6,83,88,5],mode:'columns',rules:[[6,57,88]]},
  'w-itinerary': {photo:[57,12,43,77],title:[6,14,47,9],value:[6,26,47,13,'',A],detail:[6,42,47,6],rows:[6,51,47,29],note:[6,83,47,4]},
  'w-today': {photo:[0,38,100,32],title:[6,73,50,9],value:[6,14,88,21,C],detail:[6,83,50,4],note:[62,83,32,4,R],rows:[62,73,32,8]},
  'w-flag': {photo:[6,14,88,30],title:[6,48,88,10],value:[6,63,88,13],detail:[6,79,52,7],note:[62,79,32,7,R],stripe:[6,60,88,.8]},
  'w-route': {photo:[6,14,88,27],title:[6,45,88,9],value:[6,58,35,14,'',A],rows:[47,58,47,29],detail:[6,74,35,6],note:[6,82,35,5]}
};
export function boxes(design) {
  const p = plans[design.template];
  return Object.fromEntries(design.order.map(k => {
    const fallback = k === 'rows' ? [6,71,88,16] : [6,60,88,8];
    let [x,y,w,h,align,ink,font] = p[k] || fallback;
    if (design.trace && k==='value') { y=29; h=10; }
    const l = design.layers[k], s = l.scale / 100;
    const width = Math.min(w*s,94), height = Math.min(h*s,77);
    x = clamp(x+l.x+(w-width)/2,3,97-width);
    y = clamp(y+l.y+(h-height)/2,12,89-height);
    return [k,{ x,y,w:width,h:height,align:l.align === 'auto' ? align || 'left' : l.align,
      ink:l.ink === 'auto' ? ink || 'auto' : l.ink, font:l.font === 'auto' ? font || (k==='value' ? 'display' : 'sans') : l.font }];
  }));
}
const faces = {
  display:'Anton,Impact,"Arial Narrow",sans-serif', sans:'Arial,"Microsoft YaHei",sans-serif',
  serif:'Georgia,"Songti SC",SimSun,serif', mono:'Consolas,"Courier New",monospace'
};
function fontSpec(f,size,weight) {
  return (f === 'display' ? '400' : weight) + ' ' + size + 'px ' + faces[f];
}
function typeset(ctx,text,rect,style) {
  const [x,y,w,h] = rect;
  const { ink,font='sans',align='left',weight=700,tracking=0,leading=112,maxLines=1 } = style;
  if (!text || !w || !h) return;
  const breaks = String(text).split('\n');
  const lh = leading/100;
  let size = Math.min(h / lh,style.cap || h);
  function measure(px,balance=false) {
    ctx.font = fontSpec(font,px,weight);
    if ('letterSpacing' in ctx) ctx.letterSpacing = px*tracking/100+'px';
    const lines = [];
    for (const line of breaks) {
      if (ctx.measureText(line).width <= w || maxLines === 1) { lines.push(line); continue; }
      // 标点跟随前字、前引号跟随下字。收敛字号后再平衡多行长度，避免单字成行。
      const words = line.match(/[“‘《（「『【]*(?:[a-zA-Z0-9_]+(?:\.\d+)?(?: ?[年月日])?|.)[。·，？！、；：”’》」』）】.,!?]*/gu) || [];
      function wrap(limit) {
        const out=[];
        let current='';
        for (const token of words) {
          if (current && ctx.measureText(current+token).width > limit) {
            out.push(current.trimEnd()); current='';
          }
          current += current ? token : token.trimStart();
        }
        return [...out,current.trimEnd()];
      }
      let pieces=wrap(w);
      if (balance && pieces.length>1 && pieces.length<=maxLines) {
        let low=0, high=w;
        for (let i=0;i<5;i++) {
          const mid=(low+high)/2, attempt=wrap(mid);
          if (attempt.length<=pieces.length) { high=mid; pieces=attempt; }
          else low=mid;
        }
      }
      lines.push(...pieces);
    }
    return { lines, width:Math.max(...lines.map(s => ctx.measureText(s).width)) };
  }
  let result = measure(size);
  const fits = r => r.width <= w+.01 && r.lines.length <= maxLines && r.lines.length * size * lh <= h+.01;
  if (!fits(result)) {
    let lo = 0, hi = size;
    for (let i=0;i<9;i++) {
      size = (hi+lo)/2;
      if (fits(measure(size))) lo = size; else hi = size;
    }
    size = Math.max(.25,lo);
    result = measure(size);
  }
  if (result.lines.length>1) result=measure(size,true);
  const lines = result.lines.slice(0,maxLines);
  if (result.lines.length > maxLines) lines[lines.length-1] += '…';
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  const anchor = x + (align === 'center' ? w/2 : align === 'right' ? w : 0);
  lines.forEach((s,i) => ctx.fillText(s,anchor,y+h/2 + (i-(lines.length-1)/2)*size*lh + (font === 'display' ? .04 : .025)*size,w));
  return { size, clipped:lines.length !== result.lines.length };
}

function cover(ctx,photo,[x,y,w,h],crop) {
  if (!photo?.width) return;
  const scale = Math.max(w/photo.width,h/photo.height)*crop.zoom/100;
  const sw = w/scale, sh = h/scale;
  ctx.drawImage(photo,(photo.width-sw)*crop.x/100,(photo.height-sh)*crop.y/100,sw,sh,x,y,w,h);
}

function table(ctx,style,rect,mode,data,rule,accent) {
  const [x,y,w,h] = rect;
  const rows = data.split(';').slice(0,8).map(s => s.split('|').slice(0,8));
  const count = Math.max(1,...rows.map(row => row.length));
  const cell = (s,r,props) => typeset(ctx,s,r,{ ...style,...props });
  const column = mode === 'columns', lanes = mode === 'lanes';
  const fine = Math.min(ctx.canvas.width,ctx.canvas.height)/1000;
  const rowH = h/rows.length, rowW = w/rows.length;
  rows.forEach((cols,i) => {
    const top = y+i*rowH, left = x+i*rowW;
    ctx.fillStyle = rule;
    if (column) {
      if (i) ctx.fillRect(left,y,fine,h);
      cell(cols[0],[left+rowW*.04,y,rowW*.92,h*.38],{ align:'center',ink:accent });
      cell(cols.slice(1).join(' · '),[left+rowW*.04,y+h*.45,rowW*.92,h*.5],{align:'center',maxLines:cols.slice(1).join('').length<=5?1:3});
    } else {
      if (i || mode === 'cells') ctx.fillRect(x,top,w,fine);
      const cw = w/count;
      if (lanes) {
        ctx.fillStyle = i ? rule : accent;
        ctx.fillRect(x,top+rowH*.2,w*.009,rowH*.6);
      }
      cols.forEach((c,j) => {
        if (mode === 'cells') {
          ctx.fillStyle = rule;
          ctx.fillRect(x+j*cw,top,fine,rowH);
        }
        const centered = mode === 'cells';
        const align = centered ? 'center' : (j===count-1 && count>1 ? 'right' : style.align);
        cell(c,[x+j*cw+(lanes ? .05 : .023)*cw,top+rowH*.17,cw*.92,rowH*.66],{
          align,font:mode === 'index' && !j ? 'display' : style.font,ink:(centered ? !i : !j && count>1) ? accent : style.ink, maxLines:2
        });
      });
    }
  });
  if (mode === 'cells') {
    ctx.fillStyle = rule;
    ctx.fillRect(x,y+h,w,fine);
    ctx.fillRect(x+w,y,fine,h);
  }
}

// 同一渲染入口供模板图、交互预览和离屏导出使用。tile 仅改变剪裁，不改变版面坐标。
export function draw(canvas,d,assets={},tile=null) {
  const W = tile?.width || canvas.width,H = tile?.height || canvas.height;
  const c = canvas.getContext('2d');
  const u = Math.min(W,H)/100;
  const rect = ([x,y,w,h]) => [x*W/100,y*H/100,w*W/100,h*H/100];
  const t = byId(d.template), p = plans[t.id], [label,name,color] = series[t.series];
  const photo = assets.photo;
  const paper = d.palette==='paper' && !p.bleed;
  const ink = paper ? '#191a1b' : '#faf9f4';
  const dark = {H:'#9d1529',L:'#a53f08',G:'#856100',D:'#067268',W:'#1253a0'}[t.series];
  const bg = paper ? '#f4f1e8' : d.palette === 'slate' ? '#172333' : d.palette === 'accent' ? dark : '#09090b';
  const accent = paper ? dark : (d.palette === 'accent' || p.bleed) ? '#f6dd88' : color;
  const palette = {auto:ink,white:'#fff',black:'#08090b',accent,muted:paper?'#565759':'#c4c3c6'};
  const rule = paper ? '#191a1b44' : '#ffffff47';
  const paint = (r,fill) => { c.fillStyle=fill; c.fillRect(...rect(r)); };
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();
  if (tile) c.translate(0,-tile.y);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  if (!d.transparent) paint([0,0,100,100],bg);
  if (photo) {
    cover(c,photo,rect(p.photo || [0,0,100,100]),d.crop);
    if (p.bleed || !p.photo) {
      const wash = c.createLinearGradient(0,0,0,H);
      wash.addColorStop(0,'rgba(0,0,0,.84)');
      wash.addColorStop(.43,'rgba(0,0,0,.1)');
      wash.addColorStop(1,'rgba(0,0,0,.96)');
      paint([0,0,100,100],p.bleed ? wash : paper ? '#f4f1e8d9' : '#060609ac');
    }
  } else if (p.photo && !p.bleed) {
    paint(p.photo,paper ? '#171a2312' : '#ffffff0a');
    if (!d.requiresPhoto) typeset(c,d.fields.value || 'HLGDW',rect(p.photo),{ink:accent,font:'display',align:'center',cap:16*u});
  }
  if (p.band) paint(p.band,color);
  if (p.rules) for (const [x,y,w,h=.12] of p.rules) paint([x,y,w||.12,h],rule);
  if (p.stripe) {
    const [x,y,w,h] = p.stripe;
    Object.values(series).forEach(([, ,color],i) => paint(w>h ? [x+w*i/5,y,w/5,h] : [x,y+h*i/5,w,h/5],color));
  }
  if (p.scale) {
    const [x,y,w,n] = p.scale;
    for (let i=0;i<=n;i++) paint([x+i*w/n,y,.12,i%5===0?1.5:.65],i%5===0 ? accent : rule);
  }
  if (d.grid || p.scope) {
    const [x,y,w,h] = p.scope || [0,0,100,100];
    c.save(); c.globalAlpha = .28;
    for (let i=0;i<=20;i++) {
      paint([x+w*i/20,y,.095,h],rule);
      paint([x,y+h*i/20,w,.095],rule);
    }
    c.restore();
  }
  const logo = r => {
    if (!assets.logo) return;
    const [x,y,w,h] = rect(r);
    const ratio = 1521/534;
    const width = Math.min(w,h*ratio);
    c.drawImage(assets.logo,x+(w-width)/2,y+(h-width/ratio)/2,width,width/ratio);
  };
  if (p.logo) logo(p.logo);
  if (d.trace) {
    // LAB 从实际采样序列传来连续点。横坐标为序号，纵坐标在当前片段内归一化。
    const lo=Math.min(...d.trace), hi=Math.max(...d.trace);
    const [x,y,w,h]=rect([8,41,84,12]);
    c.strokeStyle=accent; c.lineWidth=.32*u; c.beginPath();
    d.trace.forEach((n,i)=>{
      const px=x+w*i/(d.trace.length-1), py=y+h*(hi===lo ? .5 : (hi-n)/(hi-lo));
      if (i) c.lineTo(px,py); else c.moveTo(px,py);
    });
    c.stroke();
    typeset(c,'首组数据 · 前 '+d.trace.length+' 点 · 归一化',rect([8,54,84,2.5]),{align:'center',ink:palette.muted,font:'mono',cap:2*u});
  }
  const positions = boxes(d), warnings = [];
  c.save();
  c.beginPath(); c.rect(0,.12*H,W,.77*H); c.clip();
  for (const k of d.order) {
    const l = d.layers[k], f = d.fields[k], b = positions[k];
    if (!l.visible || !f) continue;
    const isBand = p.band && b.y>=p.band[1] && b.y+b.h<=p.band[1]+p.band[3] && l.ink==='auto';
    const style = { ...l, font:b.font,align:b.align,ink:isBand ? '#09090b' : palette[b.ink] };
    const r = rect([b.x,b.y,b.w,b.h]);
    if (k==='rows') {
      table(c,style,r,p.mode,f,rule,accent);
    } else {
      const maxLines = {title:f.length<=14?2:3,value:1,detail:5,note:2}[k];
      const info = typeset(c,f,r,{...style,maxLines,weight:k==='note'||k==='detail'?500:800});
      if (info && (info.clipped || info.size < u*1.15)) warnings.push(k);
    }
  }
  c.restore();
  if (!d.transparent) {
    logo([5,3,15,6]);
    typeset(c,name.toUpperCase()+'   /   '+label.toUpperCase()+'     '+t.name,rect([25,3.9,69,4]),{align:'right',font:'mono',ink,cap:u*2.25});
    paint([6,10.8,88,.12],rule);
    paint([6,91.2,88,.12],rule);
  }
  const credit = d.city && photo ? cityPhotos[d.city] : null;
  const sample = ['title','value','detail','rows'].every(k => d.fields[k] === t.sample[k]);
  const mark = t.id==='duel' ? '模拟对决' : sample && ['L','G'].includes(t.series) ? '排版示例' : t.series==='G' ? '个人作品' : 'STUDIO PRESS';
  if (d.transparent) logo([43,11,14,8]);
  else {
    typeset(c,mark,rect([6,93,23,3.5]),{font:'mono',ink,cap:u*2.05});
    typeset(c,credit ? '© '+credit.author+' · '+credit.license : 'HLGDW   /   BEYOND THE FINISH.',rect([31,93,63,3.5]),{font:'mono',ink:palette.muted,align:'right',cap:2.05*u});
  }
  c.restore();
  return { positions,warnings,format:formats[d.size] };
}
