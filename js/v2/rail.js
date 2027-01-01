import { esc } from '../utils.js';

export const labels = { brand: '品牌', ai: 'AI', track: '田径', editorial: '创意', studio: '工作室' };
export const catalogPath = '/data/v2/posters/posters.json';
const DAY = 86400000;
const PERIOD = 6000;
const initial = {
  type:'brand', slug:'signal', layout:'seal', title:'CURRENT', zh:'原点', glyph:'HLGDW V2',
  number:1, href:'#now', label:'阅读今日版'
};
const layouts = new Set(['seal','column','duo','align','split','press','cover','bleed','folio','spread','stack','trace','type']);
const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const number = n => String(n).padStart(2, '0');
const displayName = p => p.type === 'brand' ? '品牌 · ' + p.zh : p.zh;

// All schedule decisions use the same instant in Shanghai, even abroad.
export function statusOf(item, time = Date.now()) {
  const start = Date.parse(item.start);
  const end = item.end == null ? Infinity : Date.parse(item.end);
  if (item.draft || !Number.isFinite(start) || !(end > start)) return 'draft';
  if (time < start) return 'scheduled';
  return time < end ? 'live' : 'archived';
}

export function schedule(catalog, time = Date.now()) {
  const day = Math.floor((time - Date.parse(catalog.epoch + 'T00:00:00+08:00')) / DAY);
  const week = Math.floor(day / 7);
  const live = catalog.items.filter(item => statusOf(item, time) === 'live');
  const pick = (type, slot) => {
    const rows = live.filter(row => row.type === type);
    const high = Math.max(...rows.map(row => row.priority ?? 50));
    const pool = rows.filter(row => (row.priority ?? 50) === high);
    return pool[(slot % pool.length + pool.length) % pool.length];
  };
  return [pick('brand',day) || initial, pick('ai',week), pick('track',week),
    pick('editorial',week), pick('studio',week)].filter(Boolean);
}

export async function readCatalog(signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once:true });
  const timeout = setTimeout(cancel, 6500);
  try {
    const response = await fetch(catalogPath, { signal:controller.signal, cache:'no-cache' });
    if (!response.ok) throw new Error('海报目录未载入');
    const catalog = await response.json();
    const seen = new Set();
    if (!Number.isFinite(Date.parse(catalog.epoch + 'T00:00:00+08:00'))) throw new Error('排期无效');
    catalog.items = catalog.items.filter(p => {
      if (!p || typeof p.type !== 'string' || !Object.hasOwn(labels,p.type) || !layouts.has(p.layout) ||
        typeof p.slug !== 'string' || !validSlug.test(p.slug) || seen.has(p.slug) ||
        typeof p.href !== 'string' || !/^(?:#now|#\/[a-z0-9/-]+)$/.test(p.href) || !Number.isInteger(p.number) ||
        ![p.title,p.zh,p.glyph,p.label].every(v => typeof v === 'string' && v.trim() && v.length <= 80) ||
        p.photo && (typeof p.photo !== 'string' || !validSlug.test(p.photo) || !Object.hasOwn(catalog.photographs ?? {}, p.photo)) ||
        p.priority != null && (!Number.isInteger(p.priority) || p.priority < 0 || p.priority > 100) ||
        statusOf(p) === 'draft') return false;
      seen.add(p.slug);
      return true;
    });
    if (!catalog.items.length) throw new Error('无可用海报');
    return catalog;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}

const mark = '<img width="1521" height="534" class="cr-logo" alt="HLGDW" src="/assets/hlgdw-logo.svg" fetchpriority="high">';
export function composition(p, { hero = false, print = false } = {}) {
  const brand = p.type === 'brand';
  const heading = hero ? 'h1' : 'strong';
  const title = brand ? ['BEYOND','THE FINISH.'] : p.title.split('|');
  const zh = brand ? '终点之外，世界才刚刚开始。' : p.zh;
  const art = p.photo
    ? '<img class="cr-photo" width="1600" height="1000" src="/assets/cities/' + esc(p.photo) + (print ? '' : hero ? '-md' : '-sm') + '.webp" alt="" ' +
      (hero || print ? 'loading="eager"' : 'loading="lazy"') + '>'
    : '';
  const logo = print ? mark.replace('.svg','.png') : mark;
  const edition = brand ? (hero ? p.zh : p.title) : labels[p.type] + '  /  ' + number(p.number);
  return '<div class="cr-art cr-' + esc(p.layout) + ' cr-' + p.type + '" data-slug="' + esc(p.slug) + '">' +
    art + '<div class="cr-print">' +
      (brand ? '' : '<span class="cr-glyph" aria-hidden="true">' + esc(p.glyph) + '</span>') +
      logo + '<div class="cr-copy">' +
      '<' + heading + ' class="cr-title">' + title.map(line => '<span>' + esc(line) + '</span>').join(' ') + '</' + heading + '>' +
      '<p class="cr-sub">' + esc(zh) + '</p></div>' +
      '<span class="cr-credit">' + (hero ? 'HLGDW X' : brand ? 'V2' : 'HLGDW') + ' &nbsp;/&nbsp; ' + esc(edition) + '</span>' +
    '</div></div>';
}

function waitForArt(slot) {
  return Promise.all([...slot.querySelectorAll('img')].map(async img => {
    try { await img.decode(); }
    catch {
      if (img.classList.contains('cr-photo')) img.remove();
      else if (img.getAttribute('src')?.endsWith('.svg')) img.src = '/assets/hlgdw-logo.png';
    }
  }));
}

// Two public entry points, available even if the poster schedule fails to load.
const features = [
  ['0.005 s', '巴黎百米 · 决胜十米', '#/trace/paris?at=90m'],
  ['$5,576,000', 'DeepSeek 的训练账本', '#/trace/deepseek']
];

function bindLaunch(el, signal) {
  const range = el.querySelector('#xLaunchRange');
  const link = el.querySelector('#xLaunchOpen');
  const change = el.querySelector('#xLaunchSwitch');
  const rail = el.querySelector('.cr-stage');
  let active = 0;
  function select(i) {
    active = i;
    const [readout,title,url] = features[active];
    const next = features[1-i][1];
    link.href = url;
    link.querySelector('strong').textContent = readout;
    link.querySelector('span').textContent = title;
    link.setAttribute('aria-label', '进入 TRACE · ' + title);
    change.textContent = '切换专题 ⇄';
    change.title = next;
    change.setAttribute('aria-label','切换至 ' + next);
    range.setAttribute('aria-label', '向右拨动进入 ' + title);
  }
  select(history.state?.xFeature === 1 ? 1 : 0);
  function fade() {
    const value = range.valueAsNumber / 100;
    range.setAttribute('aria-valuetext', value >= .7 ? '松开进入专题' : '向右拨动或按回车进入专题');
    rail.style.opacity = String(1 - value * .6);
  }
  function reset() {
    range.value = '0';
    rail.style.removeProperty('opacity');
    range.setAttribute('aria-valuetext','向右拨动或按回车进入专题');
  }
  function enter() {
    reset();
    // Follow the same link as a tap so the site's history restores this control.
    link.focus({preventScroll:true});
    link.click();
  }
  reset();
  range.addEventListener('input',fade,{signal});
  // Native range controls fire 'change' on every arrow press. Only spring back
  // on a short pointer stroke, so keyboard users can progress across the ruler.
  let dragging = false;
  range.addEventListener('pointerdown',()=> { dragging = true; },{signal});
  range.addEventListener('change',()=> {
    if (range.valueAsNumber >= 70) enter();
    else if (dragging) reset();
    dragging = false;
  },{signal});
  range.addEventListener('blur', reset, {signal});
  range.addEventListener('pointercancel',reset,{signal});
  range.addEventListener('keydown', e => {
    dragging = false;
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      enter();
    } else if (e.key === 'Escape') reset();
    else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      range.valueAsNumber += ['ArrowLeft','ArrowDown'].includes(e.key) ? -10 : 10;
      fade();
      if (range.valueAsNumber >= 70) enter();
    }
  },{signal});
  change.addEventListener('click',() => {
    reset();
    select(1-active);
    history.replaceState({...history.state,xFeature:active}, '');
  },{signal});
}

export async function mountRail(el, { signal }) {
  if (signal.aborted) return;
  el.setAttribute('role','region');
  el.setAttribute('aria-roledescription','轮播');
  el.setAttribute('aria-label','HLGDW 首页海报');
  el.tabIndex = 0;
  el.innerHTML = '<div class="cr-stage" role="group" aria-roledescription="幻灯片">' +
    composition(initial,{hero:true}) + '</div>' +
    '<div class="cr-actions"><a class="cr-cta" href="#now">阅读今日版</a>' +
    '<a class="cr-info" href="#/studio/posters">海报馆 ↗</a></div>' +
    '<div class="cr-tools" hidden><button type="button" class="cr-toggle"></button>' +
    '<button type="button" class="cr-skip" data-step="-1" aria-label="上一张">←</button>' +
    '<div class="cr-dots"></div>' +
    '<button type="button" class="cr-skip" data-step="1" aria-label="下一张">→</button></div>' +
    '<span class="sr-only" aria-live="polite" aria-atomic="true"></span>' +
    '<section class="x-launch" aria-label="TRACE 互动专题">' +
      '<a id="xLaunchOpen" aria-live="polite"><b lang="en">TRACE</b><strong></strong><span></span></a>' +
      '<label class="x-runner"><input type="range" id="xLaunchRange" min="0" max="100" value="0" step="1"><span>向右拨动进入 ↗</span></label>' +
      '<button id="xLaunchSwitch" type="button"></button>' +
    '</section>';
  bindLaunch(el, signal);
  const find = key => el.querySelector(key);
  const stage = find('.cr-stage');
  const cta = find('.cr-cta');
  const info = find('.cr-info');
  const tools = find('.cr-tools');
  const toggle = find('.cr-toggle');
  const dots = find('.cr-dots');
  const announce = find('[aria-live]');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const listen = (node, event, fn, opts = {}) => node.addEventListener(event, fn, { ...opts, signal });
  let catalog;
  try { catalog = await readCatalog(signal); }
  catch { return; }
  if (signal.aborted) return;
  let visible = !('IntersectionObserver' in window);
  let focused = el.contains(document.activeElement);
  let paused = reduced.matches;
  let ready = false;
  let blurred = false;
  let index = 0;
  let selection = [];
  let timer, boundary, preload, tick, token = 0;
  let remaining = PERIOD, began = 0;
  // Pause the same interval for background tabs and off-screen slides.
  function suspend() {
    if (timer !== undefined) {
      remaining = Math.max(0, remaining - (performance.now() - began));
      clearTimeout(timer);
      timer = undefined;
    }
    stage.classList.add('cr-paused');
    tick?.pause();
  }
  function resume() {
    const label = paused ? '继续轮播' : '暂停轮播';
    toggle.textContent = paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label',label);
    toggle.title = label;
    if (signal.aborted || selection.length < 2 || !ready || paused || focused ||
      !visible || blurred || document.hidden) { suspend(); return; }
    if (timer !== undefined) return;
    began = performance.now();
    timer = setTimeout(() => advance(index + 1, false), remaining);
    stage.classList.remove('cr-paused');
    tick?.play();
  }
  function restart() {
    suspend();
    remaining = PERIOD;
    tick?.cancel();
    tick = null;
    const line = dots.children[index]?.firstElementChild;
    if (line && !paused && !reduced.matches && line.animate) {
      tick = line.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:PERIOD,fill:'both'});
      tick.pause();
    }
  }
  function advance(target, manual = true) {
    if (manual) paused = true;
    index = (target + selection.length) % selection.length;
    const item = selection[index];
    const current = ++token;
    ready = false;
    restart();
    resume();
    stage.setAttribute('aria-label','第 ' + (index+1) + ' 张，共 ' + selection.length + ' 张');
    if (stage.firstElementChild?.dataset.slug !== item.slug) {
      stage.innerHTML = composition(item,{hero:true});
    }
    cta.href = item.href;
    cta.textContent = item.label;
    info.href = '#/studio/posters?p=' + item.slug;
    info.setAttribute('aria-label','查看海报 · ' + displayName(item));
    [...dots.children].forEach((dot,i) => {
      if (i === index) dot.setAttribute('aria-current','true');
      else dot.removeAttribute('aria-current');
    });
    if (manual) announce.textContent = stage.getAttribute('aria-label') + '，' + displayName(item);
    waitForArt(stage).then(() => {
      if (current !== token || signal.aborted) return;
      ready = true;
      resume();
      const next = selection[(index+1)%selection.length];
      if (!next.photo || paused || !visible || navigator.connection?.saveData) return;
      preload = new Image();
      preload.fetchPriority = 'low';
      preload.src = '/assets/cities/' + next.photo + '-md.webp';
    });
  }
  function refresh() {
    const time = Date.now();
    const oldFocus = [...dots.children].indexOf(document.activeElement);
    const next = schedule(catalog,time);
    if (selection.map(p=>p.slug).join() !== next.map(p=>p.slug).join()) {
      selection = next;
      tools.hidden = selection.length < 2;
      dots.innerHTML = selection.map((item,i) => '<button type="button" data-slide="' + i +
        '" aria-label="第 ' + (i+1) + ' 张，' + esc(displayName(item)) + '"><i></i></button>').join('');
      advance(0,false);
      if (oldFocus >= 0) dots.children[Math.min(oldFocus,next.length-1)]?.focus({preventScroll:true});
    }
    const midnight = DAY - ((time + 8*3600000) % DAY);
    const windows = catalog.items.flatMap(p => [Date.parse(p.start),Date.parse(p.end)]).filter(n => n > time);
    clearTimeout(boundary);
    boundary = setTimeout(refresh, Math.min(midnight, ...windows.map(n=>n-time)) + 50);
  }
  listen(toggle, 'click', () => {
    paused = !paused;
    if (!paused) { focused = false; restart(); }
    resume();
  });
  listen(tools,'click', event => {
    const button = event.target.closest('button');
    if (button?.hasAttribute('data-slide')) advance(Number(button.dataset.slide));
    if (button?.hasAttribute('data-step')) advance(index + Number(button.dataset.step));
  });
  listen(el,'keydown',event => {
    if (event.target.closest('.x-launch')) return;
    const to = { ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:selection.length-1 };
    if (!Object.hasOwn(to,event.key) || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    advance(to[event.key]);
  });
  let touch;
  listen(stage,'pointerdown',e => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    touch = {x:e.clientX, y:e.clientY, id:e.pointerId, time:e.timeStamp};
  });
  listen(stage,'pointercancel',() => { touch = null; });
  listen(stage,'pointerup',e => {
    if (!touch || e.pointerId !== touch.id) return;
    const dx = e.clientX-touch.x;
    const dt = Math.max(1, e.timeStamp-touch.time);
    if (Math.abs(dx) > Math.abs(e.clientY-touch.y)*1.4 &&
      (Math.abs(dx)>=40 || Math.abs(dx)>16 && Math.abs(dx)/dt>.3)) advance(index + (dx < 0 ? 1 : -1));
    touch = null;
  });
  listen(el,'focusin',() => { focused = true; resume(); });
  listen(el,'focusout',e => { focused = el.contains(e.relatedTarget); resume(); });
  listen(window,'blur',() => { blurred = true; resume(); });
  listen(window,'focus',() => { blurred = false; resume(); });
  listen(document,'visibilitychange',() => { if (!document.hidden) refresh(); resume(); });
  listen(reduced,'change',() => { if (reduced.matches) paused = true; restart(); resume(); });
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    visible = entries.at(-1).intersectionRatio >= .2;
    resume();
  }, {threshold:[0,.2]}) : null;
  observer?.observe(el);
  signal.addEventListener('abort',() => {
    suspend();
    clearTimeout(boundary);
    tick?.cancel();
    observer?.disconnect();
    preload = null;
  },{once:true});
  refresh();
}
