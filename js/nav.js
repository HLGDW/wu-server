import { siteAPI } from './api.js';
import { openPalette } from './palette.js';
import { reducedMotion, syncLayers } from './utils.js';

const primary = [
  ['home', '首页'], ['track', '田径'], ['ai', 'AI'], ['region', '地区'],
  ['weekly', '每周发布'], ['store', '好物'], ['contact', '联系反馈']
];
const mobileLinks = [
  ...primary.map(([id, label]) => [id, id === 'store' ? '好物与实验室' : label]),
  ['field-notes', '真实踩坑档案'], ['sponsor', '赞助与合作'], ['changelog', '更新日志']
];
const shortcuts = [
  ['track-desk', '田径资料台'], ['track-lab', '百米实验室'], ['pb', '个人 PB 档案'], ['bib', '纪念号码布'], ['tools', '田径工具箱'],
  ['ai-desk', 'AI 动态'], ['ai-assistant', '选模型'], ['workflows', '工作流库']
];
const sections = {
  story: 'home', 'track-lab': 'track', news: 'track', pb: 'track', bib: 'track', tools: 'track',
  'track-desk': 'track', 'track-event': 'track',
  'ai-assistant': 'ai', workflows: 'ai', 'ai-desk': 'ai',
  region: 'region',
  'ai-ranking': 'ai', poll: 'weekly', discuss: 'weekly', labs: 'store', join: 'contact'
};

let header, menu, bar, burger, drawer, topButton, compact;
let toolButton, toolList;
let home = true;

function setTools(open, restoreFocus = false) {
  if (!toolList) return;
  toolList.hidden = !open;
  toolButton.setAttribute('aria-expanded', String(open));
  if (restoreFocus) toolButton.focus({ preventScroll: true });
}

function shortcutLinks() {
  return shortcuts.map(([id, text]) =>
    `<a href="#/${id}" data-extra="#/${id}">${text}</a>`
  ).join('');
}

function links(items) {
  return items.map(([id, text]) =>
    `<a href="#/${id}" data-r="#/${id}">${text}</a>`
  ).join('');
}

function positionBar() {
  const current = menu.querySelector('a.on');
  bar.hidden = compact.matches || !current;
  if (bar.hidden) return;
  const bounds = current.getBoundingClientRect();
  bar.style.left = `${bounds.left - menu.getBoundingClientRect().left}px`;
  bar.style.width = `${bounds.width}px`;
}

function markCurrent(container, id) {
  for (const link of container.querySelectorAll('a[data-r], a[data-extra]')) {
    const match = (link.dataset.r || link.dataset.extra) === `#/${id}`;
    link.classList.toggle('on', match);
    if (match) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function onScroll() {
  header.classList.toggle('solid', !home || scrollY > 32);
  topButton.classList.toggle('show', scrollY > 600);
}

export function updateNav(target = '#/home') {
  if (!header) return;
  const page = (target || '#/home').replace(/^#\/?/, '').split(/[/?]/, 1)[0];
  const section = Object.hasOwn(sections, page) ? sections[page] : page;
  home = section === 'home';
  markCurrent(menu, section === 'field-notes' ? 'ai' : section);
  const detail = shortcuts.some(([id]) => page === id);
  markCurrent(drawer, detail ? page : section);
  markCurrent(toolList, page);
  setTools(false);
  positionBar();
  onScroll();
}

export function setDrawer(open) {
  if (!drawer) return;
  const show = Boolean(open && compact.matches);
  if (show === drawer.classList.contains('open')) return;
  const restoreFocus = drawer.contains(document.activeElement) || document.activeElement === burger;
  drawer.classList.toggle('open', show);
  header.classList.toggle('drawer-open', show);
  burger.setAttribute('aria-expanded', String(show));
  burger.setAttribute('aria-label', show ? '关闭菜单' : '打开菜单');
  burger.textContent = show ? '✕' : '☰';
  syncLayers();
  if (show) {
    drawer.scrollTop = 0;
    drawer.querySelector('a').focus({ preventScroll: true });
  } else if (restoreFocus || !compact.matches) {
    const control = compact.matches ? burger : menu.querySelector('a.on') || header.querySelector('.brand');
    control.focus({ preventScroll: true });
  }
}

function bindStatus() {
  const nodes = document.querySelectorAll('#gnav .nav-status, #drawer .nav-status');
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
  addEventListener('online', check);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - lastCheck > 60_000) check();
  });
  check();
}

export function initNav() {
  if (header) return;
  compact = matchMedia('(max-width: 1024px)');
  const status = `<span class="nav-status" role="status"><span class="dot" aria-hidden="true"></span><span class="status-text">检查服务</span><span class="sr-only"></span></span>`;
  header = document.createElement('header');
  header.id = 'gnav';
  const space = '<a href="#/space" data-extra="#/space">我的空间</a>';
  const keyboard = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  header.innerHTML = `
    <a class="brand" href="#/home">
      <img src="/assets/hlgdw-logo-transparent.png" alt="HLGDW" width="1521" height="534" loading="eager" decoding="async">
      <small>个人工作室</small>
    </a>
    <nav aria-label="主导航">${links(primary)}${space}<span id="gbar" aria-hidden="true" hidden></span></nav>
    <div class="right">
      <div class="nav-tools">
        <button type="button" id="gTools" aria-controls="gToolList" aria-expanded="false">工具</button>
        <div id="gToolList" hidden>${shortcutLinks()}</div>
      </div>
      <button class="kbd" id="gK" type="button" aria-label="搜索与命令" aria-keyshortcuts="Meta+k Control+k" aria-haspopup="dialog" aria-controls="palette">${keyboard}</button>
      ${status}
    </div>
    <button id="burger" type="button" aria-label="打开菜单" aria-controls="drawer" aria-expanded="false">☰</button>
    <button id="msearch" type="button" aria-label="搜索" aria-haspopup="dialog" aria-controls="palette"></button>`;
  drawer = document.createElement('nav');
  drawer.id = 'drawer';
  drawer.setAttribute('aria-label', '移动导航');
  drawer.innerHTML = `<div class="drawer-main">${links(mobileLinks.slice(0, primary.length))}${space}</div>
    <div class="drawer-group"><h2>常用工具</h2>${shortcutLinks()}</div>
    <div class="drawer-group"><h2>更多</h2>${links(mobileLinks.slice(primary.length))}</div>${status}`;
  toolButton = header.querySelector('#gTools');
  toolList = header.querySelector('#gToolList');
  toolButton.addEventListener('click', () => setTools(toolList.hidden));
  toolButton.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    setTools(true);
    toolList.querySelector('a').focus();
  });
  const tools = toolButton.parentElement;
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !toolList.hidden) {
      event.preventDefault();
      setTools(false, true);
    }
  });
  function dismiss(event) {
    if (!toolList.hidden && !tools.contains(event.target)) setTools(false);
  }
  document.addEventListener('pointerdown', dismiss);
  document.addEventListener('focusin', dismiss);
  menu = header.querySelector('nav');
  bar = menu.querySelector('#gbar');
  burger = header.querySelector('#burger');
  topButton = document.createElement('button');
  topButton.id = 'topBtn';
  topButton.type = 'button';
  topButton.innerHTML = '<span>返回顶部</span>↑';
  topButton.setAttribute('aria-label', '返回顶部');
  document.body.prepend(header, drawer);
  // initFooter 在本轮初始化中填充页脚。两种布局复用一个回顶按钮。
  queueMicrotask(() => {
    const footer = document.getElementById('gfoot');
    if (footer) footer.prepend(topButton);
    else document.body.append(topButton);
  });

  burger.addEventListener('click', () => setDrawer(!drawer.classList.contains('open')));
  for (const button of header.querySelectorAll('#gK, #msearch')) {
    button.addEventListener('click', () => {
      setDrawer(false);
      button.focus({ preventScroll: true });
      openPalette();
    });
  }
  for (const root of [header, drawer]) {
    root.addEventListener('click', event => {
      if (event.target.closest('a')) {
        setTools(false, toolList.contains(event.target));
        setDrawer(false);
      }
    });
  }
  topButton.addEventListener('click', () => {
    scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
    header.querySelector('.brand').focus({ preventScroll: true });
  });
  compact.addEventListener('change', () => {
    setDrawer(false);
    setTools(false);
    positionBar();
  });
  new ResizeObserver(positionBar).observe(menu);
  addEventListener('scroll', onScroll, { passive: true });
  updateNav(location.hash || '#/home');
  bindStatus();
}
