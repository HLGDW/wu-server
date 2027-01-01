import { siteAPI } from './api.js';
import { reducedMotion, syncLayers, toast } from './utils.js';

const primary = [
  ['arena', '竞技场'], ['lab', '实验室'], ['world', '世界'], ['studio', '创作'], ['journal', '期刊']
];
const names = ['Arena', 'Lab', 'World', 'Studio', 'Journal'];

// Both menus expose the same destinations in the same order.
const groups = [
  ['V1', [['v1', '版本导览'], ['arena', '数字竞技场'], ['arena/baton', '接力挑战'],
    ['lab', '工程实验室'], ['lab/chrono', '计时链路'], ['lab/intelligence', '模型图鉴']]],
  ['探索', [['world', '世界地图'], ['studio/templates', '模板库'], ['studio/collection', '全部好物'],
    ['journal', '数字期刊'], ['my', '我的空间'], ['my?tab=tape', '时间胶囊']]],
  ['发现', [
    ['home', '首页'], ['story', '名字的由来'], ['space', '经典版空间'], ['store', '经典好物'],
    ['weekly', '每周发布'], ['region', '经典城市'], ['features', '原创专题'], ['labs', '未来实验室']
  ]],
  ['田径', [
    ['track', '田径频道'], ['race-lab', '第九道'], ['track?tab=athletes', '运动员档案'], ['track-desk', '田径资料台'], ['track-lab', '百米实验室'],
    ['tools', '田径工具箱']
  ]],
  ['训练', [
    ['training', '训练日'], ['reaction', '起跑反应'], ['pace', '节奏卡'], ['pb', '个人成绩'], ['bib', '纪念号码布']
  ]],
  ['AI', [
    ['ai', '模型双榜'], ['ai/real-test', '工程 AI 实测'], ['ai/real-test/blind', '解法盲选'], ['ai-desk', 'AI 动态'], ['ai-assistant', 'AI 决策台'],
    ['workflows', '工作流库'], ['field-notes', '真实踩坑档案']
  ]],
  ['工作室', [
    ['studio', '创作台'], ['notes', '制作手记'], ['contact', '联系反馈'], ['sponsor', '赞助与合作'],
    ['changelog', '更新日志'], ['standards', '内容准则'], ['credits', '来源与许可'], ['privacy', '隐私与数据']
  ]]
];
const sections = {
  'race-lab': 'track', 'track-mode': 'track', athletes: 'track', meets: 'track', features: 'weekly',
  now: 'home', story: 'v1', reaction: 'arena', 'track-lab': 'track', news: 'track', pb: 'track', bib: 'track', tools: 'track',
  training: 'track', pace: 'track', 'track-desk': 'track', 'track-event': 'track', 'field-notes': 'ai',
  'ai-assistant': 'ai', workflows: 'ai', 'ai-desk': 'ai', 'ai-ranking': 'ai',
  poll: 'weekly', discuss: 'weekly', labs: 'store', join: 'contact'
};

let header, menu, burger, drawer, topButton, compact;
let toolButton, toolList, backLink;
let home = true, drawerOrigin, checkStatus;

function setTools(open, restoreFocus = false) {
  if (!toolList) return;
  toolList.hidden = !open;
  toolList.parentElement.classList.toggle('tools-open', open);
  toolButton.setAttribute('aria-expanded', String(open));
  if (open) {
    checkStatus?.();
    toolList.scrollTop = 0;
    toolList.querySelector('a').focus({ preventScroll: true });
  }
  if (restoreFocus) toolButton.focus({ preventScroll: true });
}

function links(items) {
  return items.map(([id, text]) =>
    `<a href="#/${id}" data-r="#/${id}">${text}</a>`
  ).join('');
}

function directory(status) {
  return `<div class="nav-directory">${groups.map(([label, items]) =>
    `<div class="nav-group"><h2>${label}</h2>${links(items)}</div>`
  ).join('')}</div>${status}`;
}

function markCurrent(container, id) {
  for (const link of container.querySelectorAll('a[data-r]')) {
    const match = link.dataset.r === `#/${id}`;
    link.classList.toggle('on', match);
    if (match) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

// Direct deep links have no previous in-site entry. The router uses this
// destination only in that case; the browser owns actual back/forward travel.
function fallback(page, child, section) {
  if (child && ['world', 'arena', 'lab', 'journal', 'studio'].includes(page)) {
    if (location.hash.split('?')[0].split('/').length > 3) {
      if (page === 'journal') return 'journal';
      if (location.hash.startsWith('#/lab/intelligence/models/')) return 'lab/intelligence/models';
      return page + '/' + child;
    }
    return page;
  }
  if (page === 'athletes') return 'track?tab=athletes';
  if (page === 'meets') return 'track?tab=calendar';
  if (page === 'ai' && child === 'real-test' && location.hash.split('?')[0].split('/').length > 3) return 'ai/real-test';
  if (page === 'track' && child === 'event') return 'track-desk?section=events';
  if (page === 'track-desk' && child === 'news') return 'track-desk?section=news';
  if (child && ['store', 'track-desk', 'ai-desk', 'notes', 'region', 'ai', 'studio', 'features'].includes(page)) return page;
  if (page === 'workflows' && location.hash.includes('?')) return 'workflows';
  return page === section ? 'home' : section;
}

// The router replaces #page for each visit. Resolve the live heading when
// activated, without creating an extra fragment or browser history entry.
function skipToContent() {
  const main = document.querySelector('main:not([hidden]), #page.show');
  if (!main) return;
  const heading = main.querySelector('h1');
  const target = heading?.getClientRects().length ? heading : main;
  if (!target.hasAttribute('tabindex')) {
    target.tabIndex = -1;
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
  }
  target.focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: 'instant' });
}

function onScroll() {
  header.classList.toggle('solid', !home || scrollY > 32);
  topButton.classList.toggle('show', scrollY > 600);
}

export function updateNav(target = '#/home') {
  if (!header) return;
  const [page, child] = (target || '#/home').replace(/^#\/?/, '').split(/[/?]/, 2);
  const group = Object.hasOwn(sections, page) ? sections[page] : page;
  const section = ({ track: 'arena', ai: 'lab', store: 'studio', region: 'world', weekly: 'journal', space: 'my' })[group] || group;
  home = section === 'home';
  backLink.hidden = home;
  backLink.href = '#/' + fallback(page, child, group);
  const current = page === 'ai' && child === 'real-test' ? (target === '#/ai/real-test/blind' ? 'ai/real-test/blind' : 'ai/real-test')
    : page === 'track' && child === 'event' ? 'track-desk'
    : groups.some(([, items]) => items.some(([id]) => id === page)) ? page : section;
  markCurrent(menu, section);
  markCurrent(document.getElementById('pocketNav'), section);
  const exact = target.slice(2);
  const active = groups.some(([, items]) => items.some(([id]) => id === exact)) ? exact : current;
  markCurrent(drawer, active);
  markCurrent(toolList, active);
  markCurrent(header.querySelector('.right'), section);
  setTools(false);
  onScroll();
}

export function setDrawer(open) {
  if (!drawer) return;
  const show = Boolean(open && compact.matches);
  if (show === drawer.classList.contains('open')) return;
  if (show) drawerOrigin = document.activeElement;
  const restoreFocus = drawer.contains(document.activeElement) || document.activeElement === burger;
  drawer.classList.toggle('open', show);
  header.classList.toggle('drawer-open', show);
  burger.setAttribute('aria-expanded', String(show));
  burger.setAttribute('aria-label', show ? '关闭菜单' : '打开菜单');
  syncLayers();
  if (show) {
    checkStatus?.();
    drawer.scrollTop = 0;
    drawer.querySelector('a').focus({ preventScroll: true });
  } else if (restoreFocus || !compact.matches) {
    const control = compact.matches ? (drawerOrigin?.closest?.("#pocketNav") ? drawerOrigin : burger) : menu.querySelector('a.on') || header.querySelector('.brand');
    control.focus({ preventScroll: true });
  }
}

function bindStatus() {
  const nodes = document.querySelectorAll('#gToolList .nav-status, #drawer .nav-status');
  let lastCheck = 0;
  let request = 0;
  function show(label, online = false, detail = label) {
    for (const node of nodes) {
      node.classList.toggle('online', online);
      node.title = detail;
      const text = node.querySelector('.status-text');
      if (text) text.textContent = label;
      const sr = node.querySelector('.sr-only');
      if (sr) sr.textContent = detail === label ? '' : ` · ${detail}`;
    }
  }
  async function check() {
    const id = ++request;
    if (!navigator.onLine) {
      show('设备离线', false, '当前设备离线');
      return;
    }
    lastCheck = Date.now();
    show('检查服务', false, '正在检查服务状态');
    try {
      const data = await siteAPI('status');
      if (id !== request) return;
      const region = typeof data?.region === 'string' ? data.region : '';
      if (data?.status === 'online' && (data?.service === 'hlgdw-edge' || /^Singapore\b/i.test(region))) {
        const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
        show('服务在线', true, `${time} 检查时服务在线`);
        return;
      }
    } catch {
      // A failed status request does not prove that the server is offline.
    }
    if (id === request) show('暂未确认', false, '暂未确认服务状态');
  }
  addEventListener('offline', check);
  addEventListener('online', () => {
    if (!toolList.hidden || drawer.classList.contains('open')) check();
    else lastCheck = 0;
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (!toolList.hidden || drawer.classList.contains('open'))) checkStatus();
  });
  return () => { if (Date.now() - lastCheck > 60_000) check(); };
}

// First use loads the command index. Navigating away cancels a pending open.
let commands, pending;
async function openPalette() {
  const ticket = pending = {};
  try {
    commands ??= await import('./palette.js');
    if (ticket === pending) commands.openPalette();
  } catch {
    if (ticket === pending) toast('暂时无法打开搜索，请检查网络后重试。');
  } finally {
    if (ticket === pending) pending = null;
  }
}
export function closePalette() {
  pending = null;
  commands?.closePalette();
  setTools(false);
}

export function initNav() {
  if (header) return;
  document.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') pending = null;
    if (event.altKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (event.repeat) return;
    if (pending || document.querySelector('#palette.open')) closePalette();
    else openPalette();
  });
  compact = matchMedia('(max-width: 1024px)');
  const status = `<span class="nav-status" role="status"><span class="dot" aria-hidden="true"></span><span class="status-text">检查服务</span><span class="sr-only"></span></span>`;
  header = document.createElement('header');
  header.id = 'gnav';
  const keyboard = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  header.innerHTML = `
    <button class="nav-skip" type="button">跳至正文</button>
    <a class="brand" href="#/home" aria-label="HLGDW 首页">
      <img src="/assets/hlgdw-logo.svg" alt="HLGDW" width="1521" height="534" loading="eager" decoding="async">
    </a>
    <a class="nav-back" data-route-back href="#/home" hidden><span aria-hidden="true"></span>返回</a>
    <nav aria-label="主导航">${primary.map(([id,label], i) =>
      `<a href="#/${id}" data-r="#/${id}"><span lang="en">${names[i]}</span>${label}</a>`).join('')}</nav>
    <div class="right">
      <button class="nav-search" id="gK" type="button" title="搜索与命令 (${keyboard})" aria-label="搜索与命令" aria-keyshortcuts="Meta+k Control+k" aria-haspopup="dialog" aria-controls="palette"><kbd aria-hidden="true">${keyboard}</kbd></button>
      <a class="my-space" data-r="#/my" href="#/my" aria-label="我的空间">我的空间</a>
    </div>
    <button id="msearch" class="nav-search" type="button" aria-label="搜索" aria-haspopup="dialog" aria-controls="palette"></button>
    <button id="burger" type="button" aria-label="打开菜单" aria-controls="drawer" aria-expanded="false"></button>`;
  drawer = document.createElement('nav');
  drawer.id = 'drawer';
  drawer.setAttribute('aria-label', '移动导航');
  drawer.innerHTML = directory(status);
  header.querySelector('.nav-skip').addEventListener('click', skipToContent);
  backLink = header.querySelector('[data-route-back]');
  const box = document.querySelector('#palette .palette-box');
  box.insertAdjacentHTML('beforeend', `<button type="button" id="gTools" aria-controls="gToolList" aria-expanded="false">全部栏目</button>
    <nav id="gToolList" aria-label="全部栏目" hidden>${directory(status)}</nav>`);
  toolButton = box.querySelector('#gTools');
  toolList = box.querySelector('#gToolList');
  box.querySelector('#paletteInput').addEventListener('focus', () => setTools(false));
  toolList.addEventListener('click', event => {
    if (event.target.closest('a') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) closePalette();
  });
  toolButton.addEventListener('click', () => setTools(toolList.hidden));
  toolButton.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    setTools(true);
    toolList.querySelector(event.key === 'ArrowUp' ? '.nav-group:last-child a:last-child' : 'a').focus();
  });
  // Tab follows document order. Arrows move within and between groups.
  toolList.addEventListener('keydown', event => {
    const link = event.target.closest('a[data-r]');
    if (!link || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const columns = [...toolList.querySelectorAll('.nav-group')];
    const column = columns.indexOf(link.parentElement);
    const rows = [...columns[column].querySelectorAll('a')];
    const row = rows.indexOf(link);
    const adjacent = offset => {
      const links = columns[column + offset]?.querySelectorAll('a');
      return links?.[Math.min(row, links.length - 1)];
    };
    const next = {
      Home: rows[0], End: rows.at(-1),
      ArrowUp: rows[row - 1] || toolButton, ArrowDown: rows[row + 1],
      ArrowLeft: adjacent(-1), ArrowRight: adjacent(1)
    };
    if (Object.hasOwn(next, event.key)) {
      event.preventDefault();
      next[event.key]?.focus();
    }
  });
  document.addEventListener('keydown', event => {
    if (!event.isComposing && event.key === 'Escape' && !toolList.hidden) {
      event.preventDefault();
      setTools(false, true);
    }
  });
  menu = header.querySelector('nav');
  burger = header.querySelector('#burger');
  topButton = document.createElement('button');
  topButton.id = 'topBtn';
  topButton.type = 'button';
  topButton.innerHTML = '<span>返回顶部</span>↑';
  topButton.setAttribute('aria-label', '返回顶部');
  const pocket = document.createElement('nav');
  pocket.id = 'pocketNav';
  pocket.setAttribute('aria-label', '常用栏目');
  pocket.innerHTML = links(primary);
  document.body.prepend(header, drawer, pocket);
  // initFooter 在本轮初始化中填充页脚。两种布局复用一个回顶按钮。
  queueMicrotask(() => {
    const footer = document.getElementById('gfoot');
    if (footer) footer.prepend(topButton);
    else document.body.append(topButton);
  });

  burger.addEventListener('click', () => setDrawer(!drawer.classList.contains('open')));
  for (const button of document.querySelectorAll('#gK, #msearch')) {
    button.addEventListener('click', () => {
      setDrawer(false);
      button.focus({ preventScroll: true });
      openPalette();
    });
  }
  for (const root of [header, drawer]) {
    root.addEventListener('click', event => {
      if (event.target.closest('a')) {
        setDrawer(false);
      }
    });
  }
  topButton.addEventListener('click', () => {
    scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
    header.querySelector('.brand').focus({ preventScroll: true });
  });
  compact.addEventListener('change', () => {
    const inDirectory = !toolList.hidden;
    setDrawer(false);
    setTools(false);
    if (inDirectory) document.getElementById('paletteInput').focus({ preventScroll: true });
  });
  addEventListener('scroll', onScroll, { passive: true });
  updateNav(location.hash || '#/home');
  checkStatus = bindStatus();
}
