import { esc } from '../../utils.js';

export function source(url, label) {
  try {
    const target = new URL(url);
    if (target.protocol === 'https:' && !target.username && !target.password)
      return `<a class="mt-source" href="${esc(target.href)}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`;
  } catch { /* Never create an unverified external destination. */ }
  return '来源待核';
}

export function calendarDate(row) {
  const [m,d] = row.startDate.slice(5).split('-');
  if (row.startDate === row.endDate) return m + '.' + d;
  return m + '.' + d + '–' + (m === row.endDate.slice(5,7) ? row.endDate.slice(8) : row.endDate.slice(5).replace('-', '.'));
}

export function select(key, label, entries, chosen = '') {
  const options = entries.map(([value, text]) =>
    `<option value="${esc(value)}"${value === chosen ? ' selected' : ''}>${esc(text)}</option>`);
  return `<label><span class="sr-only">${esc(label)}</span><select name="${key}"><option value="">${esc(label)}</option>${options.join('')}</select></label>`;
}

export const heading = (title, href, label) =>
  `<div class="mt-row"><h2>${title}</h2><a href="${href}">${label} →</a></div>`;

// Only enumerated controls go into the URL. Personal query text stays with this history entry.
export function controls(root, { key, params, signal }, fields, hint, filtered, render) {
  const state = history.state?.motionFilters;
  const restored = state?.key === key ? state : {};
  root.insertAdjacentHTML('beforeend', `<form class="mt-controls" role="search">
    <label><span class="sr-only">${hint}</span><input type="search" name="query" autocomplete="off" maxlength="80" placeholder="${hint}"></label>
    ${fields.map(([id, label, entries]) => select(id,label,entries,params.get(id))).join('')}
    <button type="reset">重置</button>
  </form><div class="mt-output"></div>`);
  const form = root.querySelector('.mt-controls');
  const out = root.querySelector('.mt-output');
  const search = form.elements.namedItem('query');
  search.value = typeof restored.query === 'string' ? restored.query.slice(0,80) : '';
  const stateFor = () => Object.fromEntries(new FormData(form));
  let limit = Number.isSafeInteger(restored.limit) && restored.limit > 0 ? restored.limit : 10;
  let day = restored.day || '';
  function update(save = true, focusRow = false) {
    const values = { ...stateFor(), day };
    if (save) {
      const query = new URLSearchParams();
      for (const [id] of fields) if (values[id]) query.set(id, values[id]);
      const url = '#/' + key + (query.size ? '?' + query : '');
      history.replaceState({ ...history.state, motionFilters: { key, query: search.value, limit, day } }, '', url);
    }
    const rows = filtered(values);
    out.innerHTML = render(rows.slice(0,limit), values, rows.length) +
      (!rows.length ? '<div class="mt-empty" role="status">没有匹配的收录。<button type="button" data-mt-reset>清除筛选</button></div>' : '') +
      (limit < rows.length ? `<button class="mt-more" type="button" data-mt-more>显示更多（还有 ${rows.length - limit} 项）</button>` : '');
    if (focusRow) out.querySelectorAll('[data-mt-item]')[limit - 10]?.focus({ preventScroll:true });
    return rows;
  }
  form.addEventListener('submit', e => e.preventDefault(), {signal});
  form.addEventListener('input', () => { day = ''; limit = 10; update(); }, {signal});
  function reset(e) {
    e.preventDefault();
    for (const control of form.querySelectorAll('input,select')) control.value = '';
    day = ''; limit = 10; update(); search.focus({preventScroll:true});
  }
  form.addEventListener('reset', reset, {signal});
  out.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.hasAttribute('data-mt-more')) { limit += 10; update(true,true); }
    if (btn.hasAttribute('data-mt-reset')) reset(e);
    if (btn.hasAttribute('data-mt-day')) {
      const selected = btn.dataset.mtDay;
      day = selected === day ? '' : selected;
      limit = 10; update();
      [...out.querySelectorAll('[data-mt-day]')].find(button => button.dataset.mtDay === selected)?.focus({preventScroll:true});
    }
  }, {signal});
  update(false);
  return () => filtered({ ...stateFor(), day });
}
