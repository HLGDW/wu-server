import { initNav, setDrawer, updateNav } from './nav.js';
import { initHome, setHomeActive } from './home.js';
import { initFooter } from './profile.js';
import { initPalette, closePalette } from './palette.js';
import { initPoster, closePoster } from './poster.js';
import { activeLayer, syncLayers, trapFocus, reducedMotion, navigateTo } from './utils.js';
import { initArticle, openDetail, closeDetail, returnFromArticle } from './pages/article.js';
import { resolveArticle } from './content.js';
import { initMotion, setMotionActive } from './motion.js';

const routes = new Map([
  ['ai', () => import('./pages/ai.js')],
  ['track', () => import('./pages/track.js')],
  ['track-lab', () => import('./pages/track-lab.js')],
  ['weekly', () => import('./pages/weekly.js')],
  ['contact', () => import('./pages/contact.js')],
  ['sponsor', () => import('./pages/sponsor.js')],
  ['store', () => import('./pages/store.js')],
  ['field-notes', () => import('./pages/field-notes.js')],
  ['changelog', () => import('./pages/changelog.js')]
]);
const landing = new Map([['story','home'], ['join','contact'], ['discuss','weekly'], ['poll','weekly'], ['labs','store']]);
const anchors = new Map([['story','.matrix'],['discuss','#discuss'],['poll','#pollBox']]);
const root = document.documentElement;
const home = document.querySelector('main');
const defaultTitle = document.title;
let controller, previous, screen, scrollBeforeArticle = 0, transition;
let page = document.getElementById('page');

function resolve() {
  const raw = location.hash || '#/home';
  const [path, query = ''] = raw.split('?');
  const hash = path === '#/ai-ranking' ? '#/ai' : path.replace(/^#(?!\/)/, '#/');
  const url = hash + (query ? '?' + query : '');
  if (raw !== url) history.replaceState(history.state, '', url);
  const key = hash.slice(2);
  const type = key === 'ai/arena' ? 'ai' : /^store\/[a-z0-9-]+$/.test(key) ? 'store' : landing.get(key) ?? key;
  return { hash, key, url, type, params: new URLSearchParams(query) };
}

function activateHome(active) {
  setHomeActive(active);
  setMotionActive(active);
}

function showArticle(article, oldURL, url) {
  if (!activeLayer()) scrollBeforeArticle = scrollY;
  if (history.state?.articleBack === undefined) {
    history.replaceState({ ...history.state, articleBack: Boolean(oldURL && oldURL !== url) }, '', url);
  }
  activateHome(false);
  updateNav(article.isNews ? '#/track' : '#/weekly');
  const show = () => { if (previous === url) openDetail(article); };
  const link = document.activeElement?.closest('a[href]');
  const from = link?.hash === url && link.querySelector('img');
  if (!from || !document.startViewTransition || reducedMotion() || innerWidth <= 1024) {
    show();
    return;
  }
  from.style.viewTransitionName = 'reading-cover';
  transition = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    show();
    const to = document.getElementById('dImg');
    if (to) to.style.viewTransitionName = 'reading-cover';
  });
  const current = transition;
  // A second navigation can intentionally skip the pending transition before its first frame.
  current.ready.catch(error => {
    if (error.name !== 'AbortError') console.error(error);
  });
  current.finished.finally(() => {
    from.style.viewTransitionName = '';
    if (transition !== current) return;
    document.getElementById('dImg')?.style.removeProperty('view-transition-name');
    transition = null;
  });
}

async function render() {
  const route = resolve();
  const { hash, key, type, url } = route;
  const old = previous;
  previous = url;
  root.dataset.ready = 'false';
  transition?.skipTransition();
  closePoster();
  closePalette();
  setDrawer(false);
  const article = resolveArticle(hash);
  if (article) {
    showArticle(article, old, url);
    if (transition) await transition.updateCallbackDone;
    if (previous === url) root.dataset.ready = 'true';
    return;
  }
  const returning = activeLayer() === 'detailPage';
  if (returning) closeDetail();
  updateNav(hash);
  if (returning && screen === url) {
    activateHome(type === 'home');
    document.title = page.querySelector('h1')?.textContent ? page.querySelector('h1').textContent + ' · HLGDW' : defaultTitle;
    scrollTo({ top: scrollBeforeArticle, behavior: 'instant' });
    root.dataset.ready = 'true';
    return;
  }
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  screen = url;
  document.title = defaultTitle;
  const view = document.createElement('div');
  view.id = 'page';
  view.setAttribute('role', 'main');
  page.replaceWith(view);
  page = view;
  home.hidden = type !== 'home';
  if (!home.hidden && !home.childElementCount) {
    initHome(home);
    initMotion(home);
  }
  activateHome(!home.hidden);
  scrollTo({ top: 0, behavior: 'instant' });
  if (home.hidden) {
    view.className = 'show';
    view.dataset.route = type;
    view.innerHTML = '<div role="status" class="skeleton"><span class="sr-only">正在读取…</span></div>';
    if (!routes.has(type)) {
      view.innerHTML = '<div class="error-state"><h1>未找到此页</h1><a class="btn ghost" href="#/home">回到首页</a></div>';
    } else {
      try {
        const module = await routes.get(type)();
        if (signal.aborted) return;
        await module.default(view, { ...route, signal });
      } catch (error) {
        if (signal.aborted) return;
        view.innerHTML = '<div class="error-state" role="alert"><h1>暂时无法读取此页</h1><p></p><button class="btn ghost">重试</button></div>';
        view.querySelector('p').textContent = error instanceof TypeError ? '请检查网络连接或刷新页面。' : error.message;
        view.querySelector('button').addEventListener('click', render, { once: true });
      }
    }
    if (signal.aborted || previous !== url) return;
    const heading = view.querySelector('h1');
    if (heading) document.title = heading.textContent.trim() + ' · HLGDW';
  }
  const anchor = anchors.get(key);
  if (anchor) document.querySelector(anchor)?.scrollIntoView({ block: 'center', behavior: 'instant' });
  root.dataset.ready = 'true';
}

history.scrollRestoration = 'manual';
initNav();
initFooter();
initPalette();
initPoster();
initArticle();
syncLayers();
addEventListener('hashchange', render);
document.addEventListener('keydown', event => {
  trapFocus(event);
  if (event.key !== 'Escape' || event.isComposing) return;
  const layer = activeLayer();
  if (!layer) return;
  event.preventDefault();
  if (layer === 'posterModal') closePoster();
  if (layer === 'palette') closePalette();
  if (layer === 'detailPage') returnFromArticle();
  if (layer === 'drawer') setDrawer(false);
});
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
  const link = event.target.closest('a[href^="#/"]');
  if (link?.hash && link.hash === location.hash && !link.target) {
    event.preventDefault();
    navigateTo(link.hash);
  }
});
document.addEventListener('error', event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || img.id === 'qrImg' || img.dataset.fallback) return;
  img.dataset.fallback = 'true';
  img.src = '/og.jpg';
}, true);
render();
