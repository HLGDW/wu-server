import { collection, groups, filterItems, root, recordDownload } from '../collection.js';
import { formats, byId } from '../press/catalog.js';
import { esc, copyText, toast, catalogBatches } from '../utils.js';

const compactGroups = { all:'全部',download:'下载',press:'模板',tool:'计算',online:'套组',interest:'概念' };
const titleFor = row => row.mode === 'interest' ? '概念 · 不售卖' : groups[row.mode];
const save = row => `<button type="button" class="save-item" data-save="${esc(row.item?.href || row.target)}"
  data-kind="${esc(row.kind)}" data-title="${esc(row.title)}">收藏</button>`;
const action = row => `<a class="cl-action" href="${esc(row.target)}"
  ${row.mode === 'download' ? `download data-cl-file="${esc(row.id)}"` : ''}>${esc(row.action)} ↗</a>`;
const metricList = stats => `<dl>${stats.map(([key,value]) =>
  `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;

function cover(row, large = false) {
  let content;
  if (row.mode === 'press') {
    content = `<canvas data-cl-poster="${esc(row.source)}" role="img" aria-label="${esc(row.title)}版式预览"></canvas>`;
  } else if (row.mode === 'tool') {
    content = `<span class="cl-instrument" data-cl-device="${esc(row.source)}">
      <small>LAB &nbsp; / &nbsp; ${esc(row.source.toUpperCase())}</small><strong>${esc(row.title)}</strong>
      <span>${esc(row.summary)}</span></span>`;
  } else if (row.item.art === 'tool') {
    content = `<span class="cl-instrument cl-kit"><small>OFFLINE &nbsp; / &nbsp; ZIP</small>
      <strong>${esc(row.id.toUpperCase())}</strong><span>${esc(row.item.previewRows[0])}</span></span>`;
  } else {
    const src = large && row.item.photo?.hero ? '/' + row.item.photo.hero : row.image;
    content = `<img src="${esc(src)}" width="480" height="360" alt="${esc(row.item.photo?.alt || '')}"
      decoding="async"${large ? '' : ' loading="lazy"'}>`;
  }
  return `<span class="cl-art cl-${row.mode}" data-cl-source="${esc(row.source)}">${content}</span>`;
}
function card(row) {
  const tag = ['download','press'].includes(row.mode) ? ' · ' + row.tag : '';
  return `<article class="cl-entry">
    <a class="cl-preview" href="${esc(row.href)}">${cover(row)}
      <h2>${esc(row.title)}</h2><span class="cl-meta">${esc(titleFor(row) + tag)}</span></a>
  </article>`;
}

// Previews read the same layouts and default component values as their editors.
// Do not create thumbnails, load hi-res originals or initialize unrelated tools.
function makePainter(signal) {
  let press, devices;
  const photos = new Map();
  const loadPress = async () => {
    const [{ draw },{ createDesign },{ loadCity, loadMark }] = await Promise.all([
      import('../press/layout.js'), import('../press/model.js'), import('../press/export.js')
    ]);
    return { draw, createDesign, loadCity, logo:await loadMark(signal) };
  };
  async function poster(canvas) {
    const artist = await (press ??= loadPress());
    if (signal.aborted || !canvas.isConnected) return;
    const design = artist.createDesign(canvas.dataset.clPoster);
    const [w,h] = formats[design.size];
    if (design.city && !photos.has(design.city)) {
      photos.set(design.city,artist.loadCity(design.city,signal,'thumb').catch(()=>null));
    }
    const photo = await photos.get(design.city);
    if (signal.aborted || !canvas.isConnected) return;
    const side = canvas.closest('.cl-focus') ? 960 : 460;
    canvas.width = Math.round(side * w / Math.max(w,h));
    canvas.height = Math.round(side * h / Math.max(w,h));
    artist.draw(canvas,design,{logo:artist.logo,photo});
    canvas.dataset.ready = 'true';
  }
  async function tool(el) {
    const [{ devices: instruments,validate },{ metric }] = await (devices ??=
      Promise.all([import('../lab/devices.js'),import('../lab/charts.js')]));
    if (signal.aborted || !el.isConnected) return;
    const dev = instruments.tools[el.dataset.clDevice];
    const metrics = dev.solve(validate(dev,{})).metrics;
    el.querySelector('strong').textContent = metric(metrics[0]);
    el.querySelector('span').textContent = '默认示例 · ' + metrics[0][0];
    const details = el.closest('.cl-focus')?.querySelector('[data-cl-sample]');
    if (details) {
      details.innerHTML = '<h2>默认输入下的读数</h2>' +
        metricList(metrics.map(m=>[m[0],metric(m)])) + `<p>${esc(dev.formula)}</p>`;
    }
  }
  return async node => {
    const work = [];
    for (const el of node.querySelectorAll('[data-cl-poster], [data-cl-device]')) {
      work.push((el.matches('canvas') ? poster(el) : tool(el)).catch(() => {
        if (!signal.aborted) el.replaceWith('预览暂不可用，可直接打开');
      }));
    }
    await Promise.all(work);
  };
}

function detail(row) {
  const t = row.mode === 'press' ? byId(row.source) : null;
  const facts = t ? metricList(t.sizes.map(k => {
    const [w,h,tag] = formats[k];
    return [tag, w + ' × ' + h];
  })) : row.mode === 'tool' ? '<section data-cl-sample></section>' :
    metricList([['系列',row.item.series],['规格',row.item.spec],['获取方式',row.item.price]]);
  const note = row.mode === 'interest' ? '概念设计，仅展示方案，不售卖。' :
    t ? '版式使用示例内容，请在创作台核对文字、成绩与图片后导出。' :
    row.mode === 'tool' ? '示例为计算值。请在实验室输入自己的参数，查看假设与公式。' :
    row.item.licenseNote || '使用前请在原好物页查看内容说明与授权范围。';
  return `<div class="cl-wrap"><nav class="cl-back"><a href="${root}" data-return-list>← 返回好物馆</a>
    <a href="#/credits">来源与许可 ↗</a></nav>
    <div class="cl-focus"><div>${cover(row,true)}
      ${row.item?.photo ? `<small>摄影 · ${esc(row.item.photo.author)} / ${esc(row.item.photo.license)}</small>` : ''}</div>
      <div><p class="cl-kicker">${esc(titleFor(row))} &nbsp; / &nbsp; ${esc(row.tag)}</p>
      <h1>${esc(row.title)}</h1><p>${esc(row.summary)}</p><div class="cl-buttons">
      ${action(row)}${save(row)}<button type="button" data-cl-copy>复制链接</button></div>
      ${facts}<p>${esc(note)}</p>
      ${row.item && row.mode !== 'interest' ? `<a class="cl-more" href="${esc(row.item.href)}">原好物页与使用说明 ↗</a>` : ''}</div></div></div>`;
}

function list(page, items, signal, paint, params) {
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
    <nav class="cl-back"><a href="#/store">经典好物与多件对比 ↗</a><a href="#/credits">来源与许可 ↗</a></nav></div>`;
  const input=page.querySelector('[data-cl-query]'), select=page.querySelector('[data-cl-format]');
  const dialog=page.querySelector('dialog'), toggle=page.querySelector('[data-cl-filter]');
  const buttons=[...page.querySelectorAll('[data-cl-mode]')];
  input.value=filter.query;
  const display=catalogBatches({
    grid:page.querySelector('.cl-grid'),more:page.querySelector('[data-cl-more]'),status:page.querySelector('[data-cl-count]'),
    step:matchMedia('(max-width:767px)').matches?8:12,unit:'件',signal,card,
    prepare:cards=>Promise.all(cards.map(paint)),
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
  const items = await collection();
  if (signal.aborted) return;
  const id = hash.split('/')[3];
  const row = items.find(r=>r.id===id);
  const paint=makePainter(signal);
  page.addEventListener('click',event=>{
    const link=event.target.closest('a[data-cl-file]');
    if (!link || event.defaultPrevented) return;
    const selected=items.find(r=>r.id===link.dataset.clFile);
    if (!recordDownload(selected?.item)) toast('已发起下载，本机未能保存这次记录。');
  },{signal});
  if (!id) return list(page,items,signal,paint,params);
  if (!row) {
    page.innerHTML=`<div class="error-state"><h1>这件好物没有收录</h1><a href="${root}">返回好物馆</a></div>`;
    return;
  }
  page.innerHTML=detail(row);
  const copy=page.querySelector('[data-cl-copy]');
  copy.addEventListener('click',()=>copyText(new URL('/'+row.href,location.origin).href,copy),{signal});
  await paint(page);
}
