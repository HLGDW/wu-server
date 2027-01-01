import {copyText, publicLink} from '../utils.js';
import qrcode from '../qr.js';
import {publicFrame, traceRoute} from './trace-links.js';
import {standings} from './trace-model.js';

const site = 'https://hlgdw.pages.dev';
const ink = '#F5F5F7', gold = '#F2C230';
const palette = ['#E63946','#F4842C',gold,'#1FB6A6','#2E7CD6'];
const typeface = '"Microsoft YaHei","PingFang SC",sans-serif';

function qr(ctx,url,x,y,size) {
  const code = qrcode(0,'M');
  code.addData(url);
  code.make();
  const n = code.getModuleCount(), u = Math.floor(size / (n+8));
  ctx.fillStyle = '#fff';
  ctx.fillRect(x,y,(n+8)*u,(n+8)*u);
  ctx.fillStyle = '#000';
  for(let i=0;i<n;i++) for(let j=0;j<n;j++) if(code.isDark(i,j))
    ctx.fillRect(x+(j+4)*u,y+(i+4)*u,u,u);
}

function copyFor(frame, data) {
  if (frame.id === 'deepseek') {
    const i = data.frames.findIndex(f=>f.id===frame.at), row=data.frames[i];
    return {
      kicker:'DEEPSEEK    /    0'+(i+1)+'   —   06', title:row.headline,
      number:['V3','$5,576,000','R1','$5.6M','OPEN-R1','?'][i], pct:i/5,
      rows: [row.summary,row.evidence], source:row.sources[0].name+'    /    '+(row.date||'尚未证实'),
      note:'V3 正式训练估算  ·  不含前期研究与消融实验'
    };
  }
  const m = Number.parseFloat(frame.at), sampled=m%10!==0;
  const all = standings(data.athletes,m);
  return {
    kicker:'PARIS  2024    /    MEN’S 100 M', pct:m/100,
    number:m===100?'0.005 S':m+' M',
    title:m===100?'莱尔斯领先汤普森五毫秒':m===90?'只剩十米，莱尔斯还在第二位':m===40?'此刻，莱尔斯排在第八位':m===0?'起跑反应时间':'男子百米决赛 · 分段对比',
    rows:frame.compare.map(id=>{
      const {athlete:a,time,rank}=all.find(r=>r.athlete.id===id);
      return [a.country,a.name,rank ? (sampled?'估算第 ':'第 ')+rank+' 名' : '反应时',
        (sampled?'≈ ':'')+time.toFixed(m===0||m===100&&a.finishMs?3:2)+' s'].join('     /     ');
    }), source:'PARIS 2024   ·   ATHLETICS RESULTS BOOK   /   04 AUG 2024',
    note:sampled?'分段间插值示意  ·  非官方读数与排名':m===0?'官方反应时  ·  单位为秒':'官方成绩与分段名次  ·  每 10 米计时点'
  };
}

// Keep numeric strings and punctuation together. Balance the paragraph
// instead of leaving a single character on the next line.
function lines(ctx,row,limit) {
  const tokens = row.match(/[a-zA-Z0-9$]+(?:[.,-][a-zA-Z0-9]+)*[％%]?|./gu) || [];
  const words=[];
  for(const token of tokens) {
    if(words.length && (/^[，。！；：、？）”」》,.:;?!\s]$/u.test(token)||/[（「“《]$/u.test(words.at(-1)))) words[words.length-1]+=token;
    else words.push(token);
  }
  const wrap=target=>{
    const out=[];
    for(const word of words) {
      if(out.length && ctx.measureText(out.at(-1)+word).width<=target) out[out.length-1]+=word;
      else out.push(word);
    }
    return out;
  };
  const full=wrap(limit);
  let low=0,high=limit;
  while(high-low>1) {
    const mid=(low+high)/2;
    if(wrap(mid).length>full.length)low=mid;
    else high=mid;
  }
  return wrap(high);
}

function draw(frame,data,url,logo,tall) {
  const canvas=document.createElement('canvas');
  const w=canvas.width=tall?1080:1920, h=canvas.height=tall?1920:1080;
  const ctx=canvas.getContext('2d');
  const left=tall?80:108, width=w-left*2;
  ctx.fillStyle='#080809';ctx.fillRect(0,0,w,h);
  ctx.drawImage(logo,left,70,207,207*logo.height/logo.width);
  function text(str,x,y,size,color=ink,family=typeface,weight=600,budget=width){
    ctx.fillStyle=color;
    ctx.font=weight+' '+size+'px '+family;
    ctx.fillText(str,x,y,budget);
  }
  const c=copyFor(frame,data);
  text('TRACE  /  X',w-left-212,121,32,ink,'monospace');
  text(c.kicker,left,tall?362:225,30,gold,'monospace');
  text(c.number,left,tall?695:460,tall?(c.number.length>8?200:246):235,ink,'Anton,Impact,sans-serif',400);
  text(c.title,left,tall?808:548,57);
  const axis=tall?932:612;
  for(let i=0;i<=100;i++){
    ctx.fillStyle=i%20===0?palette[Math.min(4,Math.floor(i/20))]:'#55555a';
    ctx.fillRect(left+width*i/100,axis,i%20===0?5:2,i%10===0?34:13);
  }
  ctx.fillStyle=gold;ctx.fillRect(left+width*c.pct-4,axis-20,8,69);
  let y=tall?1088:708;
  const fs=frame.id==='deepseek'?(tall?36:29):(tall?36:34);
  ctx.font='500 '+fs+'px '+typeface;
  for(const row of c.rows) {
    if(frame.id==='paris'){
      text(row,left,y,fs,ink,typeface,500);
      y+=tall?94:54;
      continue;
    }
    const paragraph=lines(ctx,row,width-8);
    for(const line of paragraph) {
      text(line,left,y,fs,ink,typeface,500);
      y+=fs*1.38;
    }
    y+=tall?19:4;
  }
  ctx.fillStyle='#414146';ctx.fillRect(left,h-236,width,2);
  const budget=width-214;
  text(c.note,left,h-157,29,gold,typeface,500,budget);
  text(c.source,left,h-112,24,'#c0c0c4',typeface,400,budget);
  text('hlgdw.pages.dev / TRACE    ↗    扫码回到这一帧',left,h-65,25,ink,typeface,500,budget);
  qr(ctx,url,w-left-185,h-215,190);
  return canvas.toDataURL('image/png');
}

export async function openTraceShare(input, trigger) {
  if (document.querySelector('.xshare')) return;
  const frame=publicFrame(input);
  const link=publicLink(traceRoute(frame));
  const canonical=site+new URL(link).pathname.replace(/\.html$/,'')+new URL(link).hash;
  const dialog=document.createElement('dialog');
  dialog.className='xshare';
  dialog.setAttribute('aria-labelledby','xs-title');
  dialog.innerHTML=`<header><h2 id="xs-title">分享这一帧</h2><button data-dismiss aria-label="关闭" autofocus>×</button></header>
    <div class="xs-visual"><p role="status">正在排版…</p></div>
    <div class="xs-controls"><button data-wide aria-pressed="true">横版 16:9</button><button data-tall aria-pressed="false">竖版 9:16</button></div>
    <div class="xs-actions"><button data-copy>复制直达链接</button><a hidden download>下载 PNG</a></div>
    <p>只分享公开读数与对比选手。扫码可回到当前进度。</p>`;
  const $=s=>dialog.querySelector(s);
  document.body.append(dialog);
  const close=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    window.removeEventListener('hashchange',close);
    dialog.remove();
    if(trigger?.isConnected)trigger.focus({preventScroll:true});
  },{once:true});
  window.addEventListener('hashchange',close);
  $('[data-dismiss]').onclick=close;
  $('[data-copy]').onclick=e=>copyText(link,e.currentTarget);
  dialog.showModal();
  try{
    const logo=new Image();
    logo.src='/assets/hlgdw-logo.png';
    const [data]=await Promise.all([
      fetch('/data/x/traces/'+frame.id+'.json',{signal:AbortSignal.timeout(8000)}).then(r=>r.json()),
      logo.decode(),document.fonts.ready
    ]);
    if(!dialog.open)return;
    const preview=tall=>{
      const url=draw(frame,data,canonical,logo,tall);
      const image=new Image();
      image.alt='HLGDW TRACE 复盘海报';
      image.src=url;
      $('.xs-visual').replaceChildren(image);
      const dl=$('a');dl.href=url;dl.download='HLGDW-'+frame.id+'-'+frame.at+(tall?'-9x16':'-16x9')+'.png';dl.hidden=false;
      $('[data-tall]').setAttribute('aria-pressed',tall);
      $('[data-wide]').setAttribute('aria-pressed',!tall);
    };
    $('[data-tall]').onclick=()=>preview(true);
    $('[data-wide]').onclick=()=>preview(false);
    preview(false);
  }catch{
    $('.xs-visual').textContent='暂时无法导出图片，仍可复制链接。';
    $('.xs-controls').hidden=true;
  }
}
