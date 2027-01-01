import { composition, labels, readCatalog, schedule, statusOf } from './rail.js';
import { copyText, esc } from '../utils.js';

const route = '#/studio/posters';
const count = n => String(n).padStart(2,'0');
const modes = { current:'正在放映', collection:'馆藏', scheduled:'即将上线', archived:'已归档' };
const format = { wide:'横版', tall:'竖版' };
const dimensions = { wide:'2560 × 1440', tall:'1080 × 1920' };
const date = value => new Date(Date.parse(value) + 8 * 3600000).toISOString().slice(0,10);

function posterInfo(p, catalog) {
  const photo = catalog.photographs?.[p.photo];
  const origin = (text,url) => /^https:\/\/[^/]/.test(url ?? '')
    ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + ' ↗</a>'
    : esc(text);
  return '<p class="pg-meta">排印与商标　HLGDW<br>英文字体　Anton · OFL 1.1' +
    (photo ? '<br>城市配图　' + esc(photo.title) + '<br>摄影　' + origin(photo.author,photo.url) + '<br>许可　' + origin(photo.license,photo.licenseUrl) : '') + '</p>';
}

function posterTitle(p) {
  return p.type === 'brand' ? p.zh : p.title.replace('|',' ');
}
function posterDescription(p) {
  return p.type === 'brand' ? '终点之外，世界才刚刚开始。' : p.zh;
}

export default async function render(view, { params,signal }) {
  let catalog;
  try { catalog = await readCatalog(signal); }
  catch {
    if (signal.aborted) return;
    view.innerHTML = '<section class="pg"><h1>海报馆</h1><p role="status">暂时未能载入海报目录，请检查网络。</p>' +
      '<button class="btn ghost">重新载入</button> <a href="#/goods">回好物与探索</a></section>';
    view.querySelector('button').addEventListener('click',() => render(view,{params,signal}),{once:true,signal});
    return;
  }
  if (signal.aborted) return;
  view.addEventListener('error', event => {
    const img = event.target;
    if (img.matches?.('.cr-photo')) img.remove();
    else if (img.matches?.('.cr-logo[src$=".svg"]')) img.src = '/assets/hlgdw-logo.png';
  }, {capture:true, signal});
  const time = Date.now();
  const live = schedule(catalog,time);
  const lookup = new Map(catalog.items.map(p => [p.slug,p]));
  const type = Object.hasOwn(labels,params.get('type')) ? params.get('type') : '';
  const mode = Object.hasOwn(modes,params.get('status')) ? params.get('status') : '';
  const size = params.get('size') === 'tall' ? 'tall' : 'wide';
  const slug = params.get('p');
  const current = lookup.get(slug);
  const state = item => statusOf(item,time) === 'live'
    ? live.includes(item) ? 'current' : 'collection'
    : statusOf(item,time);
  // Show the five different subjects first. Keep the full archive stable within a theme.
  const lineup = live.filter(p => lookup.has(p.slug));
  const archive = catalog.items.filter(p => !lineup.includes(p));
  const decks = Object.keys(labels).map(kind => archive.filter(p => p.type === kind));
  const mixed = Array.from({length:Math.max(...decks.map(deck => deck.length))},
    (_,i) => decks.map(deck => deck[i]).filter(Boolean)).flat();
  const visible = (type ? catalog.items : [...lineup, ...mixed])
    .filter(p => (!type || type === p.type) && (!mode || mode === state(p)));
  let shown = Math.min(Math.max(Math.floor(+params.get('n') || 12),12),visible.length);
  const link = changes => {
    const query = new URLSearchParams();
    for (const [key,value] of Object.entries({type,status:mode,n:shown > 12 ? shown : null,...changes})) {
      if (value) query.set(key,value);
    }
    return route + (query.size ? '?' + query : '');
  };
  const galleryLink = '<a class="pg-back" data-return-list href="' + esc(link({})) + '">← 海报馆</a>';
  if (slug && !current) {
    view.innerHTML = '<section class="pg">' + galleryLink + '<h1>未找到这张海报</h1><p>请返回海报馆，按主题选择其他作品。</p></section>';
    return;
  }
  if (current) {
    const p = current;
    const currentIndex = visible.indexOf(p);
    const series = currentIndex >= 0 ? visible : catalog.items;
    const i = series.indexOf(p);
    const adjacent = delta => link({ p:series[(i + delta + series.length) % series.length].slug, size:size === 'wide' ? null : size });
    const download = variant => '/assets/v2/posters/prints/' + p.slug + '-' + variant + '.png';
    const save = variant => '<a class="pg-save" href="' + download(variant) + '" download="HLGDW-' +
      p.slug + '-' + variant + '.png">下载' + format[variant] + '<span>PNG　' + dimensions[variant] + '</span></a>';
    view.innerHTML = '<article class="pg pg-detail">' + galleryLink +
      '<div class="pg-body"><div class="pg-picture"><div class="pg-preview" data-size="' + size + '">' +
        composition(p) + '</div><div class="pg-switch" aria-label="切换预览方向" role="group">' +
        Object.entries(format).map(([k,name]) => '<button data-size="' + k + '" aria-pressed="' + (size === k) + '">' + name + '</button>').join('') +
      '</div></div><section class="pg-notes"><p class="pg-code">' + labels[p.type] + '　/　' + count(p.number) + '　·　' + modes[state(p)] +
      '</p><h1>' + esc(posterTitle(p)) + '</h1><p>' + esc(posterDescription(p)) + '</p>' +
      '<div class="pg-files">' + (p.print ? save('wide') + save('tall') : '<button class="pg-print">打印当前版式</button>') + '</div>' +
      '<div class="pg-links"><button class="pg-copy">复制链接</button><a href="' + esc(p.href) + '">' + esc(p.label) + ' ↗</a></div>' +
      posterInfo(p,catalog) + '<p class="pg-date">收录于 ' + date(p.start) + (p.end ? '　·　' + date(p.end) + ' 归档' : '') + '</p>' +
      '</section></div>' + (series.length > 1 ? '<nav class="pg-neighbors" aria-label="继续浏览海报"><a href="' + esc(adjacent(-1)) +
       '">← 上一张</a><span>' + count(i+1) + ' / ' + count(series.length) + '</span><a href="' + esc(adjacent(1)) + '">下一张 →</a></nav>' : '') + '</article>';
    const preview = view.querySelector('.pg-preview');
    const options = view.querySelectorAll('.pg-switch button');
    for (const btn of options) btn.addEventListener('click',() => {
      preview.dataset.size = btn.dataset.size;
      for (const opt of options) opt.setAttribute('aria-pressed',String(opt === btn));
      for (const a of view.querySelectorAll('.pg-neighbors a')) {
        const [base,query] = a.hash.split('?');
        const parts = new URLSearchParams(query);
        if (btn.dataset.size === 'wide') parts.delete('size');
        else parts.set('size','tall');
        a.hash = base + '?' + parts;
      }
    }, {signal});
    view.querySelector('.pg-copy').addEventListener('click',event => {
      const query = new URLSearchParams({p:p.slug});
      if (preview.dataset.size === 'tall') query.set('size','tall');
      copyText(new URL('/' + route + '?' + query,location.origin).href,event.currentTarget);
    },{signal});
    view.querySelector('.pg-print')?.addEventListener('click',() => window.print(),{signal});
    return;
  }

  const filters = (caption,rows,field,value) => '<nav class="pg-tabs" aria-label="' + caption + '">' +
    Object.entries(rows).map(([key,text]) => '<a href="' + esc(link({[field]:key,n:null})) + '"' +
      (key === value ? ' aria-current="true"' : '') + '>' + text + '</a>').join('') + '</nav>';
  const card = p => '<a class="pg-card" id="poster-' + p.slug + '" href="' + esc(link({p:p.slug})) +
    '"><div class="pg-cover" aria-hidden="true">' + composition(p) + '</div><div><h2>' + esc(posterTitle(p)) +
    '</h2><span>' + labels[p.type] + '　/　' + count(p.number) + '</span></div>' +
    (state(p) === 'current' ? '<small>正在放映</small>' : '') + '</a>';
  view.innerHTML = '<section class="pg pg-archive"><div class="pg-head"><h1>海报馆</h1>' +
    '<a href="#/today/plate">日刊版画 ↗</a></div>' +
    '<p>品牌首图每日轮换，AI 和田径专题每周换展。</p>' +
    '<div class="pg-filters">' + filters('海报主题',{'':'全部',...labels},'type',type) +
      filters('放映状态',{'':'不限',...Object.fromEntries(Object.entries(modes).filter(([key]) => key === mode ||
        (key !== 'collection' && catalog.items.some(p => state(p) === key))))},'status',mode) + '</div>' +
    (visible.length ? '<p class="pg-count">共 ' + visible.length + ' 张</p><div class="pg-grid">' +
      visible.slice(0,shown).map(card).join('') + '</div>' +
      (shown < visible.length ? '<a class="pg-more" href="' + esc(link({n:shown+12})) + '">显示更多　' + shown + ' / ' + visible.length + '</a>' : '')
      : '<p class="pg-empty">这个分类暂时没有海报。 <a href="' + route + '">查看全部</a></p>') + '</section>';
  const more = view.querySelector('.pg-more');
  more?.addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    const grid = view.querySelector('.pg-grid');
    const last = shown;
    shown = Math.min(shown + 12,visible.length);
    history.replaceState({...history.state},'',link({}));
    grid.insertAdjacentHTML('beforeend',visible.slice(last,shown).map(card).join(''));
    for (let i = 0; i < last; i++) grid.children[i].href = link({p:visible[i].slug});
    if (shown >= visible.length) more.remove();
    else {
      more.href = link({n:shown+12});
      more.textContent = '显示更多　' + shown + ' / ' + visible.length;
    }
    grid.children[last].focus({preventScroll:true});
    if (!event.detail) grid.children[last].scrollIntoView({block:'nearest'});
  },{signal});
}
