// One location can occur many times in the browser's Back/Forward list.
// Keep positions in this tab only. Preserve state owned by the shop and reader.
const visits = [];
let index = -1;
let serial = 0;
let lastHome, clicked;
const prefix = performance.timeOrigin + '/';
const actions = 'a[href^="#/"], button[data-to]';

document.addEventListener('click', event => {
  clicked = null;
  if (event.button || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
  const link = event.target.closest(actions);
  if (!link || link.target || link.hasAttribute('download')) return;
  clicked = link;
  setTimeout(() => { if (clicked === link) clicked = null; }, 1000);
  // A detail page can be reloaded before Back. Keep only the scroll offset
  // in this browser entry. Link text, URL parameters and form data stay out.
  history.replaceState({ ...history.state, hlgdwScroll: scrollY }, '');
}, true);

function snapshot() {
  const el = clicked?.isConnected ? clicked : document.activeElement;
  const point = { y: scrollY };
  if (!el?.closest('main, #page, #gfoot') || !el.matches(actions)) return point;
  const { top, bottom } = el.getBoundingClientRect();
  if (top >= innerHeight || bottom <= 0) return point;
  // A page module may rebuild its DOM. Keep a locator, never a detached node.
  const href = el.hash || el.dataset.to;
  const matches = [...document.querySelectorAll(actions)].filter(a => (a.hash || a.dataset.to) === href);
  point.focus = { id: el.id, href, order: matches.indexOf(el), top, height: innerHeight };
  return point;
}

// Native hashchange may lag several popstate events. Ignore stale URLs and
// duplicate notifications. A same-link synthetic event still resets to top.
export function needsVisit(event) {
  if (!event.newURL) return true;
  return event.newURL === location.href && history.state?.hlgdwVisit !== visits[index]?.id;
}

export function beginVisit({ url, type }) {
  const leaving = visits[index];
  const incoming = visits.findIndex(v => v.id === history.state?.hlgdwVisit);
  if (leaving && incoming !== index && document.documentElement.dataset.ready === 'true') {
    leaving.point = snapshot();
    if (leaving.home) lastHome = leaving.point;
  }
  clicked = null;
  if (incoming !== -1) {
    // Synthetic hashchange on a repeated link intentionally goes to the start.
    const same = incoming === index;
    index = incoming;
    return same ? null : visits[index].point;
  }

  // A previous document (or an evicted entry) may still have a position.
  // Its neighbours are unknown, so never treat them as safe Back targets.
  const saved = history.state?.hlgdwScroll;
  if (history.state?.hlgdwVisit) index = -1;
  const id = prefix + ++serial;
  history.replaceState({ ...history.state, hlgdwVisit: id }, '');
  // A standalone reader closes via location.replace(). Treat its parent as
  // the first page, or the next Back control could leave the site entirely.
  if (index === 0 && /^#\/(weekly|news|post)\//.test(leaving.url) &&
      (url === '#/weekly' || url === '#/track')) index = -1;
  visits.splice(index + 1);
  visits.push({ id, url, home: type === 'home' });
  if (visits.length > 80) visits.shift();
  index = visits.length - 1;
  if (Number.isFinite(saved)) return { y: saved };
  // Returning via the site logo is a new history entry, not a browser Back.
  return url === '#/home' && !leaving?.home ? lastHome : null;
}

export function restoreVisit(point) {
  const field = point.focus;
  let target;
  if (field) {
    target = (field.id && document.getElementById(field.id)) || [...document.querySelectorAll(actions)]
      .filter(a => (a.hash || a.dataset.to) === field.href)[field.order];
  }
  const rect = target?.getBoundingClientRect();
  // Ignore entry animation and hover offsets. Re-anchor after a real reflow,
  // e.g. when the user turned their phone while viewing the detail page.
  const rotated = rect?.height && field.height !== innerHeight && field.top >= innerHeight - 64;
  const anchor = rotated ? Math.max(72, (innerHeight - rect.height) / 2) : field?.top;
  const adjusted = rect?.height ? scrollY + rect.top - anchor : point.y;
  const top = Math.abs(adjusted - point.y) > 24 ? adjusted : point.y;
  scrollTo({ top, behavior: 'instant' });
  if (rect?.height) target.focus({ preventScroll: true });
}

// Intercept only known in-document traversals. Deep links without a previous
// page use the link's real parent URL, never history.back() to an external site.
export function followReturn(link) {
  if (index < 1 || history.state?.hlgdwVisit !== visits[index].id) return false;
  if (link.hasAttribute('data-route-back')) {
    history.back();
    return true;
  }
  const parent = link.hash;
  const current = visits[index].url;
  const event = parent === '#/track-desk' && current.startsWith('#/track/event/');
  const filteredList = ['#/store', '#/features', '#/region', '#/studio', '#/ai/real-test'].includes(parent);
  const detail = url => url.startsWith(parent + '/') || (!filteredList && url.startsWith(parent + '?'));
  if (!event && !detail(current)) return false;
  let before = index - 1;
  if (link.hasAttribute('data-return-list')) {
    while (before > 0 && detail(visits[before].url)) before--;
  }
  if (visits[before].url !== parent && !(filteredList && visits[before].url.startsWith(parent + '?'))) return false;
  history.go(before - index);
  return true;
}
