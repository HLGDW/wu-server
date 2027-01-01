import { esc, navigateTo, toast, catalogBatches } from '../utils.js';
import { templates,series,formats,byId } from '../press/catalog.js';
import { cityPhotos } from '../data/city-photos.js';
import {
  limits,keys,clean,inks,faces,swatches,createDesign,canExport,capabilities,availableSizes,large,
  readWorks,replaceWorks,saveWork,freshId,makeFile,parseFile,batchRows,clamp,newLayer
} from '../press/model.js';
import { draw,boxes } from '../press/layout.js';
import { loadMark,loadCity,importPhoto,produce,pack,types } from '../press/export.js';

const title = {title:'标题',value:'大字',detail:'正文',note:'署名',rows:'数据'};
const names = { ink:'黑曜',paper:'纸白',slate:'深海',accent:'系列色',auto:'默认',white:'白色',black:'黑色',muted:'次要色',
  display:'Anton',sans:'黑体',serif:'宋体',mono:'等宽',left:'左对齐',center:'居中',right:'右对齐' };
const option = (list,label=k=>names[k]) => list.map(k=>`<option value="${esc(k)}">${esc(label(k))}</option>`).join('');
const importer = '<label class="pr-import">导入工程<input type="file" accept=".hgf,.json,application/json" data-import></label>';
const path = id => '#/studio/templates/'+id;
const dropWork = ({id,updatedAt,...design}) => design;
const dateLabel = s => new Date(s).toLocaleString('zh-CN',{ month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit' });
const clock = () => new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
const setSize = (canvas,d,max) => {
  const [w,h] = formats[d.size], ratio = Math.min(max/Math.max(w,h),1);
  const width = Math.round(w*ratio), height = Math.round(h*ratio);
  if (canvas.width!==width || canvas.height!==height) { canvas.width=width; canvas.height=height; }
};

function shell(active) {
  return `<nav class="pr-nav" aria-label="创作台导航"><a href="#/studio">← 创作台</a>
    <div>${active==='templates'?'':`<a href="#/studio/templates" ${active==='editor'?'data-return-list':''}>${active==='editor'?'返回模板库':'模板库'}</a>`}
      <a href="#/studio/works" ${active==='works'?'aria-current="page"':''}>我的作品</a>
      <a href="#/studio/collection">好物馆</a></div>${active==='templates'?'':importer}</nav>`;
}
function message(e) {
  if (e.name==='AbortError') return '';
  if (e.name==='QuotaExceededError') return '本机存储空间不足，请下载工程备份';
  if (e.name==='SecurityError') return '浏览器未允许本机存储，请下载工程备份';
  if (e instanceof SyntaxError) return '工程文件无法解析，请检查格式';
  return e.message || '操作未完成，请重试';
}
function attachImporter(page,signal) {
  page.querySelector('[data-import]')?.addEventListener('change',async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if (!file) return;
    try {
      if (file.size>2*1024*1024) throw new Error('工程上限为 2 MB');
      const {design,legacy}=await parseFile(await file.text());
      if (signal.aborted) return;
      if (legacy && !confirm('将旧工程的文字和裁剪参数转为新版排版。保留原画幅请用经典创作台打开。继续导入副本？')) return;
      const row=saveWork(design,freshId());
      navigateTo(path(row.template)+'?draft='+row.id);
    } catch (error) { if (!signal.aborted) toast(message(error)); }
  },{signal});
}

async function catalogue(page,works,signal,params) {
  let list,warning='';
  if (works) {
    try { list=readWorks(); } catch (error) { list=[]; warning=message(error); }
  } else {
    // 首行展示不同内容，后续仍按系列顺序排列，便于浏览。
    const lead=['city','pb','l-circuit','h-review','d-launch','duel','w-passport','l-chrono'];
    list=[...lead.map(byId),...templates.filter(t=>!lead.includes(t.id))].map(t=>createDesign(t.id));
  }
  const logo=await loadMark(signal);
  if (signal.aborted) return;
  page.innerHTML=`<section class="pr pr-gallery ${works?'pr-archive':'pr-templates'}">${shell(works?'works':'templates')}
    <header class="pr-head"><h1>${works?'我的作品':'模板库'}</h1>
      <p>${works?'这台设备最多保存 24 份排版。导出 .hgf 可在其他浏览器继续编辑，个人照片请另存。':'用文字、照片或数据制作海报。'}</p></header>
    ${works?'<div class="pr-tools"><a href="#/studio/templates">＋ 新建作品</a><a href="#/studio?tab=drafts">经典版草稿 ↗</a></div>':
      `<div class="pr-tools">
        <label><input type="search" maxlength="40" aria-label="查找模板" placeholder="搜索模板或用途" autocomplete="off"></label>
        <output aria-live="polite"></output>
        <div role="group" aria-label="筛选系列">${['all',...Object.keys(series)].map(s=>`<button data-series="${s}">${series[s]?.[0]||'全部'}</button>`).join('')}</div>
      </div>`}
    <div class="pr-grid" id="pr-grid"></div>
    <div class="pr-empty" hidden>${esc(warning)||(works?'还没有保存的作品。':'没有找到匹配的版式。')}
      ${works?'<a href="#/studio/templates">去选一个模板 →</a>':'<button data-reset>清除筛选</button>'}</div>
    ${works?'':'<button class="pr-more" data-pr-more aria-controls="pr-grid" hidden></button>'}
    <p class="pr-fine">${works?'个人照片只在当前编辑页面的内存中使用，重新打开工程时请重新选取。':'示例仅供排版参考。手机与平板提供基础画幅，大尺寸导出适用于通过能力检测的桌面设备。'}</p>
  </section>`;
  attachImporter(page,signal);
  const grid=page.querySelector('.pr-grid'), empty=page.querySelector('.pr-empty');
  function card(d) {
    const t=byId(d.template), [w,h]=formats[d.size];
    const seriesName=series[t.series][0]+' / '+String(templates.indexOf(t)%8+1).padStart(2,'0');
    return `<article class="pr-card" style="--swatch:${series[t.series][2]}">
      <a href="${path(d.template)}${works?'?draft='+d.id:''}" data-focus-key="press:${d.id||d.template}">
        <figure class="${d.transparent?'pr-alpha':''}"><canvas width="${w/10|0}" height="${h/10|0}" style="aspect-ratio:${w}/${h}" data-art="${list.indexOf(d)}" aria-hidden="true"></canvas>
        ${works&&d.requiresPhoto?'<span>需重选照片</span>':''}</figure>
        <div><strong>${esc(works?d.fields.title||t.name:t.name)}</strong>
        <span>${works?dateLabel(d.updatedAt):seriesName}</span></div>
        ${works?`<small>${esc(t.name)}${t.batch?' · 可批量':''}</small>`:''}
      </a>${works?`<button data-remove="${d.id}" aria-label="删除草稿 ${esc(d.fields.title||t.name)}">删除</button>`:''}</article>`;
  }

  const photos=new Map();
  async function show(canvas) {
    const d=list[Number(canvas.dataset.art)];
    if (d.city && !photos.has(d.city)) photos.set(d.city,loadCity(d.city,signal,'thumb').catch(()=>null));
    const photo=await photos.get(d.city);
    if (signal.aborted || !canvas.isConnected) return;
    setSize(canvas,d,Math.min(680,Math.max(390,canvas.clientHeight*(devicePixelRatio||1))));
    draw(canvas,d,{logo,photo});
  }
  const watcher=new IntersectionObserver(records=>{
    for (const {target,isIntersecting} of records) if (isIntersecting) {
      watcher.unobserve(target); show(target).catch(()=>{target.replaceWith('打开模板查看');});
    }
  },{rootMargin:'180px'});
  signal.addEventListener('abort',()=>{ watcher.disconnect(); photos.clear(); },{once:true});
  function prepare(cards) {
    const immediate=[];
    for (const item of cards) {
      const canvas=item.querySelector('canvas');
      const r=canvas.getBoundingClientRect();
      if (r.height && r.bottom>0 && r.top<innerHeight) immediate.push(show(canvas).catch(()=>canvas.replaceWith('打开模板查看')));
      else watcher.observe(canvas);
    }
    return Promise.all(immediate);
  }
  if (works) {
    grid.innerHTML=list.map(card).join('');
    empty.hidden=!!list.length;
    for (const b of page.querySelectorAll('[data-remove]')) b.addEventListener('click',()=>{
      if (!confirm('删除这份本机排版？已导出的文件不受影响。')) return;
      try {
        replaceWorks(readWorks().filter(r=>r.id!==b.dataset.remove));
        b.closest('article').remove();
        empty.hidden=!!page.querySelector('.pr-card');
        page.querySelector('.pr-tools a').focus();
      } catch (e) { toast(message(e)); }
    },{signal});
    return prepare(grid.children);
  }

  const input=page.querySelector('input[type=search]'), buttons=[...page.querySelectorAll('[data-series]')];
  const previous=history.state?.pressSearch;
  const choice=previous?.series??params.get('series');
  let current=Object.hasOwn(series,choice)?choice:'all';
  input.value=typeof previous?.query==='string'?previous.query.slice(0,40):'';
  const display=catalogBatches({
    grid,more:page.querySelector('[data-pr-more]'),status:page.querySelector('output'),
    step:matchMedia('(max-width:767px)').matches?6:12,unit:'套',signal,card,prepare,
    remember(shown) {
      if (current==='all') params.delete('series'); else params.set('series',current);
      const url='#/studio/templates'+(params.size?'?'+params:'');
      history.replaceState({...history.state,pressSearch:{series:current,query:input.value,shown}},'',url);
    }
  });
  function filter(saved) {
    watcher.disconnect();
    const query=input.value.trim().toLowerCase();
    for (const button of buttons) {
      const selected=current===button.dataset.series;
      button.setAttribute('aria-pressed',String(selected));
      if (selected) {
        const strip=button.parentElement;
        strip.scrollLeft=button.offsetLeft-(strip.clientWidth-button.offsetWidth)/2;
      }
    }
    const matches=list.filter(d=>{
      const t=byId(d.template);
      return (current==='all'||current===t.series)&&
        [t.name,t.id,t.description,...series[t.series].slice(0,2),...Object.values(t.sample)].join(' ').toLowerCase().includes(query);
    });
    empty.hidden=!!matches.length;
    return display(matches,saved);
  }
  input.addEventListener('input',()=>filter(),{signal});
  buttons.forEach(b=>b.addEventListener('click',()=>{ current=b.dataset.series; filter(); },{signal}));
  page.querySelector('[data-reset]').addEventListener('click',()=>{ current='all';input.value='';filter();input.focus(); },{signal});
  return filter(previous?.shown);
}

function propertyPanel() {
  const range=(k,label,min,max)=>`<label>${label}<output data-read="${k}"></output><input type="range" min="${min}" max="${max}" data-range="${k}"></label>`;
  return `<div class="pr-fields">
    <label><span id="pr-caption"></span><textarea id="pr-text" rows="3" spellcheck="false"></textarea></label>
    <p id="pr-limits" class="pr-sub"></p>
    <div class="pr-pair">${[['font','字体',faces],['ink','颜色',inks],['align','对齐',['auto','left','center','right']]].map(([k,n,v])=>`<label>${n}<select data-property="${k}">${option(v)}</select></label>`).join('')}
      <label>行距<select data-property="leading">${option([100,112,125,140,160,180],a=>a+'%')}</select></label></div>
    ${range('scale','文本框大小',40,200)}${range('tracking','字距',-4,16)}
    <div class="pr-pair"><label>水平偏移 %<input data-pos="x" type="number" step="1" min="-90" max="90"></label>
      <label>垂直偏移 %<input data-pos="y" type="number" step="1" min="-85" max="85"></label></div>
    <button data-do="reset-layer">还原此层样式</button>
  </div><div class="pr-background" hidden>
    <label>纸色<select data-bg="palette">${option(swatches)}</select></label>
    <label class="pr-check"><input type="checkbox" data-bg="grid">印刷网格</label>
    <label class="pr-check" id="pr-alpha"><input type="checkbox" data-bg="transparent">透明底 · PNG / WebP</label>
    <label>底图<select id="pr-city"><option value="">纯色背景</option>${option(Object.keys(cityPhotos),k=>cityPhotos[k].title)}</select></label>
    <label class="pr-import pr-file">选择本机照片<input type="file" accept="image/jpeg,image/png,image/webp" id="pr-photo"></label>
    <small>JPG、PNG、WebP，最大 20 MB。照片只在当前页面使用，工程不含照片。</small>
    <button data-do="clear-photo">移除照片</button><button data-do="clear-trace" hidden>移除采样曲线</button>
    <div id="pr-crop">${range('zoom','缩放',100,300)}${range('cx','横向取景',0,100)}${range('cy','纵向取景',0,100)}</div>
    <p id="pr-credit"></p></div>`;
}

function markup(t) {
  return `<section class="pr pr-editor" style="--swatch:${series[t.series][2]}">${shell('editor')}
    <header class="pr-actions"><div><h1>${t.name}</h1><small id="pr-state" role="status">本机编辑</small></div>
      <div>
        <button data-do="undo" title="撤销 Ctrl / ⌘ Z">撤销</button><button data-do="redo">重做</button>
        <button data-do="save">保存</button><button data-do="file" aria-label="下载工程">工程 ↓</button>
        ${t.batch?'<button data-do="batch">批量</button>':''}
        <button class="pr-hot" data-do="export">导出图片</button>
      </div>
    </header>
    <div class="pr-work">
      <aside class="pr-rail"><h2>图层</h2><div class="pr-layers" role="group" aria-label="选择图层"></div>
        <div class="pr-commands"><button data-do="up">上移</button><button data-do="down">下移</button>
          <button data-do="hide">隐藏</button><button data-do="lock">锁定</button></div>
        <label class="pr-check"><input id="pr-guide" type="checkbox">参考线与吸附</label>
        <small>直接拖动文字，或用方向键移动。按住 Alt 可暂时取消吸附。</small>
      </aside>
      <div class="pr-desk"><div class="pr-stage">
        <div class="pr-paper"><canvas tabindex="0" aria-label="作品画布，方向键移动选取的图层" width="400" height="500"></canvas>
          <div class="pr-selection" hidden></div><div class="pr-v" hidden></div><div class="pr-h" hidden></div>
        </div>
      </div><div class="pr-sizes"><label>画幅<select aria-label="画幅" id="pr-size"></select></label>
        <label>格式<select id="pr-format">${option(Object.keys(types),k=>k.toUpperCase())}</select></label></div>
        <p id="pr-status" role="status"></p><a id="pr-again" hidden>重新下载图片</a>
      </div>
      <aside class="pr-props">
        <div class="pr-switch" role="group" aria-label="属性面板"><button data-panel="text">文字</button><button data-panel="photo">背景</button></div>
        ${propertyPanel()}
      </aside>
    </div>
    <div class="pr-batch" hidden>
      <h2>批量排版</h2><p>从表格粘贴数据，每行依次为标题、大字、正文、署名，列间用制表符或英文逗号分开。省略的列沿用当前排版，数据层保持不变。</p>
      <label>批量数据<textarea id="pr-data" rows="4" maxlength="60000" placeholder="短跑组,001,100 M,个人纪念&#10;接力组,002,4 × 100 M,个人纪念"></textarea></label>
      <div id="pr-preview"></div>
      <div><button data-do="run" class="pr-hot">生成 PNG</button><button data-do="stop" hidden>停止</button>
        <span id="pr-progress" role="status"></span></div>
      <div id="pr-files"></div>
    </div>
    <p class="pr-fine">${esc(t.description)}${t.batch?' · 可批量':''}。只保存文字与排版。非本机图片导出时附带摄影署名。<a href="#/studio?tab=drafts">打开经典版草稿 →</a></p>
  </section>`;
}
function saveLink(url,name) {
  const a=document.createElement('a');
  a.href=url; a.download=name; a.textContent=name;
  return a;
}
function editor(page,t,params,signal) {
  let d=createDesign(t.id,params);
  let id=freshId(), restored=false;
  if (params.has('draft')) {
    const row=readWorks().find(r=>r.template===t.id && r.id===params.get('draft'));
    if (!row) throw new Error('这台设备上没有该作品，请从我的作品中重新选择。');
    id=row.id; d=dropWork(row); restored=true;
  }
  page.innerHTML=markup(t);
  attachImporter(page,signal);
  const $=s=>page.querySelector(s), all=s=>[...page.querySelectorAll(s)];
  const on=(el,ev,fn)=>el.addEventListener(ev,fn,{signal});
  const action=k=>$('[data-do="'+k+'"]');
  const canvas=$('canvas'), frame=$('.pr-paper'), select=$('.pr-selection'), area=$('#pr-text'), size=$('#pr-size'), format=$('#pr-format');
  const status=$('#pr-status'), state=$('#pr-state'), undo=[],redo=[],links=new Map();
  let active='title', panel='text', local=null, logo=null, photo=null, photoKey='', pending=0, warning='', notice='';
  let dirty=false, saving, tick=0, typing='', typedAt=0, drag, job, exporting=false, firstSize=true;
  let current=boxes(d);
  const warn=s=>{ warning=s; status.textContent=s; };
  const snapshot=()=>({ design:structuredClone(d), local });
  function remember(group='') {
    const now=performance.now();
    if (!group || group!==typing || now-typedAt>750) {
      undo.push(snapshot());
      if (undo.length>(navigator.deviceMemory>=4?40:20)) undo.shift();
    }
    typing=group; typedAt=now; redo.length=0; notice='';
  }
  function save(force=false) {
    clearTimeout(saving);
    if (!dirty&&!force) return true;
    try {
      saveWork(d,id);
      dirty=false;
      state.textContent='已存于本机 · '+clock();
      return true;
    } catch (e) {
      state.textContent='暂未保存';
      warn(message(e)+'。可下载 .hgf 工程备份。');
      return false;
    }
  }
  function changes(refresh=true) {
    dirty=true; clearTimeout(saving);
    state.textContent='正在编辑';
    saving=setTimeout(()=>save(),600);
    if (refresh) controls();
    action('undo').disabled=!undo.length;
    action('redo').disabled=!redo.length;
    schedule();
  }
  function redraw() {
    tick=0;
    if (signal.aborted || !logo) return;
    if (!batch.hidden && !job && !files.children.length) sampleBatch();
    const assets={logo,photo:d.requiresPhoto ? local : photoKey===d.city ? photo : null};
    const info=draw(canvas,d,assets);
    current=info.positions;
    const b=current[active];
    select.hidden=panel!=='text' || !d.layers[active].visible || !d.fields[active];
    select.classList.toggle('pr-locked',d.layers[active].locked);
    Object.assign(select.style,{left:b.x+'%',top:b.y+'%',width:b.w+'%',height:b.h+'%'});
    const secondary=info.warnings.length?'「'+info.warnings.map(k=>title[k]).join('、')+'」字号偏小或折行较多，请缩短文字。':'';
    status.textContent=warning || (d.requiresPhoto&&!local ? '此工程需要重新选择本机照片。请打开背景面板。' :
      d.transparent&&format.value==='jpg' ? 'JPG 不支持透明，将使用纸色铺底。' : notice || secondary || (d.requiresPhoto?'本机照片不会随草稿保存。':''));
  }
  function schedule() { if (!tick) tick=requestAnimationFrame(redraw); }
  async function updatePhoto() {
    if (photoKey===d.city && (photo || !d.city)) return;
    const n=++pending;
    photo=null; photoKey=d.city; warning='';
    try {
      const img=await loadCity(d.city,signal,'src');
      if (signal.aborted || n!==pending) return;
      photo=img;
      schedule();
    } catch (e) { if (!signal.aborted && n===pending) warn(message(e)); }
  }
  function updateSize() {
    const [w,h]=formats[d.size];
    frame.style.setProperty('--ratio',String(w/h));
    frame.style.aspectRatio=w+'/'+h;
    frame.classList.toggle('pr-alpha',d.transparent);
    setSize(canvas,d,capabilities().desktop?1200:840);
    size.value=d.size;
  }
  function choices() {
    const list=availableSizes(t.id);
    if (!list.includes(d.size)) {
      d.size=list[0];
      if (restored && firstSize) notice='当前设备仅支持基础画幅，已打开预览副本，原草稿保留。';
      if (restored) { id=freshId(); restored=false; }
    }
    firstSize=false;
    size.innerHTML=option(list,k=>{ const [w,h,n]=formats[k];return n+' · '+w+' × '+h; });
    updateSize(); schedule();
  }
  function controls() {
    const l=d.layers[active];
    for (const b of all('[data-panel]')) b.setAttribute('aria-pressed',String(b.dataset.panel===panel));
    $('.pr-fields').hidden=panel!=='text'; $('.pr-background').hidden=panel!=='photo';
    const rail=$('.pr-layers');
    for (const k of [...d.order].reverse()) {
      let button=rail.querySelector('[data-layer="'+k+'"]');
      if (!button) {
        button=document.createElement('button'); button.dataset.layer=k;
        on(button,'click',()=>{ panel='text';active=k;typing='';controls();schedule();button.focus({preventScroll:true}); });
      }
      button.textContent=title[k]+(d.layers[k].locked?' · 锁':'')+(d.layers[k].visible?'':' · 隐');
      button.setAttribute('aria-pressed',String(k===active));
      rail.append(button);
    }
    action('hide').textContent=l.visible?'隐藏':'显示';
    action('lock').textContent=l.locked?'解锁':'锁定';
    action('up').disabled=l.locked || d.order.at(-1)===active;
    action('down').disabled=l.locked || d.order[0]===active;
    action('hide').disabled=l.locked;
    action('undo').disabled=!undo.length;
    action('redo').disabled=!redo.length;
    $('#pr-guide').checked=d.guides;
    $('#pr-caption').textContent=title[active]+(l.locked?' · 已锁定':'');
    area.value=d.fields[active];
    $('#pr-limits').textContent=active==='rows'?'分号分行，竖线分列，最多 8 行':'最多 '+limits[active]+' 字';
    for (const el of all('.pr-fields :is(input,select,textarea,button)')) el.disabled=l.locked;
    for (const el of all('[data-property]')) el.value=l[el.dataset.property];
    for (const el of all('[data-pos]')) el.value=l[el.dataset.pos];
    for (const el of all('[data-bg]')) {
      if (el.type==='checkbox') el.checked=d[el.dataset.bg];
      else el.value=d[el.dataset.bg];
    }
    $('#pr-alpha').hidden=t.id!=='d-sticker';
    $('#pr-city').value=d.city;
    action('clear-trace').hidden=!d.trace;
    action('clear-photo').hidden=$('#pr-crop').hidden=!d.city&&!d.requiresPhoto;
    const credit=cityPhotos[d.city];
    $('#pr-credit').innerHTML=credit?`<a href="${esc(credit.url)}" target="_blank" rel="noopener noreferrer">${esc(credit.author)} ↗</a>　<a href="${esc(credit.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(credit.license)}</a>`:'';
    for (const el of all('[data-range]')) {
      const key=el.dataset.range;
      el.value=key==='cx'?d.crop.x:key==='cy'?d.crop.y:key==='zoom'?d.crop.zoom:l[key];
      $('[data-read="'+key+'"]').textContent=el.value+'%';
    }
    updateSize();
  }
  function restore(from,to) {
    if (!from.length) return;
    to.push(snapshot());
    const previous=from.pop();
    d=previous.design; local=previous.local; typing=''; warning='';
    choices(); updatePhoto(); changes();
  }
  function move(x,y) {
    const l=d.layers[active];
    l.x=clamp(Math.round(x),-90,90); l.y=clamp(Math.round(y),-85,85);
    for (const el of all('[data-pos]')) el.value=l[el.dataset.pos];
    changes(false);
  }
  function editText(e) {
    if (e.isComposing || area.value===d.fields[active]) return;
    remember('input'+active);
    const value=clean(active,area.value);
    if (area.value!==value) { area.value=value; notice='已按版式字数或行数上限截取。'; }
    d.fields[active]=value;
    changes(false);
  }
  on(area,'input',editText);
  on(area,'compositionend',editText);
  on(size,'change',()=>{
    if (!canExport(size.value)) { choices(); return; }
    remember(); d.size=size.value; changes();
  });
  on(format,'change',schedule);
  on($('#pr-guide'),'change',e=>{ remember(); d.guides=e.target.checked; changes(false); });
  for (const el of all('[data-property]')) on(el,'change',()=>{
    const k=el.dataset.property; remember(); d.layers[active][k]=k==='leading'?Number(el.value):el.value; changes(false);
  });
  for (const el of all('[data-pos]')) on(el,'change',()=>{
    const k=el.dataset.pos;
    remember(); el.value=clamp(Math.round(Number(el.value)),Number(el.min),Number(el.max)); d.layers[active][k]=Number(el.value); changes(false);
  });
  for (const el of all('[data-range]')) on(el,'input',()=>{
    const k=el.dataset.range, val=Number(el.value);
    remember(k+active);
    if (['cx','cy','zoom'].includes(k)) d.crop[k==='zoom'?k:k.slice(1)]=val;
    else d.layers[active][k]=val;
    $('[data-read="'+k+'"]').textContent=el.value+'%'; changes(false);
  });
  for (const el of all('[data-panel]')) on(el,'click',()=>{
    panel=el.dataset.panel; controls(); schedule();
  });
  function changePhoto(city='',image=null,transparent=false) {
    // 一次仅保留一张本机原图，替换和清除旧图后可撤销排版，旧照片需要重选。
    remember();
    if (local && local!==image) for (const row of [...undo,...redo]) row.local=null;
    d.city=city; d.requiresPhoto=Boolean(image); local=image;
    d.transparent=transparent;
    d.crop={x:50,y:50,zoom:100}; warning='';
    updatePhoto(); changes();
  }
  on($('#pr-city'),'change',e=>changePhoto(e.target.value));
  on($('#pr-photo'),'change',async e=>{
    const file=e.target.files[0];e.target.value='';
    if (!file) return;
    try { const image=await importPhoto(file,signal); if (!signal.aborted) changePhoto('',image); }
    catch (error) { if (!signal.aborted) toast(message(error)); }
  });
  for (const el of all('[data-bg]')) on(el,'change',()=>{
    const k=el.dataset.bg;
    if (k==='transparent' && el.checked) { changePhoto('',null,true); return; }
    remember(); d[k]=el.type==='checkbox'?el.checked:el.value; changes(false);
  });

  // 命中测试、键盘与指针共用百分比坐标。仅在文字命中时接管画布拖动。
  on(canvas,'pointerdown',e=>{
    if (drag || !e.isPrimary || e.button!==0) return;
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*100/r.width, y=(e.clientY-r.top)*100/r.height;
    const k=[...d.order].reverse().find(k=>{
      const b=current[k];
      return d.layers[k].visible&&d.fields[k]&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h;
    });
    if (!k) return;
    panel='text'; active=k; typing=''; controls(); schedule(); canvas.focus({preventScroll:true});
    if (d.layers[k].locked) return;
    const layer=d.layers[k];
    drag={ pointer:e.pointerId, r, x:e.clientX, y:e.clientY, bx:layer.x, by:layer.y, box:current[k], moved:false };
    canvas.setPointerCapture(e.pointerId);
  });
  function snap(delta,axis,dim,length,guide,off) {
    guide.hidden=true;
    if (!d.guides || off) return delta;
    const b=drag.box;
    const targets=[50,6,94];
    for (const k of d.order) if (k!==active && d.layers[k].visible && d.fields[k]) {
      const r=current[k];
      targets.push(r[axis],r[axis]+r[dim]);
    }
    let best=6*100/length, shift=0, at=null;
    for (const p of targets) for (const ratio of [0,.5,1]) {
      const diff=p-(b[axis]+delta+b[dim]*ratio);
      if (Math.abs(diff)<best) { best=Math.abs(diff); shift=diff; at=p; }
    }
    if (at!==null) { guide.hidden=false; guide.style[axis==='x'?'left':'top']=at+'%'; }
    return delta+shift;
  }
  on(canvas,'pointermove',e=>{
    if (drag?.pointer!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if (!drag.moved && Math.max(Math.abs(dx),Math.abs(dy))<3) return;
    if (!drag.moved) { remember(); drag.moved=true; }
    const {width:w,height:h}=drag.r;
    move(drag.bx+snap(dx*100/w,'x','w',w,$('.pr-v'),e.altKey),drag.by+snap(dy*100/h,'y','h',h,$('.pr-h'),e.altKey));
  });
  function drop() { drag=null; $('.pr-v').hidden=$('.pr-h').hidden=true; }
  for (const ev of ['pointerup','pointercancel','lostpointercapture']) on(canvas,ev,drop);
  on(canvas,'keydown',e=>{
    if (e.key==='Escape') { drop(); canvas.blur(); return; }
    if (d.layers[active].locked || panel!=='text') return;
    const vector={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if (!vector) return;
    e.preventDefault(); remember('nudge'+active);
    const l=d.layers[active],n=e.shiftKey?5:1;
    move(l.x+vector[0]*n,l.y+vector[1]*n);
  });
  on(document,'keydown',e=>{
    if (e.defaultPrevented || e.isComposing || !(e.metaKey||e.ctrlKey) || e.altKey || !page.contains(document.activeElement)) return;
    const k=e.key.toLowerCase();
    if (!['s','z','y'].includes(k)) return;
    e.preventDefault();
    if (k==='s') save(true);
    else if (k==='y'||e.shiftKey) restore(redo,undo);
    else restore(undo,redo);
  });
  function objectLink(blob,name,key) {
    if (links.has(key)) URL.revokeObjectURL(links.get(key));
    const url=URL.createObjectURL(blob);
    links.set(key,url);
    return saveLink(url,name);
  }
  function downloadProject() {
    const file=new Blob([makeFile(d)],{type:'application/json'});
    objectLink(file,'hlgdw-'+t.id+'.hgf','project').click();
    toast('工程已生成，个人照片请另存');
  }
  async function output() {
    if (exporting) return;
    if (!canExport(d.size)) { choices(); toast('设备已变化，请确认当前画幅后再导出'); return; }
    if (large.includes(d.size)) {
      if (!save(true)) return;
      const [w,h]=formats[d.size];
      if (!confirm('将生成 '+w+' × '+h+' 图片。需要较多内存，请保留当前标签页并确认继续。')) return;
      if (d.size==='wall-8k' && !confirm('8K 单层画布约占 127 MiB，编码和校验还会额外占用内存。继续 8K 导出？')) return;
    }
    exporting=true; warning='';
    const f=format.value, s=d.size;
    action('export').disabled=true; action('export').textContent='正在生成';
    $('#pr-again').hidden=true;
    try {
      const blob=await produce(d,{format:f,local,signal,confirmed:true});
      if (signal.aborted) return;
      const link=objectLink(blob,'hlgdw-'+t.id+'-'+s+'.'+f,'image');
      const again=$('#pr-again');
      again.href=link.href; again.download=link.download; again.hidden=false;
      const [w,h]=formats[s];
      notice='已生成 '+w+' × '+h+' · '+Math.ceil(blob.size/1024)+' KB';
      link.click(); schedule();
    } catch (e) { if (!signal.aborted) warn(message(e)); }
    finally { exporting=false; action('export').disabled=false; action('export').textContent='导出图片'; }
  }

  const batch=$('.pr-batch'), batchData=$('#pr-data'), progress=$('#pr-progress'), files=$('#pr-files');
  const formatBatch=()=>batchRows(batchData.value,capabilities().desktop?50:20);
  const itemDesign=(base,fields)=>({ ...base,fields:{...base.fields,...fields} });
  function sampleBatch() {
    const preview=$('#pr-preview');
    preview.replaceChildren();
    try {
      const rows=formatBatch(), good=rows.filter(r=>!r.error);
      progress.textContent=rows.length?'可生成 '+good.length+' 张，错误 '+(rows.length-good.length)+' 行':'首列必填。桌面单批 50 行，移动设备 20 行。';
      for (const row of good.slice(0,3)) {
        const stage=document.createElement('canvas');
        const doc=itemDesign(d,row.fields);
        setSize(stage,doc,360);
        draw(stage,doc,{logo,photo:d.requiresPhoto?local:photo});
        preview.append(stage);
      }
    } catch (e) { progress.textContent=message(e); }
  }
  function batchReset() {
    files.replaceChildren();
    for (const [key,url] of links) if (key.startsWith('item-')) { URL.revokeObjectURL(url); links.delete(key); }
  }
  async function generateBatch() {
    if (job || !batchData.value.trim()) { progress.textContent='请先输入表格数据'; return; }
    if (large.includes(d.size)) { progress.textContent='批量排版只支持基础画幅，请切换尺寸。'; return; }
    if (d.requiresPhoto&&!local) { progress.textContent='请先重新选择本机原图。'; return; }
    job=new AbortController();
    action('run').disabled=true; action('stop').hidden=false; batchData.disabled=true;
    const base=structuredClone(d), image=local, made=[];
    let bytes=0;
    try {
      const rows=formatBatch();
      batchReset();
      for (const row of rows) {
        if (job.signal.aborted) break;
        progress.textContent='正在生成 '+row.index+' / '+rows.length;
        try {
          if (row.error) throw new Error(row.error);
          const doc=itemDesign(base,row.fields);
          const blob=await produce(doc,{local:image,signal:job.signal});
          if (job.signal.aborted) break;
          const name='hlgdw-'+t.id+'-'+String(row.index).padStart(2,'0')+'.png';
          bytes+=blob.size;
          made.push({name,blob});
          files.append(objectLink(blob,name,'item-'+row.index));
          if (bytes>96*1024*1024) break;
        } catch (e) {
          if (job.signal.aborted) break;
          const err=document.createElement('span'); err.textContent='第 '+row.index+' 行 · '+message(e); files.append(err);
        }
      }
      if (made.length && !job.signal.aborted) {
        const zip=await pack(made,job.signal);
        if (!job.signal.aborted) {
          const a=objectLink(zip,'hlgdw-'+t.id+'.zip','item-all'); a.textContent='打包下载 ZIP · '+made.length+' 张'; files.prepend(a);
        }
      }
      progress.textContent=(job.signal.aborted?'已停止 · ':bytes>96*1024*1024?'达到内存保护上限，已停止 · ':'')+'已生成 '+made.length+' / '+rows.length+' 张';
    } catch (e) { progress.textContent=job.signal.aborted?'已停止':message(e); }
    finally { job=null; action('run').disabled=false; action('stop').hidden=true; batchData.disabled=false; }
  }
  on(batchData,'input',sampleBatch);
  for (const b of all('[data-do]')) on(b,'click',()=>{
    const what=b.dataset.do;
    switch(what) {
      case 'save': save(true); break;
      case 'file': downloadProject(); break;
      case 'export': output(); break;
      case 'undo': restore(undo,redo); break;
      case 'redo': restore(redo,undo); break;
      case 'clear-photo': changePhoto(); break;
      case 'clear-trace': remember(); delete d.trace; changes(); break;
      case 'batch':
        batch.hidden=!batch.hidden; b.setAttribute('aria-expanded',String(!batch.hidden));
        if (!batch.hidden) { sampleBatch();batchData.focus(); }
        break;
      case 'run': generateBatch(); break;
      case 'stop': job?.abort(); break;
      case 'reset-layer': remember(); d.layers[active]=newLayer(); changes(); break;
      case 'hide': remember(); d.layers[active].visible=!d.layers[active].visible; changes(); break;
      case 'lock': remember(); d.layers[active].locked=!d.layers[active].locked; changes(); break;
      case 'up': case 'down': {
        const at=d.order.indexOf(active), next=at+(what==='up'?1:-1);
        if (d.layers[d.order[next]]?.locked) { toast('相邻图层已锁定');break; }
        remember(); d.order.splice(at,1); d.order.splice(next,0,active); changes(); break;
      }
    }
  });
  on(window,'pagehide',()=>save());
  on(window,'resize',choices);
  signal.addEventListener('abort',()=>{
    save(); cancelAnimationFrame(tick); job?.abort(); local=photo=null; undo.length=redo.length=0;
    canvas.width=canvas.height=0;
    for (const url of links.values()) URL.revokeObjectURL(url);
    links.clear();
  },{once:true});
  if (d.requiresPhoto) panel='photo';
  if (restored) state.textContent='已打开本机排版';
  choices(); controls();
  return Promise.all([loadMark(signal).then(art=>{
    if (signal.aborted) return;
    logo=art; redraw();
  }),updatePhoto()]);
}

export default async function press(page,{hash,key,params,signal}) {
  const [,tab,id]=(key||hash.slice(2)).split('/');
  try {
    if (!id) return await catalogue(page,tab==='works',signal,params);
    const t=byId(id);
    if (!t) throw new Error('未找到这套模板，请在模板库中重新选择。');
    await editor(page,t,params,signal);
  } catch (e) {
    if (signal.aborted) return;
    page.innerHTML=`<section class="pr"><h1>创作台</h1><p class="pr-empty">${esc(message(e))}</p>
      <a href="#/studio/templates">返回模板库 →</a></section>`;
  }
}
