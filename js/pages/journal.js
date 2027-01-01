import { issue } from '../data/issue.js';
import { FEATURES } from '../data/features.js';
import { bindReader } from '../reading-progress.js';
import { loadGroup, saveGroup } from '../local-records.js';
import { esc, toast, copyText, publicLink } from '../utils.js';

const name = 'journal-highlights';
const parts = [288,176,167,161,166]; // Berlin video splits, hundredths of a second.
const press = (title,detail) => '#/studio/templates/h-quote?' + new URLSearchParams({
  title:detail.slice(0,60), value:'001', detail:title, note:'HLGDW JOURNAL'
});
const cover = () => `<div class="jn-head">
  <div><img class="jn-print-logo" src="/assets/hlgdw-logo.svg" alt="HLGDW" width="1521" height="534"><span>HLGDW &nbsp; / &nbsp; JOURNAL &nbsp; 001</span><h1>终点之外</h1>
  <p>一场百米有多长？用秒表、相机与一张分段表，分别作答。</p>
  <a class="btn primary" href="${issue[0].href}">翻开创刊号 ↗</a></div>
  <img src="/assets/hero-finish-960.webp" width="960" height="480" alt="巴黎奥运会百米冲线"></div>
  <div class="jn-actions"><button data-print>打印全刊 / PDF</button><button data-issue>复制本期链接</button></div>
  ${issue.map(i=>`<a class="jn-entry" href="${i.href}">
    <b>0${i.index+1}</b><div><p>${i.tag}</p><h2>${i.title}</h2><p>${i.lead}</p></div><em>${i.mark}</em></a>`).join('')}
  <details class="jn-more"><summary>更多阅读与划线本</summary>
    <nav aria-label="更多阅读与划线本" class="jn-actions">
      <a href="#/weekly">每周发布</a><a href="#/features">专题档案</a>
      <a href="#/notes">制作手记</a><a href="#/my?tab=history">划线本</a>
    </nav>
  </details>`;

const settings = [
  ['末段用时（百分之一秒）',150,190,166],
  ['乙的到线时刻（毫秒）',9998,10015,10009],
  ['换回实测分段数',0,5,1]
];
export function experiment(i,v) {
  if (i === 1) {
    const a=10001, b=v;
    const verdict=a===b?'同时到线':(a<b?'甲':'乙')+'先到 '+Math.abs(a-b)+' 毫秒';
    return [verdict, [a,b].map((n,k)=>
      [(k?'乙':'甲')+' '+(n/1000).toFixed(3)+' s',(n-9995)*5,'记为 '+(Math.ceil(n/10)/100).toFixed(2)])];
  }
  const lengths=parts.map((n,k)=>i===0 ? (k<4?n:v) : (k<v?n:161));
  return ['合计 '+(lengths.reduce((a,b)=>a+b,0)/100).toFixed(2)+' s',
    lengths.map((n,k)=>[(20*k)+'–'+(20*k+20)+' m',n/3,(n/100).toFixed(2)+' s'])];
}

function widget(i) {
  const [title,min,max,n]=settings[i];
  return `<div class="jn-lab"><small>试算 &nbsp; / &nbsp; ${['仅替换 80–100 米','教学数据，条形起点为 9.995 秒','用 1.61 秒填充余下各段'][i]}</small>
    <label>${title}<input type="range" min="${min}" max="${max}" value="${n}" aria-label="${title}"></label>
    <output aria-live="polite"></output><div data-bars></div><button data-reset>还原示例</button></div>`;
}

function story(item, printing=false) {
  const sources=FEATURES.find(f=>f.slug===item.source).sources;
  const h=printing?'h2':'h1';
  const next=issue[item.index+1];
  return `<article class="jn-article">
    <div class="jn-mast"><a href="#/journal">JOURNAL &nbsp; / &nbsp; 001</a><span>0${item.index+1} &nbsp; ${item.tag}</span></div>
    <${h}>${item.title}</${h}><p class="jn-lead">${item.lead}</p>
    ${item.index===0?`<img src="/assets/cities/berlin-md.webp" width="1200" height="600" alt="柏林电视塔与城市剪影">
    <small>柏林 · 摄影 ${esc(FEATURES[0].photo.author)} · <a href="#/region/berlin">城市档案 ↗</a></small>`:
    `<img src="/assets/${item.image}.webp" width="960" height="480" alt="">
    <small>${item.index===1?'巴黎奥运会百米冲线':'跑道摄影'} · 配图仅作场景示意</small>`}
    ${printing?'':`<progress max="100" value="0" aria-label="阅读进度"></progress>
      <div class="jn-actions">
       <button data-share-feature>复制链接</button>
       <button class="save-item" data-save="${item.href}" data-kind="文章" data-title="${item.title}">收藏</button>
       <button data-print>打印 / PDF</button><a href="${esc(press(item.title,item.lead))}">做引语卡 ↗</a>
      </div><div class="jn-toc">${item.chapters.map(([title])=>`<button data-toc>${title}</button>`).join('')}</div>
      <div class="jn-markbar"><span>可在同一段内选择文字</span><button data-mark>保存划线</button></div>`}
    ${item.chapters.map(([title,...paragraphs],k)=>`<section data-part>
      <h2 tabindex="-1">${title}</h2>
      ${paragraphs.map((p,j)=>`<p data-para="p-${2*k+j}">${p}</p>`).join('')}
      ${k===1?widget(item.index):''}
      ${printing?'':'<button data-copy-section>复制本节链接</button>'}
    </section>`).join('')}
    <aside class="fo-sources"><h2>本篇依据</h2>
      ${sources.map(([title,url])=>`<a href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(title)} ↗</a>`).join('')}
    </aside>${printing?'':`<div class="jn-actions"><button data-done>标为已读</button><a href="#/${item.related[0]}">${item.related[1]} ↗</a></div>
    <aside class="jn-book"></aside>
    <a class="jn-next" href="${next?.href||'#/journal'}">${next?'下一篇 · '+next.title:'回到创刊号'} →</a>`}
  </article>`;
}

function activateWidget(root,i) {
  const slider=root.querySelector('input');
  const update=()=>{
    const [result,bars]=experiment(i,Number(slider.value));
    root.querySelector('output').textContent=result;
    root.querySelector('[data-bars]').innerHTML=bars.map(([label,w,value])=>
      `<div><span>${label}</span><i><b></b></i><span>${value}</span></div>`).join('');
    root.querySelectorAll('i b').forEach((b,k)=>b.style.width=bars[k][1]+'%');
  };
  slider.oninput=update;
  root.querySelector('[data-reset]').onclick=()=>{slider.value=slider.defaultValue;update();};
  update();
}

async function highlights(page,item,signal) {
  const state=await loadGroup(name);
  if(signal.aborted) return;
  const paragraphs=[...page.querySelectorAll('[data-para]')];
  const book=page.querySelector('.jn-book');
  const button=page.querySelector('[data-mark]');
  let selected;
  function paint() {
    const notes=state.value.filter(r=>r.href===item.href);
    for (const p of paragraphs) {
      const text=p.textContent;
      p.replaceChildren();
      let start=0;
      for (const r of notes.filter(r=>r.chapterId===p.dataset.para).sort((a,b)=>a.offset-b.offset)) {
        if(r.offset<start || text.slice(r.offset,r.offset+r.quote.length)!==r.quote) continue;
        const mark=document.createElement('mark');
        mark.textContent=r.quote;
        p.append(text.slice(start,r.offset),mark);
        start=r.offset+r.quote.length;
      }
      p.append(text.slice(start));
    }
    book.innerHTML=notes.length ? '<h2>本篇划线</h2>'+notes.map((r,k)=>`<div><p>${esc(r.quote)}</p>
      <button data-remove="${k}">移除</button>${r.quote.length<=60?`<a href="${esc(press(item.title,r.quote))}">做引语卡 ↗</a>`:''}</div>`).join('') : '';
    book.querySelectorAll('button').forEach((btn,k)=>btn.onclick=async()=>{
      if(await saveGroup(name,state,state.value.filter(r=>r.id!==notes[k].id))) paint();
      else toast('移除失败，请重新载入后再试。');
    });
  }
  paint();
  document.addEventListener('selectionchange',()=>{
    const sel=getSelection();
    if(!sel?.rangeCount || sel.isCollapsed) return;
    const range=sel.getRangeAt(0);
    const p=paragraphs.find(p=>p.contains(range.commonAncestorContainer));
    const quote=range.toString();
    selected=null;
    if(!p || !quote.trim() || quote.length>280) return;
    const prefix=range.cloneRange();
    prefix.selectNodeContents(p);
    prefix.setEnd(range.startContainer,range.startOffset);
    const offset=prefix.toString().length;
    selected={quote,offset,chapterId:p.dataset.para,prefix:p.textContent.slice(Math.max(0,offset-32),offset),
      suffix:p.textContent.slice(offset+quote.length,offset+quote.length+32)};
    button.textContent='保存划线 · '+quote.length+' 字';
  },{signal});
  button.onclick=async()=>{
    if(!selected) return toast('请在同一自然段内选择 1 至 280 字。');
    const at=Date.now();
    const row={...selected,id:crypto.randomUUID(),href:item.href,articleId:item.slug,articleVersion:'1',color:'gold',createdAt:at,updatedAt:at};
    if(state.value.some(r=>r.href===row.href && r.chapterId===row.chapterId && row.offset<r.offset+r.quote.length && row.offset+row.quote.length>r.offset))
      return toast('这段文字已有划线。');
    if(!await saveGroup(name,state,[row,...state.value])) return toast('未能保存，请检查本机存储、300 条上限或刷新再试。');
    selected=null;
    paint();
    button.textContent='保存划线';
    toast('已记入本机划线本。');
  };
}

export default function render(page,{key,params,signal}) {
  const item=issue.find(i=>i.href==='#/'+key);
  if(!item && !['journal','journal/issues','journal/issues/001'].includes(key)) {
    page.innerHTML='<div class="error-state"><h1>没找到这一篇</h1><a href="#/journal">返回期刊</a></div>';
    return;
  }
  page.innerHTML=`<div class="jn">${item?story(item):cover()}</div>`;
  if(item) {
    activateWidget(page,item.index);
    bindReader(page,item,params,signal);
    highlights(page,item,signal);
  } else {
    page.querySelector('[data-issue]').onclick=e=>copyText(publicLink('#/journal'),e.currentTarget);
  }
  page.querySelector('[data-print]').onclick=async()=>{
    if(!item && !page.querySelector('.jn-print')) {
      const all=document.createElement('div');
      all.className='jn-print';
      all.innerHTML=issue.map(i=>story(i,true)).join('');
      page.querySelector('.jn').append(all);
      all.querySelectorAll('article').forEach(activateWidget);
      await Promise.all([...all.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));
    }
    if(!signal.aborted) window.print();
  };
}
