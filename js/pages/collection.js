import { collection, filterItems, root, recordDownload } from '../collection.js';
import { loadItems } from '../x/world-data.js';
import { essentials } from '../x/catalog.js';
import { esc, copyText, toast, catalogBatches } from '../utils.js';

const groups = { all:'全部', download:'文件下载', interest:'概念周边' };
const compactGroups = { all:'全部', download:'下载', interest:'概念' };
const titleFor = row => row.mode === 'interest' ? '概念 · 不售卖' : groups[row.mode];
const save = row => `<button type="button" class="save-item" data-save="${esc(row.item?.href || row.target)}"
  data-kind="${esc(row.kind)}" data-title="${esc(row.title)}">收藏</button>`;
const action = row => `<a class="cl-action" href="${esc(row.target)}"
  ${row.mode === 'download' ? `download data-cl-file="${esc(row.id)}"` : ''}>${esc(row.action)} ↗</a>`;
const metricList = stats => `<dl>${stats.map(([key,value]) =>
  `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;

function cover(row, large = false) {
  const src = large ? row.item.image : row.image;
  const content = `<img src="${esc(src)}" width="480" height="360" alt="${esc(row.title)}"
    decoding="async"${large ? '' : ' loading="lazy"'}>`;
  return `<span class="cl-art cl-${row.mode}" data-cl-source="${esc(row.source)}">${content}</span>`;
}
function card(row) {
  const tag = row.mode === 'download' ? ' · ' + row.tag : '';
  return `<article class="cl-entry">
    <a class="cl-preview" href="${esc(row.href)}">${cover(row)}
      <h2>${esc(row.title)}</h2><span class="cl-meta">${esc(titleFor(row) + tag)}</span><p class="cl-reason">${esc(row.reason)}</p></a>
  </article>`;
}

function detail(row) {
  const facts = metricList([['系列',row.item.series],['规格',row.item.spec],['获取方式',row.item.price],['出品',row.sourceName]]);
  const note = row.mode === 'interest' ? '概念设计，仅展示方案，不售卖。' :
    row.item.licenseNote || '下载前请核对使用说明与授权范围。';
  return `<div class="cl-wrap"><nav class="cl-back"><a href="${root}" data-return-list>← 返回好物馆</a>
    <a href="#/credits">来源与许可 ↗</a></nav>
    <div class="cl-focus"><div>${cover(row,true)}
      ${row.item?.photo ? `<small>摄影 · ${esc(row.item.photo.author)} / ${esc(row.item.photo.license)}</small>` : ''}</div>
      <div><p class="cl-kicker">${esc(titleFor(row))} &nbsp; / &nbsp; ${esc(row.tag)}</p>
      <h1>${esc(row.title)}</h1><p>${esc(row.summary)}</p><p class="cl-reason">${esc(row.reason)}</p><div class="cl-buttons">
      ${action(row)}${save(row)}<button type="button" data-cl-copy>复制链接</button></div>
      ${facts}<p>${esc(note)}</p>
      ${row.item && row.mode !== 'interest' ? `<a class="cl-more" href="${esc(row.item.href)}">原好物页与使用说明 ↗</a>` : ''}</div></div></div>`;
}

function list(page, items, signal, params) {
  const saved = history.state?.collectionView;
  const formats = [...new Set(items.filter(r=>r.mode === 'download').map(r=>r.item.format))].sort();
  const choice = saved?.mode ?? params.get('mode');
  const selected = saved?.format ?? params.get('format');
  const filter = {
    mode:Object.hasOwn(groups,choice) ? choice : 'all',
    query:typeof saved?.query === 'string' ? saved.query.slice(0,80) : '',
    format:formats.includes(selected) ? selected : ''
  };
  if (filter.format) filter.mode='download';
  const amount = k => items.filter(r=>r.mode === k).length;
  page.innerHTML = `<div class="cl-wrap">
    <nav class="cl-back"><a href="#/goods">← 好物与探索</a><a href="#/studio/posters">海报馆 ↗</a></nav>
    <header class="cl-lead"><h1>好物馆</h1>
      <p>${amount('download')} 件免费下载，${amount('interest')} 件概念周边不售卖。</p></header>
    <div class="cl-tools">
      <input type="search" aria-label="搜索好物" data-cl-query maxlength="80" placeholder="搜索好物" autocomplete="off">
      <button type="button" aria-haspopup="dialog" aria-controls="cl-filters" data-cl-filter>筛选</button>
      <output aria-live="polite" data-cl-count></output>
    </div>
    <dialog id="cl-filters" aria-labelledby="cl-heading">
      <form method="dialog"><header><h2 id="cl-heading">筛选好物</h2>
        <button type="button" data-cl-close>关闭</button></header>
        <label>下载格式<select data-cl-format autofocus><option value="">不限格式</option>${formats.map(f =>
        `<option value="${esc(f)}">${esc(f)}</option>`).join('')}</select></label>
        <p>指定格式时，仅显示可下载的文件。</p>
        <a href="#/my?tab=saved">我的收藏 ↗</a>
        <div><button type="button" data-cl-reset>清除筛选</button>
          <button type="submit" class="btn primary" data-cl-apply>应用筛选</button></div>
      </form>
    </dialog>
    <div class="cl-tabs" role="group" aria-label="好物分类">${Object.entries(groups).map(([id,name])=>
      `<button type="button" data-cl-mode="${id}" aria-label="${name}"><span>${name}</span><span>${compactGroups[id]}</span></button>`).join('')}</div>
    <div class="cl-grid" id="cl-grid"></div>
    <div class="cl-empty" hidden><h2>没有匹配的好物</h2><button type="button" data-cl-clear>清除筛选</button></div>
    <button type="button" data-cl-more aria-controls="cl-grid" hidden></button>
    <nav class="cl-back"><a href="#/goods">好物与探索 →</a><a href="#/credits">来源与许可 ↗</a></nav></div>`;
  const input=page.querySelector('[data-cl-query]'), select=page.querySelector('[data-cl-format]');
  const dialog=page.querySelector('dialog'), toggle=page.querySelector('[data-cl-filter]');
  const buttons=[...page.querySelectorAll('[data-cl-mode]')];
  input.value=filter.query;
  const display=catalogBatches({
    grid:page.querySelector('.cl-grid'),more:page.querySelector('[data-cl-more]'),status:page.querySelector('[data-cl-count]'),
    step:matchMedia('(max-width:767px)').matches?8:12,unit:'件',signal,card,
    remember(shown) {
      if (filter.mode==='all') params.delete('mode'); else params.set('mode',filter.mode);
      if (filter.format) params.set('format',filter.format); else params.delete('format');
      const url=root+(params.size?'?'+params:'');
      history.replaceState({...history.state,collectionView:{...filter,shown}},'',url);
    }
  });
  function update(shown) {
    toggle.textContent=filter.format||'筛选';
    toggle.setAttribute('aria-label',filter.format?'筛选下载格式，当前 '+filter.format:'筛选');
    for (const button of buttons) {
      const active=button.dataset.clMode===filter.mode;
      button.setAttribute('aria-pressed',String(active));
      if (active) {
        const strip=button.parentElement;
        strip.scrollLeft=button.offsetLeft-(strip.clientWidth-button.offsetWidth)/2;
      }
    }
    const matches=filterItems(items,filter);
    page.querySelector('.cl-empty').hidden=!!matches.length;
    return display(matches,shown);
  }
  function reset() {
    filter.mode='all'; filter.query=input.value=filter.format='';
    update();
    if (dialog.open) dialog.close(); else input.focus();
  }
  input.addEventListener('input',()=>{ filter.query=input.value; update(); },{signal});
  for (const button of buttons) button.addEventListener('click',()=>{
    filter.mode=button.dataset.clMode;
    filter.format='';
    update();
  },{signal});
  toggle.addEventListener('click',()=>{
    select.value=filter.format;
    dialog.showModal();
  },{signal});
  dialog.querySelector('form').addEventListener('submit',()=>{
    filter.format=select.value;
    if (filter.format) filter.mode='download';
    update();
  },{signal});
  dialog.addEventListener('close',()=>toggle.focus({preventScroll:true}),{signal});
  dialog.addEventListener('keydown',event=>{
    if ((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k') dialog.close();
  },{signal});
  dialog.addEventListener('click',event=>{
    if (event.target===dialog || event.target.closest('[data-cl-close]')) dialog.close();
  },{signal});
  page.querySelector('[data-cl-reset]').addEventListener('click',reset,{signal});
  page.querySelector('[data-cl-clear]').addEventListener('click',reset,{signal});
  signal.addEventListener('abort',()=>dialog.close(),{once:true});
  return update(saved?.shown);
}
export default async function render(page,{hash,params,signal}) {
  page.innerHTML = '<div class="cl-wrap"><p role="status">正在陈列好物…</p></div>';
  const [all, choices] = await Promise.all([collection(), loadItems('/data/x/goods/catalogue.json', signal)]);
  const candidates = new Map(all.filter(row => essentials.includes(row.id) && row.item &&
    (row.mode === 'interest' || row.mode === 'download')).map(row => [row.id,row]));
  const available = choices.filter(choice => candidates.has(choice.id) && typeof choice.reason === 'string');
  const items = (available.length ? available : essentials.map(id => ({id}))).flatMap(choice => {
    const row = candidates.get(choice.id);
    if (!row) return [];
    const item = {...row.item};
    if (row.id === 'scores') item.series = 'AI 观察';
    if (row.id === 'bottle') item.desc = '深色杯身配五色标志，为训练日设计的随行水杯。';
    if (row.id === 'training-pro') item.desc = '记录 120 行成绩，汇总周跑量和个人最好成绩。';
    return [{ ...row, item, summary:item.desc, reason:choice.reason || item.scenario,
      sourceName:choice.source || 'HLGDW 个人工作室', aliases:[item.series,item.scenario,item.spec,choice.reason || ''] }];
  });
  if (signal.aborted) return;
  const id = hash.split('/')[3];
  const row = items.find(r=>r.id===id);
  page.addEventListener('click',event=>{
    const link=event.target.closest('a[data-cl-file]');
    if (!link || event.defaultPrevented) return;
    const selected=items.find(r=>r.id===link.dataset.clFile);
    if (!recordDownload(selected?.item)) toast('已发起下载，本机未能保存这次记录。');
  },{signal});
  if (!id || !row) {
    await list(page,items,signal,params);
    if (signal.aborted) return;
    if (!available.length) {
      const lead = page.querySelector('.cl-lead');
      lead.insertAdjacentHTML('afterend','<p role="status" class="cl-offline">推荐语暂未同步，正在显示基础目录。<button type="button">重试</button></p>');
      page.querySelector('.cl-offline button').addEventListener('click', () => location.reload(), {signal});
    }
    return;
  }
  page.innerHTML=detail(row);
  const copy=page.querySelector('[data-cl-copy]');
  copy.addEventListener('click',()=>copyText(new URL('/'+row.href,location.origin).href,copy),{signal});
}
