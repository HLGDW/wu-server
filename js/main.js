import { beginVisit, restoreVisit, followReturn, needsVisit } from './history.js';
import { initLibrary, remember } from './library.js';
import { initNav, setDrawer, updateNav, closePalette } from './nav.js';
let reader;
import { initFooter } from './profile.js';
import { initPoster, closePoster } from './poster.js';
import { activeLayer, syncLayers, trapFocus, reducedMotion, navigateTo } from './utils.js';
import { resolveArticle } from './content.js';
import { isGood, essentials } from './x/catalog.js';

// 独立页面所需的样式与模块并行加载，按固定顺序插在 mobile 之前。
const pageStyles = {
  trace: 'x/trace', goods: 'x/goods', download: 'x/download',
  signal: 'v2/signal', ledger: 'v2/signal', edition: 'v2/edition',
  posters: 'v2/rail', current: 'v2/current', motion: 'v2/track',
  'ai-assistant': 'ai ai-assistant real-test', ai: 'ai real-test', 'real-test': 'ai real-test',
  'ai-desk': 'ai ai-desk', 'field-notes': 'ai ai-assistant', workflows: 'ai workflows',
  'track-desk': 'track track-desk', 'track-event': 'track track-desk sports',
  'track-lab': 'track track-lab', 'race-lab': 'race-lab', sports: 'track sports',
  'sponsor': 'contact', privacy: 'trust', standards: 'trust', notes: 'trust', credits: 'trust',
  changelog: '', training: 'pb training', space: '', region: 'region',
  pace: 'pb pace', bib: 'pb bib', tools: 'track tools',
};
const styles = new Map();
function styleFor(type) {
  const names = Object.hasOwn(pageStyles, type) ? pageStyles[type] : type;
  return Promise.all(names.split(' ').filter(Boolean).map(name => {
    if (!styles.has(name)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '/css/' + name + '.css';
      const ready = new Promise((resolve, reject) => {
        link.onload = () => resolve();
        link.onerror = () => {
          styles.delete(name);
          link.remove();
          reject(new Error('样式暂时无法加载，请重试。'));
        };
      });
      styles.set(name, ready);
      document.querySelector('link[href="/css/mobile.css"]').before(link);
    }
    return styles.get(name);
  }));
}

const routes = new Map([
  ['trace', () => import('./x/trace.js')],
  ['goods', () => import('./x/goods.js')],
  ['download', () => import('./x/download.js')],
  ['current', () => import('./v2/current.js')],
  ['signal', () => import('./v2/ai.js')],
  ['ledger', () => import('./v2/ledger.js')],
  ['posters', () => import('./v2/posters.js')],
  ['motion', () => import('./v2/track.js')],
  ['edition', () => import('./v2/edition.js')],
  ['reaction', () => import('./reaction.js')],
  ['arena', () => import('./pages/arena.js')],
  ['lab', () => import('./pages/lab.js')],
  ['world', () => import('./pages/world.js')],
  ['press', () => import('./pages/press.js')],
  ['journal', () => import('./pages/journal.js')],
  ['intelligence', () => import('./pages/intelligence.js')],
  ['my', () => import('./pages/my.js')],
  ['v1', () => import('./pages/v1.js')],
  ['collection', () => import('./pages/collection.js')],
  ['track-mode', () => import('./pages/track-mode.js')],
  ['search', () => import('./pages/search.js')],
  ['race-lab', () => import('./pages/race-lab.js')],
  ['studio', () => import('./pages/studio.js')],
  ['sports', () => import('./pages/sports.js')],
  ['features', () => import('./pages/features.js')],
  ['real-test', () => import('./pages/real-test.js')],
  ['ai-assistant', () => import('./pages/ai-assistant.js')],
  ['tools', () => import('./pages/tools.js')],
  ['training', () => import('./pages/training.js')],
  ['pace', () => import('./pages/pace.js')],
  ['credits', () => import('./pages/credits.js')],
  ['pb', () => import('./pages/pb.js')],
  ['bib', () => import('./pages/bib.js')],
  ['space', () => import('./pages/space.js')],
  ['workflows', () => import('./pages/workflows.js')],
  ['ai', () => import('./pages/ai.js')],
  ['track', () => import('./pages/track.js')],
  ['track-lab', () => import('./pages/track-lab.js')],
  ['weekly', () => import('./pages/weekly.js')],
  ['contact', () => import('./pages/contact.js')],
  ['sponsor', () => import('./pages/sponsor.js')],
  ['store', () => import('./pages/store.js')],
  ['field-notes', () => import('./pages/field-notes.js')],
  ['changelog', () => import('./pages/changelog.js')],
  ['region', () => import('./pages/region.js')],
  ['track-desk', () => import('./pages/track-desk.js')],
  ['track-event', () => import('./pages/track-desk.js')],
  ['ai-desk', () => import('./pages/ai-desk.js')],
  ['privacy', () => import('./pages/trust.js')],
  ['standards', () => import('./pages/trust.js')],
  ['notes', () => import('./pages/trust.js')]
]);
const landing = new Map([['now','home'], ['story','v1'], ['join','contact'], ['discuss','weekly'], ['poll','weekly'], ['labs','store']]);
const anchors = new Map([['now','#now'],['story','.matrix'],['discuss','#discuss'],['poll','#pollBox']]);
// A public share page has its own social metadata. Normalise the address once
// so subsequent history, relative links and hash routing stay at the site root.
const entry = document.body.dataset.entry;
// Capture the entry route before the lazy home module or any history changes.
const landingPage = !entry && ['', '#/', '#/home'].includes(location.hash);
if (entry) {
  history.replaceState(history.state, '', '/' + (location.hash || entry));
  document.title = 'HLGDW X · BEYOND THE FINISH.';
}
const root = document.documentElement;
const home = document.querySelector('main');
const defaultTitle = document.title;
let controller, previous, screen, scrollBeforeArticle = 0, transition;
let page = document.getElementById('page');

function routeType(key, params) {
  if (/^trace(?:\/(?:paris|deepseek))?$/.test(key)) return 'trace';
  if (key === 'goods') return 'goods';
  if (key === 'studio/posters') return 'posters';
  if (['v2','explore','studio/versions','studio/resources','my/following'].includes(key)) return 'current';
  if (/^today(?:\/(?:archive|recap|overnight|\d{4}-\d{2}-\d{2}|plate(?:\/\d{4}-\d{2}-\d{2})?))?$/.test(key)) return 'edition';
  if (/^ledger(?:\/[^/]+)?$/.test(key)) return 'ledger';
  if (key === 'ai/aa' || (key === 'ai' && ['model','compare','board'].some(k => params.has(k)))) return 'ai';
  if (/^ai(?:\/(?:latest|models|calendar|pulse|insights|timeline|radar|people|primer|companies|history|following|item\/[^/]+))?$/.test(key)) return 'signal';
  if (key === 'track/classic' || (key === 'track' && ['view','tab','event'].some(k => params.has(k)))) return 'track';
  if (/^track(?:\/(?:calendar|records|athletes|data|results|discussions))?$/.test(key)) return 'motion';
  if (/^arena(?:\/(?:race|baton))?$/.test(key)) return 'arena';
  if (/^lab\/intelligence(?:\/(?:models(?:\/[^/]+)?|compare|cost|hardware|benchmark|news|workflows))?$/.test(key)) return 'intelligence';
  if (/^lab(?:\/(?:chrono|scope|logic|circuit|clock|embed|tools(?:\/[a-z0-9-]+)?))?$/.test(key)) return 'lab';
  if (/^world(?:\/cities(?:\/[a-z0-9-]+)?)?$/.test(key)) return 'world';
  if (/^journal(?:\/(?:issues|features)(?:\/[a-z0-9-]+)?)?$/.test(key)) return 'journal';
  if (/^studio\/(?:templates(?:\/[a-z0-9-]+)?|works)$/.test(key)) return 'press';
  if (/^studio\/collection(?:\/[a-z0-9-]+)?$/.test(key)) return 'collection';
  if (key === 'studio/labs') return 'store';
  if (/^ai\/real-test(?:\/[a-z0-9-]+)?$/.test(key)) return 'real-test';
  if (/^studio\/[a-z0-9-]+$/.test(key)) return 'studio';
  if (/^features\/[a-z0-9-]+$/.test(key)) return 'features';
  if (/^(athletes|meets)\/[a-z0-9-]+$/.test(key)) return 'sports';
  if (key === 'ai/arena') return 'ai';
  if (/^store\/[a-z0-9-]+$/.test(key)) return 'store';
  if (key === 'region' || /^region\/[a-z0-9-]+$/.test(key)) return 'region';
  if (key === 'track-desk' || /^track-desk\//.test(key)) return 'track-desk';
  if (/^track\/event\/[a-z0-9-]+$/.test(key)) return 'track-event';
  if (key === 'ai-desk' || /^ai-desk\//.test(key)) return 'ai-desk';
  if (key === 'privacy' || key === 'standards') return key;
  if (key === 'notes' || /^notes\//.test(key)) return 'notes';
  return landing.get(key) ?? key;
}

// Retired rooms can remain in bookmarks and V2 backups. Resolve them once,
// dropping stale form inputs rather than carrying private state into the new page.
function migratedPath(path) {
  if (path === '#/features/verilog-carry' || path === '#/journal/features/verilog-carry') return '#/features';
  const item = path.match(/^#\/(store|studio\/collection)\/([a-z0-9-]+)$/);
  if (item && !isGood(item[2])) return '#/'+item[1];
  if (item?.[1] === 'studio/collection' && !essentials.includes(item[2])) return '#/store/'+item[2];
  if (/^#\/(?:explore|v2|labs|studio(?:\/(?!posters(?:\/|$)|collection(?:\/|$)).*)?)$/.test(path)) return '#/goods';
  if (/^#\/(?:ai\/real-test|ai-assistant|workflows|field-notes|lab\/intelligence\/(?:benchmark|workflows))(?:\/|$)/.test(path)) return '#/ai';
  if (/^#\/lab(?:\/(?!intelligence(?:\/|$)).*)?$/.test(path)) return '#/track';
  if (path === '#/press' || path === '#/collection') return '#/goods';
  if (path === '#/real-test') return '#/ai';
  return path;
}

function resolve() {
  const raw = location.hash || '#/home';
  const [path, rawQuery = ''] = raw.split('?');
  const hash = path === '#/ai-ranking' ? '#/ai/aa' : path.replace(/^#(?!\/)/, '#/');
  const alias = hash
    .replace(/^#\/track\/fifth-lane$/, '#/arena')
    .replace(/^#\/track\/relay$/, '#/arena/baton')
    .replace(/^#\/track\/(athletes|meets)\//, '#/$1/')
    .replace(/^#\/ai\/models\/compare$/, '#/lab/intelligence/compare')
    .replace(/^#\/ai\/models\//, '#/lab/intelligence/models/')
    .replace(/^#\/ai\/bench(?=\/|$)/, '#/ai/real-test')
    .replace(/^#\/ai\/news$/, '#/ai/latest')
    .replace(/^#\/pulse$/, '#/ai/pulse').replace(/^#\/city(?=\/|$)/, '#/region')
    .replace(/^#\/laneNine$/, '#/arena')
    .replace(/^#\/athletics$/, '#/track').replace(/^#\/collection$/, '#/store')
    .replace(/^#\/arena\/(track-mode|training|pb|athletes|meets)(?=\/|$)/, '#/$1')
    .replace(/^#\/arena\/rules\//, '#/track-desk/')
    .replace(/^#\/lab\/labs$/, '#/labs')
    .replace(/^#\/journal\/(news|notes)(?=\/|$)/, '#/$1')
    .replace(/^#\/journal\/(?:weekly|archive)(?=\/|$)/, '#/weekly')
    .replace(/^#\/collection\//, '#/studio/collection/').replace(/^#\/$/, '#/home');
  const canonical = migratedPath(alias);
  const query = alias === canonical ? rawQuery : '';
  const url = canonical + (query ? '?' + query : '');
  if (raw !== url) history.replaceState(history.state, '', url);
  const key = canonical.slice(2);
  const params = new URLSearchParams(query);
  return { hash: canonical, key, url, type: routeType(key, params), params };
}

function activateHome(active) {
  home.dispatchEvent(new CustomEvent('current-visibility', {detail: active}));
}

function showArticle(article, oldURL, url) {
  if (!activeLayer()) scrollBeforeArticle = scrollY;
  if (history.state?.articleBack === undefined) {
    history.replaceState({ ...history.state, articleBack: Boolean(oldURL && oldURL !== url) }, '', url);
  }
  activateHome(false);
  updateNav(article.isNews ? '#/track' : '#/weekly');
  const show = () => { if (previous === url) reader.openDetail(article); };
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

function loadError() {
  activateHome(false);
  home.hidden = true;
  page.classList.add('show');
  page.innerHTML = '<div class="error-state" role="alert"><h1>暂时无法打开</h1><p>检查网络连接后，可以继续访问此页。</p><button class="btn ghost">重新加载</button></div>';
  page.querySelector('button').addEventListener('click', () => location.reload(), { once: true });
  root.dataset.ready = 'true';
}

async function render(event) {
  const route = resolve();
  const point = beginVisit(route, event?.oldURL);
  const { hash, key, type, url } = route;
  const traceScene = type === 'trace' && key !== 'trace';
  root.toggleAttribute('data-x-trace', traceScene);
  root.toggleAttribute('data-x-share', traceScene && route.params.get('view') === 'share');
  const old = previous;
  previous = url;
  root.dataset.ready = 'false';
  transition?.skipTransition();
  closePoster();
  closePalette();
  setDrawer(false);
  const article = resolveArticle(hash);
  if (article) {
    try { reader ??= await import('./pages/article.js'); }
    catch {
      if (url === previous) loadError();
      return;
    }
    if (previous !== url) return;
    showArticle(article, old, url);
    if (transition) await transition.updateCallbackDone;
    if (previous === url) root.dataset.ready = 'true';
    return;
  }
  const returning = activeLayer() === 'detailPage';
  if (returning) reader.closeDetail();
  updateNav(hash, route.params);
  if (returning && screen === url) {
    activateHome(type === 'home');
    document.title = page.querySelector('h1')?.textContent ? page.querySelector('h1').textContent + ' · HLGDW' : defaultTitle;
    root.dataset.ready = 'true';
    restoreVisit(point || { y: scrollBeforeArticle });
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
  home.replaceChildren();
  if (!home.hidden) {
    try {
      const [screenModule] = await Promise.all([
        import('./v2/front.js'), styleFor('v2/rail v2/current')
      ]);
      if (signal.aborted || previous !== url) return;
      await screenModule.initFront(home, { signal, landingPage });
      if (signal.aborted || previous !== url) return;
    } catch {
      if (!signal.aborted && previous === url) loadError();
      return;
    }
  }
  activateHome(!home.hidden);
  if (home.hidden || !point) scrollTo({ top: 0, behavior: 'instant' });
  if (home.hidden) {
    view.className = 'show';
    view.dataset.route = type;
    view.innerHTML = '<div role="status" class="skeleton"><span class="sr-only">正在读取…</span></div>';
    if (!routes.has(type)) {
      view.innerHTML = '<section class="error-state lost"><p>404</p><h1>跑错赛道了</h1><p>这个地址找不到内容。回首页看看，或到工具箱重新起跑。</p><div><a class="btn primary" href="#/home">回到首页</a> <a class="btn ghost" href="#/tools">田径工具箱</a></div></section>';
    } else {
      try {
        const [module] = await Promise.all([routes.get(type)(), styleFor(type)]);
        if (signal.aborted) return;
        await module.default(view, { ...route, signal });
      } catch (error) {
        if (signal.aborted) return;
        if (traceScene) {
          root.removeAttribute('data-x-trace');
          root.removeAttribute('data-x-share');
        }
        view.innerHTML = '<div class="error-state" role="alert"><h1>暂时无法读取此页</h1><p></p><button class="btn ghost">重试</button></div>';
        view.querySelector('p').textContent = error instanceof TypeError ? '请检查网络连接或刷新页面。' : error.message;
        // A failed module import can stay rejected in this document's module map.
        view.querySelector('button').addEventListener('click', () => location.reload(), { once: true });
      }
    }
    if (signal.aborted || previous !== url) return;
    const heading = view.querySelector('h1');
    if (heading) {
      const title = heading.textContent.trim();
      document.title = title + ' · HLGDW';
      if (routes.has(type) && type !== 'search' && type !== 'my' && key !== 'arena/baton' &&
          !view.querySelector('.error-state') && !(traceScene && view.querySelector('[data-retry]'))) remember(url, title);
    }
  }
  const anchor = anchors.get(key);
  if (key === 'reaction') document.title = '起跑反应测试 · HLGDW';
  // The footer must be visible before focus can return to its links.
  root.dataset.ready = 'true';
  if (point) restoreVisit(point);
  else if (key === 'reaction') view.querySelector('#reactionPad')?.focus({ preventScroll: true });
  else if (anchor) {
    const destination = document.querySelector(anchor);
    destination?.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (key === 'story') destination?.focus({ preventScroll: true });
    if (key === 'now') destination?.querySelector('a')?.focus({ preventScroll: true });
  }
}

history.scrollRestoration = 'manual';
initLibrary();
initNav();
// The public shell and the first route work even when a radar feed is offline.
import('./x/delta.js').then(({initDelta})=>initDelta()).catch(()=>{});
initFooter();
initPoster();
syncLayers();
addEventListener('hashchange', event => {
  if (needsVisit(event)) render(event);
});
document.addEventListener('keydown', event => {
  trapFocus(event);
  if (event.defaultPrevented || event.key !== 'Escape' || event.isComposing) return;
  const layer = activeLayer();
  if (!layer) return;
  event.preventDefault();
  if (layer === 'posterModal') closePoster();
  if (layer === 'palette') closePalette();
  if (layer === 'detailPage') reader?.returnFromArticle();
  if (layer === 'drawer') setDrawer(false);
});
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
  const link = event.target.closest('a[href^="#/"]');
  if (!link?.hash || link.target || link.hasAttribute('download')) return;
  if (followReturn(link)) {
    event.preventDefault();
    return;
  }
  if (link.hash === location.hash) {
    event.preventDefault();
    navigateTo(link.hash);
  }
});
document.addEventListener('error', event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || img.id === 'qrImg' || img.dataset.fallback) return;
  img.dataset.fallback = 'true';
  img.closest('picture')?.querySelectorAll('source').forEach(source => source.remove());
  img.removeAttribute('srcset');
  if (img.getAttribute('src') === '/assets/hlgdw-logo.svg') {
    img.src = '/assets/hlgdw-logo.png';
  } else if (navigator.onLine) {
    img.src = '/og.jpg';
  } else {
    // Only replace the visible DOM image, never a high-resolution export source.
    const original = img.currentSrc || img.src;
    img.src = '/assets/hlgdw-logo.svg';
    window.addEventListener('online', () => {
      if (!img.isConnected) return;
      delete img.dataset.fallback;
      img.src = original;
    }, { once: true });
  }
}, true);
render();

const offlineNote = document.querySelector('.offline-note');
const setOnline = () => { offlineNote.hidden = navigator.onLine; };
addEventListener('online', setOnline);
addEventListener('offline', setOnline);
setOnline();
document.addEventListener('load', event => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.loading === 'lazy' && image.closest('#page') && !reducedMotion()) {
    image.classList.add('photo-ready');
  }
}, true);
// Populate the shell after the first visit. Use only public resources that the
// browser already requested; never put API responses or private state in a cache.
if (window.isSecureContext && 'serviceWorker' in navigator) {
  addEventListener('load', async () => {
    try {
      const first = !navigator.serviceWorker.controller;
      await navigator.serviceWorker.register('/offline.js', { updateViaCache: 'none' });
      if (first) {
        const registration = await navigator.serviceWorker.ready;
        // A dynamic import started before clients.claim() may finish afterwards.
        const sent = new Set();
        const collect = rows => {
          const urls = [];
          for (const entry of rows) {
            const url = new URL(entry.name, location.origin);
            if (url.origin !== location.origin || url.search || url.pathname.startsWith('/api/') ||
                url.pathname.startsWith('/downloads/') || sent.has(url.pathname)) continue;
            sent.add(url.pathname);
            urls.push(url.origin + url.pathname);
          }
          while (urls.length) registration.active?.postMessage({ type: 'visited', urls: urls.splice(0, 100) });
        };
        collect([{ name: '/' }, ...performance.getEntriesByType('resource')]);
        if ('PerformanceObserver' in window) {
          const observer = new PerformanceObserver(entries => collect(entries.getEntries()));
          observer.observe({ type: 'resource', buffered: true });
          setTimeout(() => observer.disconnect(), 15000);
        } else {
          setTimeout(() => collect(performance.getEntriesByType('resource')), 1500);
        }
      }
    } catch { /* Browser policy may disable service workers. */ }
  }, { once: true });
}
