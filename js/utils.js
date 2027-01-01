import { traceKey, traceRoute } from './x/trace-links.js';
// Shared UI primitives. Content from feeds, the API and URL parameters is plain text.
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => entities[ch]);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A fragment alone is invisible to preview crawlers. A static share document
// carries the title and cover even without JS; the fragment keeps old links valid.
export function publicLink(href) {
  // Keep every custom state inside the fragment. Only the two public demo
  // opponents have a fixed share page. Never turn personal splits into a path.
  let route = typeof href === 'string' && href.startsWith('#/') ? href : '#/home';
  const trace = route.match(/^#\/trace\/(paris|deepseek)\?(.+)$/);
  if (trace) {
    const q = new URLSearchParams(trace[2]);
    route = traceRoute({id:trace[1],at:q.get('at'),compare:(q.get('compare')||'').split(',')});
    if (!q.has('compare')) route=route.replace('&compare=lyles,thompson','');
  }
  let key;
  if (/^#\/trace(?:\/|$)/.test(route)) key = traceKey(route);
  else if (route === '#/v1') key = 'v1';
  else if (/^#\/(?:arena(?:\/race|\/baton)?|lab(?:\/tools|\/chrono|\/intelligence)?|world(?:\/cities)?|studio(?:\/templates|\/collection)?|journal)$/.test(route))
    key = 'v1-' + route.slice(2).replaceAll('/', '-');
  else if (/^#\/journal\/features\/(?:bolt-958|photo-finish|human-limit)$/.test(route))
    key = 'journal-' + route.split('/').at(-1);
  else if (route === '#/race-lab') key = 'race-lab';
  else if (route === '#/race-lab?vs=bolt') key = 'race-lab-duel-usain-bolt';
  else if (route === '#/race-lab?vs=su') key = 'race-lab-duel-su-bingtian';
  else if (route === '#/ai/real-test') key = 'ai-real-test-v0-1';
  else {
    const task = route.match(/^#\/ai\/real-test\/(rt-(?:verilog-0[123]|android-01|(?:fpga|dsp|zhdoc|sports)-0[12]))$/);
    const template = route.match(/^#\/studio\/(duel|city|brand|pb|training|weekly|article|meet|result|athlete|ai-model|ai-compare|ranking|product|annual)$/);
    const detail = route.match(/^#\/(news|weekly|store|region|features|athletes|meets)\/([a-z][a-z0-9-]*)$/);
    if (task) key = 'ai-real-test-' + task[1];
    else if (template) key = 'template-' + template[1];
    else if (detail) key = detail[1] + '-' + detail[2];
  }
  // Pages serves extensionless canonicals. The local/Render server whitelists actual files.
  const ext = new URL(location.origin).hostname.endsWith('.pages.dev') ? '' : '.html';
  const path = key ? '/share/' + key + ext : '/';
  return new URL(path + route, location.origin).href;
}

export function safeURL(value, fallback = '#') {
  try {
    const url = new URL(value, location.href);
    if (url.protocol === 'https:' || url.origin === location.origin && url.protocol === 'http:') return url.href;
  } catch { /* Ignore malformed destinations. */ }
  return fallback;
}

export function navigateTo(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#/')) return;
  if (location.hash === hash) dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}

export function storageGet(key, fallback = null) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
export function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

let toastTimer;
export function toast(message) {
  const node = document.getElementById('toast');
  if (!node) return;
  clearTimeout(toastTimer);
  node.textContent = message;
  node.classList.add('show');
  toastTimer = setTimeout(() => node.classList.remove('show'), 3200);
}

export function clearToast() {
  clearTimeout(toastTimer);
  toastTimer = undefined;
  if (typeof document === 'undefined') return;
  const node = document.getElementById('toast');
  if (!node) return;
  node.classList.remove('show');
  node.textContent = '';
}

// Route changes should not carry a stale toast into the next page.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('hashchange', clearToast);
}

const copyTimers = new WeakMap();
export async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    if (!button) { toast('已复制到剪贴板'); return true; }
    const prev = copyTimers.get(button);
    if (prev) clearTimeout(prev.timer);
    const children = prev?.children ?? Array.from(button.childNodes);
    button.textContent = '已复制';
    const timer = setTimeout(() => {
      button.replaceChildren(...children);
      copyTimers.delete(button);
    }, 1600);
    copyTimers.set(button, { children, timer });
    return true;
  } catch {
    window.prompt('请手动复制', text);
    return false;
  }
}

const layers = ['posterModal', 'palette', 'detailPage', 'drawer'];
export function activeLayer() {
  return layers.find(id => document.getElementById(id)?.classList.contains('open'));
}

export function syncLayers() {
  const top = activeLayer();
  document.documentElement.style.overflow = top ? 'hidden' : '';
  document.body.style.overflow = top ? 'hidden' : '';
  for (const node of document.querySelectorAll('body > :is(main,#page,#gnav,#pocketNav,#drawer,#topBtn,#gfoot,#detailPage,#palette,#posterModal)')) {
    node.inert = top ? node.id !== top && !(top === 'drawer' && node.id === 'gnav') : layers.includes(node.id);
  }
}

export function trapFocus(event) {
  if (event.key !== 'Tab') return;
  const top = activeLayer();
  if (!top) return;
  const roots = top === 'drawer' ? '#gnav, #drawer' : '#' + top;
  const controls = Array.from(document.querySelectorAll(roots))
    .flatMap(root => Array.from(root.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')))
    .filter(el => el.tabIndex >= 0 && !el.disabled && !el.closest('[inert]') && el.getClientRects().length &&
      getComputedStyle(el).visibility !== 'hidden');
  const i = controls.indexOf(document.activeElement);
  if (i < 0 || (event.shiftKey ? i === 0 : i === controls.length - 1)) {
    event.preventDefault();
    controls[event.shiftKey ? controls.length - 1 : 0]?.focus({ preventScroll: true });
  }
}

// Defer full-resolution images well below the fold. Native lazy loading alone
// can fetch the entire next spread on fast connections. The parent reserves space.
export function revealPhotos(root, signal) {
  const slots = [...root.querySelectorAll('template[data-photo]')];
  const show = slot => slot.replaceWith(slot.content.cloneNode(true));
  if (!('IntersectionObserver' in globalThis)) return slots.forEach(show);
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const slot = entry.target.querySelector('template[data-photo]');
      if (slot) show(slot);
    }
  }, {rootMargin:'280px 0px'});
  slots.forEach(slot => observer.observe(slot.parentElement));
  signal?.addEventListener('abort', () => observer.disconnect(), {once:true});
}

// Each history entry owns its filter and visible rows. Always mount the saved
// batch synchronously so scroll and focus restoration can find the same link.
export function catalogBatches({ grid, more, status, unit, step, signal, card, remember, prepare }) {
  let matches = [];
  function append(limit) {
    const start = grid.childElementCount;
    const next = matches.slice(start, limit);
    grid.insertAdjacentHTML('beforeend', next.map(card).join(''));
    const shown = grid.childElementCount;
    const remaining = matches.length - shown;
    more.hidden = remaining === 0;
    more.setAttribute('aria-expanded', String(shown > step));
    more.textContent = '显示更多（还剩 ' + remaining + ' ' + unit + '）';
    status.textContent = '已显示 ' + shown + ' / ' + matches.length + ' ' + unit;
    remember(shown);
    if (start && next.length) {
      const first = grid.children[start];
      const link = first.matches('a') ? first : first.querySelector('a');
      link.focus({ preventScroll: true });
      link.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    return prepare?.([...grid.children].slice(start));
  }
  more.addEventListener('click', () => append(grid.childElementCount + step), { signal });
  return (rows, saved) => {
    matches = rows;
    grid.replaceChildren();
    return append(Number.isSafeInteger(saved) && saved > step ? saved : step);
  };
}
