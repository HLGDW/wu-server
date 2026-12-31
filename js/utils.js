// Shared UI primitives. Content from feeds, the API and URL parameters is plain text.
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => entities[ch]);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A fragment alone is invisible to preview crawlers. A static share document
// carries the title and cover even without JS; the fragment keeps old links valid.
export function publicLink(href) {
  // Keep every custom state inside the fragment. Only the two public demo
  // opponents have a fixed share page. Never turn personal splits into a path.
  const route = typeof href === 'string' && href.startsWith('#/') ? href : '#/home';
  let key;
  if (route === '#/race-lab') key = 'race-lab';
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
