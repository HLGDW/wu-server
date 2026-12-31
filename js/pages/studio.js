import { esc, toast, navigateTo, storageGet } from '../utils.js';
import {
  sizes, themes, templates, works, limits, initialCrop, allowedSize, fieldText,
  getTemplate, initialState, cityState, fromFields
} from '../studio/registry.js';
import {
  listDrafts, readDesign, portableDesign, saveDraft, createId, deleteDraft,
  savePhoto, loadPhoto, removePhoto, remember
} from '../studio/drafts.js';

const tabs = { templates: '经典模板', drafts: '旧版草稿', tools: '工具', labs: '实验室' };
const tools = [
  ['pace','节奏卡','把成绩、训练与收藏放在一张卡片里。'],
  ['pb','个人最佳','记录比赛时间、风速与场地。'],
  ['bib','号码布','带上名字和号码，做一张自己的号码布。'],
  ['training','训练日','查看训练周报与成绩趋势。'],
  ['tools','田径工具箱','配速、距离和分段计算。'],
  ['ai-assistant','AI 决策台','比较模型和每次任务的成本。']
];
const labs = [
  ['race-lab','第九道','回放百米对决，定格冠军冲线的瞬间。'],
  ['track-lab','经典百米实验室','用苏炳添的分段节奏进行跨场次模拟。'],
  ['reaction','起跑反应','测一测看到信号后的反应时间。'],
  ['labs','未来实验室','浏览全部实验项目和工具，选择想体验的下一项。']
];
const labels = { title: '标题', value: '主数字或短句', detail: '说明', note: '备注与出处' };
const options = entries => Object.entries(entries).map(([k,v]) =>
  '<option value="' + esc(k) + '">' + esc(v) + '</option>').join('');
const picker = (label, id, entries) => '<label>' + label + '<select id="' + id + '">' + options(entries) + '</select></label>';
const cityModule = () => import('../city/index.js').then(m => m.cities).catch(() => []);
const renderModule = () => import('../studio/renderer.js');
const artFont = () => document.fonts.load('400 80px Anton').catch(() => []);
const openDraft = row => '#/studio/' + row.template + '?draft=' + row.id;

function cards() {
  // 前两行覆盖全部分类，将其余实景封面留到滚动时再加载。
  const featured = new Set(['duel','city','brand','pb','training','weekly','ai-model','ai-compare']);
  const ordered = [...templates].sort((a,b) => featured.has(b.id) - featured.has(a.id));
  return '<div class="st-filters" role="group" aria-label="选择模板分类">' +
    ['全部',...new Set(templates.map(t => t.category))].map((name,i) =>
      '<button aria-pressed="' + !i + '" data-category="' + name + '">' + name + '</button>').join('') +
    '</div><div class="st-grid">' + ordered.map(t => `
      <a class="st-tile" data-category-name="${t.category}" href="#/studio/${t.id}" data-focus-key="studio:${t.id}">
        <figure><canvas width="360" height="480" data-template="${t.id}" aria-hidden="true"></canvas></figure>
        <strong>${t.name}</strong><span>${t.description}</span>
      </a>`).join('') + '</div>';
}
async function gallery(page, signal) {
  const buttons = page.querySelectorAll('[data-category]');
  function filter(category) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.category === category));
    for (const tile of page.querySelectorAll('.st-tile')) {
      tile.hidden = category !== '全部' && tile.dataset.categoryName !== category;
    }
  }
  if (templates.some(t => t.category === history.state?.studioCategory)) filter(history.state.studioCategory);
  for (const button of buttons) button.addEventListener('click', () => {
    const studioCategory = button.dataset.category;
    filter(studioCategory);
    history.replaceState({...history.state,studioCategory},'');
  }, {signal});
  const { loadArt, render } = await renderModule();
  if (signal.aborted) return;
  const [logo] = await Promise.all([loadArt('/assets/hlgdw-logo.svg').catch(() => null),artFont()]);
  if (signal.aborted) return;
  async function preview(canvas) {
    let state = initialState(canvas.dataset.template);
    let photo, credit;
    if (state.template === 'city' || state.city) {
      const cities = await cityModule();
      const city = state.template === 'city' ? cities[0] : cities.find(c => c.slug === state.city);
      if (city) {
        if (state.template === 'city') state = cityState(city);
        photo = await loadArt('/' + (city.photo.thumb || city.photo.src).replace(/^\//,'')).catch(() => null);
        credit = photo ? city.photo : null;
      }
    }
    if (signal.aborted) return;
    state.size = 'ig-portrait';
    const height = Math.min(840, Math.max(480, Math.ceil(canvas.clientHeight * devicePixelRatio / 4) * 4));
    render(canvas, state, {logo, photo, credit}, height);
  }
  const fill = canvas => preview(canvas).catch(() => { canvas.hidden = true; });
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      io.unobserve(e.target);
      fill(e.target);
    }
  }, {rootMargin:'120px'});
  signal.addEventListener('abort', () => io.disconnect(), {once:true});
  const visible = [];
  for (const canvas of page.querySelectorAll('[data-template]')) {
    const rect = canvas.getBoundingClientRect();
    if (rect.height && rect.bottom > 0 && rect.top < innerHeight) visible.push(fill(canvas));
    else io.observe(canvas);
  }
  await Promise.all(visible);
}
function draftsPanel(page, signal) {
  const area = page.querySelector('#st-panel');
  function update() {
    const rows = listDrafts();
    area.innerHTML = rows.length ? `<p class="st-hint">只在此浏览器保存。导出 JSON 备份排版，照片另存。</p>` +
      rows.map(row => `<div class="st-row">
        <a href="${openDraft(row)}"><strong>${esc(row.fields.title || getTemplate(row.template).name)}</strong>
          <span>${getTemplate(row.template).name} · ${esc(new Date(row.updatedAt).toLocaleString('zh-CN'))}</span></a>
        <button type="button" data-remove="${row.id}">删除</button></div>`).join('') :
      '<p class="st-hint">还没有草稿。开始编辑后，作品会保存在这台设备上。</p><a class="btn ghost" href="#/studio">挑选模板</a>';
  }
  update();
  area.addEventListener('click', async event => {
    const button = event.target.closest('[data-remove]');
    if (!button || !confirm('删除这份本机草稿和它的照片？')) return;
    try { await deleteDraft(button.dataset.remove); toast('草稿已删除'); }
    catch { toast('删除不完整，请检查浏览器的存储权限'); }
    update();
    (area.querySelector('button,a') || page.querySelector('h1')).focus();
  }, {signal});
}

function index(page, tab, signal) {
  const rows = tab === 'labs' ? [...labs,...tools] : tools;
  const links = rows.map(([id,title,detail]) => `<div class="st-row"><a href="#/${id}"><strong>${title}</strong><span>${detail}</span></a></div>`).join('');
  page.innerHTML = `<section class="st">
    <div class="st-bar"><h1>创作台<span lang="en">Studio</span></h1>
      <a class="st-quiet" href="#/store/mark-8k">下载黑曜 8K 壁纸</a></div>
    <div class="st-press">
      <div class="st-press-copy">
        <p>HLGDW　/　V1</p>
        <h2 lang="en">STUDIO<br>PRESS<span>.</span></h2>
        <p>把一场比赛、一页手记或一座城市，<br>印成自己的作品。</p>
        <div><a href="#/studio/templates" class="st-press-start">浏览 40 套模板 ↗</a>
          <a href="#/studio/works">我的作品</a><a href="#/studio/collection">好物馆</a></div>
      </div>
      <a class="st-press-shot" href="#/studio/templates/city?city=berlin&amp;title=柏林&amp;value=BERLIN&amp;detail=黄昏的天际线&amp;note=德国" aria-label="用柏林实景制作城市海报">
        <img src="/assets/cities/berlin-md.webp" alt="柏林电视塔与暮色中的城市剪影" width="800" height="1200">
        <span>W　/　BERLIN</span><small>© Morgane Le Breton · Unsplash</small>
      </a>
    </div>
    <nav class="st-tabs" aria-label="创作台栏目">${Object.entries(tabs).map(([k,name]) =>
      '<a href="' + (k === 'labs' ? '#/studio/labs' : '#/studio?tab=' + k) + '"' + (k === tab ? ' aria-current="page"' : '') + '>' + name + '</a>').join('')}</nav>
    <div id="st-panel">${tab === 'templates' ? cards() : tab === 'drafts' ? '' : links}</div>
  </section>`;
  if (tab === 'drafts') draftsPanel(page,signal);
  if (tab === 'templates') return gallery(page,signal);
}

async function seed(template, params, cities) {
  const id = template.id;
  let state = initialState(id);
  const draft = params.get('draft');
  if (draft) {
    const item = listDrafts().find(r => r.id === draft && r.template === id);
    if (!item) throw new Error('本机没有这份草稿，可能已经删除。');
    return { state: readDesign(item,true), draft };
  }
  if (id === 'city') {
    const slug = params.get('city');
    const city = slug ? cities.find(c => c.slug === slug) : cities[0];
    if (slug && !city) throw new Error('没有找到这座城市的可用作品。');
    if (city) state = cityState(city, params.get('work'));
  }
  if (id === 'duel' && params.has('time')) {
    const { duelCard } = await import('../race/compare.js');
    const data = duelCard(params);
    if (!data) throw new Error('对决参数不完整，请回到第九道重新生成。');
    const backdrop = params.get('vs') === 'su' ? 'tokyo' : params.get('vs') === 'ghost' ? '' : 'berlin';
    return { state: fromFields({...state,city:backdrop},data,'race') };
  }
  if (id === 'product' && params.has('id')) {
    const { getCatalogue } = await import('../catalogue.js');
    const item = (await getCatalogue()).find(i => i.id === params.get('id'));
    if (!item) throw new Error('好物已下架或链接不正确。');
    state = fromFields(state,{title:item.name, value:item.short || item.series || 'HLGDW',
      detail:item.desc, note:item.mode === 'interest' ? '概念设计 · 未量产' : item.spec || item.price});
  }
  const fields = Object.fromEntries(Object.keys(limits).filter(k => params.has(k)).map(k => [k,params.get(k)]));
  return { state: Object.keys(fields).length ? fromFields({ ...state, city:id === 'city' ? state.city : '' },fields) : state };
}

async function localData(id) {
  if (id === 'annual') {
    const {annualFields} = await import('../space/annual.js');
    const fields = await annualFields();
    if (!fields) throw new Error('本年还没有可带入的记录');
    return fields;
  }
  if (id === 'pb') {
    const { validatePB } = await import('./pb.js');
    const rows = JSON.parse(storageGet('hlgdw25:pb', '[]'));
    if (!validatePB(rows) || !rows.length) throw new Error('请先去个人最佳记录成绩');
    const last = rows.sort((a,b) => b.date.localeCompare(a.date))[0];
    const best = rows.filter(r => r.distance === last.distance && r.timing === last.timing).sort((a,b) => a.cs-b.cs)[0];
    return { title: best.distance + ' 米个人最佳', value: (best.cs / 100).toFixed(2) + ' s',
      detail: best.date + ' · ' + (best.timing === 'auto' ? '电子计时' : '手计时'), note: '本机记录 · 含所有风速' };
  }
  const {getTraining, weeklyTraining} = await import('../training-log.js');
  const week = weeklyTraining(getTraining());
  if (!week.days) throw new Error('本周还没有训练记录');
  return { title: '这周的训练', value: week.meters + ' m', detail: week.days + ' 天 · ' + week.sets + ' 组',
    note: week.start + ' — ' + week.end };
}

function editorHTML(t, cities) {
  const city = t.id === 'city' && cities.length;
  const localLabel = {pb:'最近项目的最佳成绩',training:'本周训练量',annual:'年度回顾'}[t.id];
  return `<section class="st st-edit">
    <header class="st-bar">
      <div><a href="#/studio" class="st-quiet">← 全部模板</a><h1>${t.name}</h1></div>
      <div class="st-actions"><button id="st-undo" title="Ctrl / ⌘ Z">撤销</button>
        <button id="st-redo" title="Ctrl / ⌘ Shift Z">重做</button><button id="st-save">存草稿</button></div>
    </header>
    <div class="st-workspace">
      <figure class="st-view">
        <div class="st-mat"><canvas id="st-canvas" aria-label="正在排版" role="img"></canvas></div>
        <figcaption><span id="st-sizeInfo"></span><button id="st-enlarge">放大预览</button></figcaption>
        <div class="st-export">
          <label><span class="sr-only">文件格式</span><select id="st-format">
            <option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WebP</option>
            <option value="json">JSON 排版</option></select></label>
          <button class="btn primary" id="st-export">导出作品</button>
          <button id="st-share" hidden>分享图片</button>
        </div>
        <p role="status" aria-live="polite" class="st-notice" id="st-notice"></p>
      </figure>
      <div class="st-controls">
        <div class="st-pair">${picker('艺术系列','st-theme',themes)}
          ${picker('画幅','st-size',Object.fromEntries(Object.entries(sizes).map(([id,[w,h,label]]) => [id,label+' · '+w+'×'+h])))}</div>
        ${city ? '<div class="st-pair">'+picker('选择城市','st-city',Object.fromEntries(cities.map(c => [c.slug,c.name])))+picker('限定作品','st-work',works)+'</div>' : ''}
        <p class="st-quiet" id="st-source"></p>
        <div class="st-fields">${Object.entries(labels).map(([key,name]) =>
          '<label>' + (key === 'value' && city ? '主标题或号码' : name) +
          '<input type="text" autocomplete="off" data-field="' + key + '" maxlength="' + limits[key] + '"></label>').join('')}</div>
        ${localLabel ? '<button id="st-personal" class="st-quiet">带入本机' + localLabel + '</button>' : ''}
        ${t.id === 'duel' ? '<a class="st-quiet" href="#/race-lab">前往第九道，生成自己的对决数据</a>' : ''}
        ${t.category === '科技' ? `<div class="st-sources">
          <p class="st-quiet">给备注加上来源类型，附上实际来源和日期。</p>
          <div role="group" aria-label="备注来源类型">
            <button data-st-source>第三方榜单</button><button data-st-source>工作室实测</button><button data-st-source>个人点评</button>
          </div></div>` : ''}
        <details id="st-framing"><summary>照片与取景</summary>
          ${city ? '' : picker('城市配图','st-scene',{'':'纯排版', ...Object.fromEntries(cities.map(c => [c.slug,c.name]))})}
          <div class="st-pair"><button id="st-photoOpen">选本机照片</button><button id="st-photoRemove">移除照片</button></div>
          <input type="file" id="st-photo" accept="image/jpeg,image/png,image/webp" hidden>
          ${[['zoom','放大',100,300],['x','横向',0,100],['y','纵向',0,100]].map(([k,label,min,max]) =>
            '<label class="st-slide">' + label + '<input data-crop="' + k + '" type="range" min="' + min + '" max="' + max + '"></label>').join('')}
          <p class="st-quiet">支持 20 MB 内的 JPG、PNG、WebP。照片只保存在本机草稿，分享前请核对画面与使用许可。</p>
        </details>
        <div class="st-pair"><button id="st-import">导入 JSON</button><a href="#/studio?tab=drafts">我的草稿</a></div>
        <input type="file" id="st-json" accept="application/json,.json" hidden>
        <p class="st-quiet" id="st-saveInfo">编辑后自动存入本机。JSON 包含文字和取景参数，不含照片。</p>
        <p class="st-quiet" id="st-budget"></p>
        <p class="st-quiet" id="st-credit"></p>
      </div>
    </div>
    <dialog id="st-large" aria-label="预览作品"><button>关闭预览</button></dialog>
  </section>`;
}

function download(blob,name) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function editor(page, template, params, signal) {
  const [engine, cities] = await Promise.all([renderModule(),cityModule()]);
  const { render, loadArt, localImage, encode, capabilities, sourceLabel } = engine;
  const start = await seed(template,params,cities);
  if (signal.aborted) return;
  page.innerHTML = editorHTML(template,cities);
  const find = selector => page.querySelector(selector);
  const get = id => find('#st-' + id);
  const on = (id,event,fn) => get(id)?.addEventListener(event,fn,{signal});
  const canvas = get('canvas'), notice = get('notice');
  const fields = [...page.querySelectorAll('[data-field]')];
  const sliders = [...page.querySelectorAll('[data-crop]')];
  let history = { past: [], current:start.state, future:[] };
  const id = start.draft || createId();
  let dirty = false, timer, frame, revision = 0, image, imageKey, ready = false, exporting = false;
  let logo, exportLogo, exportPhoto, shareFormat, warned = false;
  const blobs = new Map();
  const used = new Set([start.state.photo].filter(Boolean));
  const message = text => { notice.textContent = text; };
  const report = error => message(error?.message || '无法完成操作，请重试。');
  const recent = listDrafts().find(d => d.template === template.id);
  const status = get('saveInfo');
  if (!start.draft && recent && !params.size) {
    const link = document.createElement('a');
    link.href = openDraft(recent);
    link.className = 'st-quiet';
    link.textContent = '继续上次草稿 · ' + (recent.fields.title || template.name);
    get('source').before(link);
  }

  const currentCity = state => cities.find(c => c.slug === state.city);
  function artwork(state) {
    const credit = !state.photo && image ? currentCity(state)?.photo : null;
    return {logo,photo:image,credit};
  }
  async function asset(path) {
    if (!path || signal.aborted) return null;
    const url = '/' + path.replace(/^\//,'');
    try {
      if (navigator.onLine === false && !await window.caches?.match(url)) return null;
      return await loadArt(url);
    } catch { return null; }
  }
  async function outputArt(art) {
    // 导出或分享时才加载源片。只留最近一张，断网时沿用已解码的预览与矢量标。
    const src = art.credit?.src;
    const [mark, full] = await Promise.all([
      exportLogo || asset('assets/hlgdw-logo.png'),
      src && src === exportPhoto?.src ? exportPhoto.image : asset(src)
    ]);
    if (mark) exportLogo = mark;
    if (full) exportPhoto = {src,image:full};
    return { ...art, logo:mark || art.logo, photo:full || art.photo, frame:full ? art.photo : null };
  }
  function availability() {
    const state = history.current;
    const ok = allowedSize(state.size,capabilities());
    for (const o of get('size').options) o.disabled = !allowedSize(o.value,capabilities());
    get('budget').textContent = !allowedSize('uhd',capabilities())
      ? '4K 请用配置足够的桌面设备导出。' : '4K 为输出尺寸，实际摄影清晰度取决于原图。';
    const photoReady = ready && logo && (!state.photo || image);
    get('export').disabled = exporting || (get('format').value !== 'json' && (!photoReady || !ok));
    get('enlarge').disabled = exporting || !ready;
    const type = get('format').value;
    if (type !== shareFormat) {
      shareFormat = type;
      try {
        get('share').hidden = !navigator.share || !navigator.canShare || type === 'json' ||
          !navigator.canShare({ files: [new File([' '], 'HLGDW.' + type, {type:'image/' + type})] });
      } catch { get('share').hidden = true; }
    }
    get('share').disabled = exporting || !photoReady || !ok;
  }

  function controls(refill) {
    const state = history.current;
    if (refill) {
      for (const node of fields) node.value = state.fields[node.dataset.field];
      for (const node of sliders) node.value = state.crop[node.dataset.crop];
      get('theme').value = state.theme;
      get('size').value = state.size;
      if (get('scene')) get('scene').value = state.city;
      if (get('city')) {
        get('city').value = state.city;
        get('work').value = state.work;
      }
    }
    get('undo').disabled = !history.past.length;
    get('redo').disabled = !history.future.length;
    get('photoRemove').disabled = !state.photo;
    for (const slider of sliders) slider.disabled = !state.photo && !state.city;
    get('sizeInfo').textContent = sizes[state.size].slice(0,2).join(' × ') + ' px';
    get('source').textContent = sourceLabel(state) + (state.pace ? ' · 由 4.0 节奏卡导入，原卡条目随 JSON 保存' : '');
    const city = !state.photo && currentCity(state);
    const credit = get('credit');
    credit.replaceChildren();
    if (city) {
      const link = document.createElement('a');
      link.href = '#/region/' + city.slug;
      link.textContent = city.name + '摄影 · ' + city.photo.author + ' · ' + city.photo.license + ' · 查看原图与许可';
      credit.append(link);
    }
    availability();
  }

  async function preview() {
    const state = history.current;
    const city = currentCity(state);
    const key = state.photo || city?.photo.src || '';
    const version = ++revision;
    if (!logo) return;
    if (key !== imageKey) {
      let art;
      try {
        if (state.photo) art = await localImage(blobs.get(key) || await loadPhoto(key));
        else if (city) art = await asset(city.photo.hero) || await asset(city.photo.thumb);
      } catch { art = null; }
      if (version !== revision || state !== history.current || signal.aborted) { art?.close?.(); return; }
      if (!art && (state.photo || city)) {
        message(state.photo ? '无法打开草稿照片。请重新选图，或移除照片。' : '城市照片不可用，暂以纯排版展示。');
      }
      image?.close?.();
      image = art;
      imageKey = key;
    }
    render(canvas,state,artwork(state));
    ready = true;
    availability();
  }
  function queue(refill = false) {
    ready = false;
    controls(refill);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => { preview().catch(report); });
  }
  function save() {
    clearTimeout(timer);
    try {
      saveDraft(id,history.current);
      dirty = warned = false;
      status.textContent = '草稿已保存到本机 · 导出 JSON 可保留文字与取景，不包含照片。';
      return true;
    } catch (error) {
      status.textContent = error?.name === 'QuotaExceededError' ? '浏览器空间不足，请导出 JSON。' : '未保存，请导出 JSON。' + (error?.message || '');
      if (!warned) toast(status.textContent);
      warned = true;
      return false;
    }
  }
  function changed(refill) {
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(save,650);
    message('');
    status.textContent = '正在保存到本机…';
    queue(refill);
  }
  function change(next,refill = true) {
    history = remember(history, history.current, next);
    changed(refill);
  }
  function travel(back) {
    const from = back ? history.past : history.future;
    if (!from.length) return;
    (back ? history.future : history.past).push(history.current);
    history.current = from.pop();
    changed(true);
  }
  on('undo','click',() => travel(true));
  on('redo','click',() => travel(false));
  on('save','click',() => { if (save()) message('已存入本机草稿'); });
  on('format','change',availability);
  window.addEventListener('resize',availability,{signal});
  window.addEventListener('keydown',e => {
    if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]') || (!e.ctrlKey && !e.metaKey) ||
        e.key.toLowerCase() !== 'z' || !page.contains(document.activeElement)) return;
    e.preventDefault();
    travel(!e.shiftKey);
  },{signal});
  for (const node of fields) {
    node.addEventListener('input',() => {
      change(fromFields(history.current, { [node.dataset.field]:node.value }),false);
    },{signal});
  }
  for (const node of sliders) {
    node.addEventListener('input',() => {
      const state = history.current;
      change({...state,crop:{...state.crop,[node.dataset.crop]:Number(node.value)}},false);
    },{signal});
  }
  for (const key of ['theme','size']) on(key,'change',() => {
    change({...history.current,[key]:get(key).value});
  });
  on('scene','change',() => change({...history.current,city:get('scene').value,photo:null,crop:{...initialCrop}}));
  for (const key of ['city','work']) on(key,'change',() => {
    const city = cities.find(c => c.slug === get('city').value);
    if (city) change(cityState(city,get('work').value));
  });
  on('personal','click',async () => {
    try {
      const data = await localData(template.id);
      if (!signal.aborted) change(fromFields(history.current,data));
    } catch (error) { report(error); }
  });

  for (const button of page.querySelectorAll('[data-st-source]')) {
    button.addEventListener('click', () => {
      const note = history.current.fields.note.replace(/^(第三方榜单|工作室实测|个人点评) · /,'');
      const full = button.textContent + ' · ' + note;
      if (fieldText('note',full) !== full) {
        message('请缩短备注后再添加来源，避免截断日期。');
        return;
      }
      change(fromFields(history.current,{note:full}));
      find('[data-field=note]').focus();
    }, {signal});
  }
  on('photoOpen','click',() => get('photo').click());
  on('photoRemove','click',() => change({...history.current,photo:null,crop:{...initialCrop}}));
  on('photo','change',async e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    get('photoOpen').disabled = true;
    const key = createId();
    try {
      const decoded = await localImage(file);
      if (signal.aborted) { decoded.close?.(); return; }
      const blob = file.slice(0,file.size,file.type);
      let persisted = true;
      try { await savePhoto(key,blob); }
      catch { blobs.set(key,blob); persisted = false; }
      if (signal.aborted) {
        decoded.close?.();
        if (persisted) await removePhoto(key);
        return;
      }
      used.add(key);
      image?.close?.();
      image = decoded;
      imageKey = key;
      change({...history.current,photo:key,crop:{...initialCrop}});
      if (!persisted) message('照片仅本次可用，重开草稿后请重新选图。');
    } catch { message('读取失败。请选 20 MB 内的 JPG、PNG 或 WebP。'); }
    finally { get('photoOpen').disabled = false; }
  });
  on('import','click',() => get('json').click());
  on('json','change',async e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    try {
      if (file.size > 65536) throw new Error('仅支持 64 KB 以内的排版 JSON');
      const obj = JSON.parse(await file.text());
      const incoming = readDesign(obj);
      if (incoming.city && !(await cityModule()).some(c => c.slug === incoming.city)) throw new Error('该城市暂不可用');
      if (signal.aborted || (dirty && !save())) return;
      const newId = createId();
      saveDraft(newId,incoming);
      if (obj.requiresPhoto || obj.photo) alert('排版中有本机照片，请在照片与取景里重新选图。');
      navigateTo(openDraft({...incoming,id:newId}));
    } catch (error) { message(error instanceof SyntaxError ? 'JSON 解析失败，请确认文件完整。' : error.message); }
  });

  on('enlarge','click',() => {
    const dialog = get('large');
    const img = new Image();
    img.alt = canvas.getAttribute('aria-label');
    img.src = canvas.toDataURL();
    dialog.append(img);
    dialog.showModal();
  });
  const dialog = get('large');
  dialog.querySelector('button').addEventListener('click',() => dialog.close(),{signal});
  dialog.addEventListener('close',() => {
    dialog.querySelector('img')?.remove();
    get('enlarge').focus({preventScroll:true});
  },{signal});

  async function output(share) {
    if (exporting || signal.aborted) return;
    const state = history.current;
    const type = get('format').value;
    const name = 'HLGDW-' + state.template + '-' + sizes[state.size].slice(0,2).join('x');
    exporting = true;
    availability();
    message('正在导出…');
    try {
      if (type === 'json') {
        download(new Blob([JSON.stringify(portableDesign(state),null,2)], {type:'application/json'}), name + '.json');
        message('排版已导出，照片未写入文件。');
        return;
      }
      if (!ready || !allowedSize(state.size,capabilities())) throw new Error('请检查照片或换用较小尺寸');
      const art = await outputArt(artwork(state));
      if (signal.aborted || state !== history.current) return;
      const fallback = art.credit && !art.frame ? ' · 原图暂不可用，已使用预览图' : '';
      const blob = await encode(state,art,type);
      if (signal.aborted || state !== history.current) return;
      const ext = blob.type.split('/')[1];
      const filename = name + '.' + ext;
      if (share) {
        const files = [new File([blob],filename,{type:blob.type})];
        if (!navigator.canShare?.({files})) throw new Error('这台设备无法直接分享图片，请导出后发送。');
        await navigator.share({files});
        message('已唤起系统分享' + fallback);
      } else {
        download(blob,filename);
        message((ext !== type ? '浏览器不支持该格式，已改用 ' + ext.toUpperCase() : '已导出 ' + filename) + fallback);
      }
    } catch (error) {
      if (error.name === 'AbortError') message('已取消分享');
      else report(error);
    } finally {
      exporting = false;
      availability();
      if (!signal.aborted) get(share ? 'share' : 'export').focus({preventScroll:true});
    }
  }
  on('export','click',() => output(false));
  on('share','click',() => output(true));

  document.addEventListener('click',event => {
    if (!dirty || event.defaultPrevented || event.button || event.ctrlKey || event.shiftKey ||
        event.altKey || event.metaKey || !event.target.closest('a[href^="#/"],[data-route-back]')) return;
    if (!save() && !confirm('这份排版未能保存。离开会丢失改动，确定离开？')) {
      event.preventDefault();
      event.stopPropagation();
    }
  },{signal,capture:true});
  window.addEventListener('pagehide',() => { if (dirty) save(); },{signal});
  window.addEventListener('beforeunload',event => {
    if (dirty && !save()) { event.preventDefault(); event.returnValue = ''; }
  },{signal});
  signal.addEventListener('abort',() => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (dirty) save();
    image?.close?.();
    const keep = new Set(listDrafts().map(row => row.photo));
    for (const key of used) if (!keep.has(key)) removePhoto(key).catch(() => {});
    canvas.width = canvas.height = 0;
  },{once:true});
  controls(true);
  try {
    [logo] = await Promise.all([loadArt('/assets/hlgdw-logo.svg'),artFont()]);
    if (!signal.aborted) await preview();
  } catch { message('暂时无法载入原标，请联网刷新后重试。'); }
}

export default async function studio(page,{key,params,signal}) {
  const id = key.split('/')[1];
  if (!id || id === 'labs') {
    const tab = id || params.get('tab');
    return index(page,Object.hasOwn(tabs,tab) ? tab : 'templates',signal);
  }
  const t = getTemplate(id);
  try {
    if (!t) throw new Error('这个模板不存在。');
    await editor(page,t,params,signal);
  } catch (error) {
    if (!signal.aborted) page.innerHTML = '<section class="st"><h1>创作台</h1><p class="st-hint">' +
      esc(error.message) + '</p><a class="btn ghost" href="#/studio">返回全部模板</a></section>';
  }
}
