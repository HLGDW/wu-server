import { getData } from '../api.js';
import { esc, copyText, publicLink, toast, catalogBatches } from '../utils.js';
import { makeCatalog, modelNotes, followButton, sourceCredit, modelHref } from './ai.js';
import { modelId, movement, recordRanks } from '../ranks.js';
import { loadGroup, saveGroup } from '../local-records.js';
import { calculators, estimate } from '../estimates.js';

const base='#/lab/intelligence';
const link=id=>base+'/models/'+encodeURIComponent(id);
const tabs=[['models','图鉴'],['compare','对比'],['cost','成本'],['hardware','显存'],['benchmark','实测'],['news','动态'],['workflows','工作流']];
const stations={
  benchmark:[['ai/real-test/blind','解法盲选','先审阅两份解法，揭晓后对照判据。'],['ai/real-test','工程题库','从电路、时序与代码中挑一道，带着测试向量核验。'],['ai-assistant','决策台','录下自己的耗时和开销，比较同一个任务。']],
  news:[['ai-desk','AI 动态','沿着站内编辑记录查找原始发布。'],['ai','综合能力榜','查看分数、名次与上期变化。'],['ai/arena','人类盲测榜','用另一种评价方式对照。']],
  workflows:[['workflows','工作流库','记录输入、步骤和交付标准。'],['field-notes','真实踩坑档案','翻阅工具与云服务的使用限制。'],['studio/templates/ai-model','做一张模型笔记','把观察排成一张能带走的图。']]
};

const compact=n=>n.toLocaleString('zh-CN',{maximumSignificantDigits:7});
function instrument(page,id,params) {
  const c=calculators[id];
  const box=page.querySelector('.iq-view');
  box.innerHTML=`<div class="iq-calc">
    <form novalidate>${c.fields.map(([key,label,d,min,max,step=1])=>`<label>${label}
      <input type="number" name="${key}" min="${min}" max="${max}" step="${step}" inputmode="decimal" placeholder="${key==='cachePrice'?'无命中可留空':'填写单价'}"
      value="${esc((params.get(key)??String(d??'')).slice(0,20))}"></label>`).join('')}
      <div class="iq-tools"><button type="button" data-example>${id==='cost'?'填入教学示例':'还原示例'}</button>
      <button class="btn ghost" type="submit">存入实验记录</button></div>
    </form>
    <div class="iq-result"><p>${c.unit}</p><output aria-live="polite"></output>
      <p>${c.formula}</p><a href="#/my?tab=history">我的实验记录 ↗</a></div></div>`;
  const form=box.querySelector('form'),out=box.querySelector('output');
  const update=()=>{
    try {
      const args=new URLSearchParams(new FormData(form));
      const [total,parts]=estimate(id,Object.fromEntries(args));
      out.innerHTML=`<strong>${compact(total)}</strong>${parts.map(([label,n])=>`<span>${label}<b>${compact(n)}</b></span>`).join('')}`;
      return {summary:compact(total)+' '+c.unit,href:base+'/'+id+'?'+args};
    } catch(e) { out.textContent=e.message; return null; }
  };
  form.oninput=update;
  form.querySelector('[data-example]').onclick=()=>{
    for(const [key,,d] of c.fields) form.elements.namedItem(key).value=c.sample?.[key]??d;
    update();
    toast('示例数值仅供试算。');
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const example=update();
    if(!example) return;
    const state=await loadGroup('lab');
    const item={id:crypto.randomUUID(),tool:id,title:c.title,at:Date.now(),note:'',...example};
    toast(await saveGroup('lab',state,{v:1,items:[item,...state.value.items].slice(0,80)})?'已存入本机。':'未保存，请检查本机记录后重试。');
  };
  update();
}
const rank=(m,k)=>m.ranks[k]?'#'+m.ranks[k].rank:'—';
function dossier(m,rows,notes) {
  return `<article class="iq-model"><p>${esc(m.provider||'厂商待补充')}</p>
    <h2><a href="${link(m.id)}">${esc(m.name)}</a></h2>
    ${['aa','arena'].map((k,i)=>`<div><b>${i?'盲测':'综合'} &nbsp; ${esc(rank(m,k))}</b>
      <span>${esc(movement(rows,k,m.id,m.ranks[k]).text)}</span></div>`).join('')}
    <p>上下文 · ${esc(m.contextWindow||'未披露')}</p><p>${esc(m.license||'授权信息待补充')} · ${esc([...m.tags].join(' / ')||'标签待补充')}</p>
    <p>站长短评 · ${esc(typeof notes[m.id]==='string'?notes[m.id]:'待补充点评')}</p>
    <div>${followButton(m)}<a href="${esc(modelHref(m.id))}">双榜详情 ↗</a></div></article>`;
}

function compare(box,all,catalog,params,rows,notes) {
  const ids=[...new Set((params.get('compare')||'').split(',').filter(id=>catalog.has(id)))].slice(0,3);
  if(!ids.length) ids.push(...all.slice(0,2).map(m=>m.id));
  box.innerHTML=`<div class="iq-pick">${[0,1,2].map(i=>`<label>方案 ${'ABC'[i]}
    <select><option value="">暂不选择</option>${all.map(m=>`<option value="${esc(m.id)}" ${m.id===ids[i]?'selected':''}>${esc(m.name)}</option>`).join('')}</select></label>`).join('')}</div>
    <div class="iq-cards"></div><div class="iq-tools"></div>`;
  const draw=()=>{
    const choices=[...box.querySelectorAll('select')].map(s=>catalog.get(s.value)).filter(Boolean);
    const tools=box.querySelector('.iq-tools');
    box.querySelector('.iq-cards').innerHTML=choices.map(m=>dossier(m,rows,notes)).join('');
    if(choices.length<2 || new Set(choices).size!==choices.length) {
      tools.textContent='请选择两到三个不同的型号。';
      return;
    }
    const share=base+'/compare?'+new URLSearchParams({compare:choices.map(m=>m.id).join(',')});
    const poster=new URLSearchParams({title:'双榜对照',detail:'两榜分别读数，横线表示未见于本期前 20。',note:'HLGDW · 模型图鉴',
      rows:choices.map(m=>[m.name,'综合 '+rank(m,'aa'),'盲测 '+rank(m,'arena')].join('|')).join(';')});
    tools.innerHTML=`<button class="btn ghost">复制对比链接</button><a href="#/studio/templates/l-compare?${esc(poster)}">做对比海报 ↗</a><a href="#/ai-assistant">同题实测 ↗</a>`;
    tools.querySelector('button').onclick=e=>copyText(publicLink(share),e.currentTarget);
  };
  box.onchange=draw;
  draw();
}

async function detail(box,m,rows,notes,signal) {
  const state=await loadGroup('watch');
  if(signal.aborted) return;
  const note=state.value.notes.find(n=>n.modelId===m.id)?.note||'';
  box.innerHTML=`<div class="iq-calc">${dossier(m,rows,notes)}
    <form><label>观察笔记 · 仅本机<textarea rows="5" maxlength="200" placeholder="适用任务、失败案例、待验证问题…">${esc(note)}</textarea></label>
      <p>最多 200 字。清空并保存可以移除笔记。</p>
      <button class="btn primary">保存笔记</button>
      <a href="${base}/compare?compare=${encodeURIComponent(m.id)}">加入对比 ↗</a>
    </form></div>`;
  box.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    const note=box.querySelector('textarea').value.trim();
    const notes=state.value.notes.filter(n=>n.modelId!==m.id);
    if(note) notes.unshift({modelId:m.id,note,at:Date.now()});
    toast(await saveGroup('watch',state,{v:1,notes})?'本机笔记已更新。':'写入失败，请检查存储和 50 条上限。');
  };
}

export default async function render(page,{key,signal,params}) {
  const [,,mode='models',id]=key.split('/');
  const title=calculators[mode]?.title||({benchmark:'工程实测',news:'AI 动态',workflows:'工作流',compare:'并排对比'})[mode]||'模型图鉴';
  const tab=([key,label])=>`<a href="${base}/${key}" ${mode===key?'aria-current="page"':''}>${label}</a>`;
  const extra=tabs.slice(4);
  const selected=extra.find(([key])=>key===mode);
  page.innerHTML=`<div class="iq">
    ${id?`<a class="iq-label" href="${base}" data-return-list>← 返回图鉴</a>`:'<a class="iq-label" href="#/lab">← 实验室</a>'}
    <h1>${esc(title)}</h1>
    <nav aria-label="模型工具">${tabs.slice(0,4).map(tab).join('')}
      <details><summary>${selected?selected[1]:'更多'}</summary>
        <div>${extra.map(tab).join('')}</div></details>
    </nav>
    <div class="iq-view" role="region" aria-label="${esc(title)}"></div><aside></aside></div>`;
  const menu=page.querySelector('.iq nav details');
  menu.addEventListener('keydown',event=>{
    if (event.key==='Escape' && menu.open) {
      menu.open=false;
      menu.querySelector('summary').focus();
    }
  },{signal});
  document.addEventListener('click',event=>{
    if (!menu.contains(event.target)) menu.open=false;
  },{signal});
  menu.addEventListener('focusout',event=>{
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open=false;
  },{signal});
  const box=page.querySelector('.iq-view');
  if(calculators[mode]) return instrument(page,mode,params);
  if(stations[mode]) {
    box.innerHTML=stations[mode].map(([href,title,intro],i)=>`<a class="iq-row" href="#/${href}"><span>0${i+1}</span><b>${title} ↗</b><span>${intro}</span></a>`).join('');
    return;
  }
  box.innerHTML='<p role="status">正在合并两份榜单…</p>';
  const [data,notes]=await Promise.all([getData('llm-top20'),(mode==='compare'||id)?modelNotes(signal):null]);
  if(signal.aborted) return;
  const catalog=makeCatalog(data.boards);
  if(!catalog.size) throw Error('本期暂无模型条目。');
  const all=[...catalog.values()];
  const {rows,message}=recordRanks(data,modelId);
  page.querySelector('.iq aside').innerHTML=`<p>双榜快照 · ${esc(data.updatedAt)}　<a href="#/ai">完整双榜 ↗</a></p>
    <p>— 表示未进入本期前 20，两榜独立排名。${esc(message)}</p>
    <details><summary>数据来源与排名变化</summary>
      ${sourceCredit('aa',data.boards.aa)} · ${sourceCredit('arena',data.boards.arena)}
      <p>排名变化取本机最近两次快照，首次访问采用榜单附带的上次名次。</p>
    </details>`;
  if(mode==='compare') return compare(box,all,catalog,params,rows,notes);
  if(id) {
    const model=catalog.get(id);
    if(!model) {box.innerHTML=`<p>本期未找到此型号。<a href="${base}">回图鉴 ↗</a></p>`;return;}
    page.querySelector('h1').textContent=model.name;
    return detail(box,model,rows,notes,signal);
  }
  box.innerHTML=`<div class="iq-tools iq-search">
      <input type="search" maxlength="80" placeholder="型号、厂商或标签" aria-label="筛选模型" autocomplete="off">
      <output aria-live="polite"></output></div>
    <div class="iq-list" id="iq-list"></div>
    <button data-clear hidden>没有匹配项，清除筛选</button>
    <button data-iq-more aria-controls="iq-list" hidden></button>`;
  const previous=history.state?.intelligenceView;
  const search=box.querySelector('input'),clear=box.querySelector('[data-clear]');
  search.value=typeof previous?.query==='string'?previous.query.slice(0,80):'';
  const display=catalogBatches({
    grid:box.querySelector('.iq-list'),more:box.querySelector('[data-iq-more]'),status:box.querySelector('output'),
    step:10,unit:'款',signal,
    card:m=>`<a href="${link(m.id)}" class="iq-row"><span>${esc(m.provider||'—')}</span>
      <b>${esc(m.name)}</b><span class="iq-ranks"><span>综合 ${esc(rank(m,'aa'))}</span><span>盲测 ${esc(rank(m,'arena'))}</span></span></a>`,
    remember(shown) {
      history.replaceState({...history.state,intelligenceView:{query:search.value,shown}},'');
    }
  });
  function filter(shown) {
    const q=search.value.trim().toLowerCase();
    const matches=all.filter(m=>[m.name,m.provider,m.id,...m.tags].join(' ').toLowerCase().includes(q));
    clear.hidden=!!matches.length;
    display(matches,shown);
  }
  search.addEventListener('input',()=>filter(),{signal});
  clear.addEventListener('click',()=>{ search.value=''; filter(); search.focus(); },{signal});
  filter(previous?.shown);
}
