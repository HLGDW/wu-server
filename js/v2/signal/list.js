import { followed, intersects } from '../../x/signal-data.js';
import { esc } from '../../utils.js';
import { listSaved } from '../../library.js';
import { following, wasRead } from '../personal.js';
import { deskNames, filterRows, statusNames } from './desk.js';
import { row, refURL } from './ui.js';

// On compact screens the search stays in sight, while secondary facets expand in place.
export function toggleFilters(form, state, signal) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'sig-filter-toggle';
  const fields = document.createElement('div');
  fields.className = 'sig-fields';
  fields.id = 'sig-filter-fields';
  toggle.setAttribute('aria-controls',fields.id);
  fields.append(...[...form.children].filter(el => !el.matches('.sig-search')));
  form.append(toggle,fields);
  function sync() {
    const count = [...form.querySelectorAll('select')].filter(field => field.value).length;
    toggle.textContent = (state.expanded ? '收起' : '筛选') + (count ? ' ' + count : '');
    toggle.setAttribute('aria-expanded',String(!!state.expanded));
  }
  toggle.addEventListener('click',() => { state.expanded = !state.expanded; sync(); },{ signal });
  form.addEventListener('input',sync,{ signal });
  form.addEventListener('reset',sync,{ signal });
  sync();
}

// Preserve the state of an individual visit, including the expanded count. Never share typed queries.
const visits = new Map();
const limit = 12;
function select(name, label, choices, value) {
  return `<label><span class="sr-only">${esc(label)}</span><select name="${name}">
    <option value="">${esc(label)}</option>${choices.map(([id, text]) =>
      `<option value="${esc(id)}"${value === id ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
}
const options = values => [...new Set(values)].filter(Boolean).map(value => [value, value]);

export function articles(view, rows, route, mode = 'latest') {
  const { signal, params } = route;
  const root = view.querySelector('.sig-browser');
  const ledger = mode === 'ledger';
  const timeline = mode === 'timeline' || mode === 'calendar';
  const visit = history.state?.hlgdwVisit;
  const state = visits.get(visit) || { count: limit, q:'', seen: new Set(rows.filter(item => wasRead(item.id)).map(r => r.id)) };
  if (visit) {
    visits.set(visit, state);
    if (visits.size > 80) visits.delete(visits.keys().next().value);
  }
  const fields = [
    ['when','所有月份',options(rows.map(r => r.day.slice(0,7)).sort().reverse())],
    ['source','全部来源',options(rows.flatMap(r => r.refs.map(ref => ref.name))).sort((a,b) => a[0].localeCompare(b[0]))],
    ledger ? ['desk','全部频道',Object.entries(deskNames).filter(([key]) => rows.some(r => r.desk === key))] :
      ['category','全部主题',options(rows.map(r => r.category))],
    ['status','全部状态',[...Object.entries(statusNames).filter(([key]) => rows.some(r => r.status === key)), ['corrected','已更正']]],
    ['scope','全部消息',[['follow','已关注'],['unread','未读'],['saved','已收藏']]]
  ];
  if (!state.initialized) {
    for (const [name,,choices] of fields)
      state[name] = choices.some(([id]) => id === params.get(name)) ? params.get(name) : '';
    state.initialized = true;
  }
  root.innerHTML = `<form class="sig-filters" role="search">
    <label class="sig-search"><span class="sr-only">搜索标题、来源与主题</span>
      <input type="search" name="q" maxlength="100" placeholder="搜索标题、来源与主题" value="${esc(state.q)}"></label>
    ${fields.map(([name,label,choices]) => select(name,label,choices,state[name])).join('')}
    <button type="reset">清除</button>
    </form><p class="sig-count" role="status"></p>
    <div class="sig-items"></div><button class="sig-more" type="button">显示更多</button>`;
  const form = root.querySelector('form');
  const count = root.querySelector('.sig-count');
  const items = root.querySelector('.sig-items');
  const more = root.querySelector('.sig-more');
  function paint() {
    const saved = new Set(listSaved().map(entry => entry.href.split('?')[0]));
    const topics = new Set(following());
    const selected = followed();
    const filtered = filterRows(rows, state).filter(item => {
      if (state.scope === 'unread') return !state.seen.has(item.id);
      if (state.scope === 'follow') return intersects(item.associations,selected) || [item.topic,item.source.name,item.category,...item.tags].some(topic => topics.has(topic));
      if (state.scope === 'saved') return saved.has(refURL(item, ledger).split('?')[0]) || saved.has(refURL(item).split('?')[0]);
      return true;
    });
    const visible = filtered.slice(0,state.count);
    count.textContent = `已显示 ${visible.length} / ${filtered.length} 条`;
    let month = '';
    const markup = visible.map(item => {
      const head = timeline && month !== item.day.slice(0,7);
      month = item.day.slice(0,7);
      return (head ? `<li class="sig-month"><h2>${month}</h2></li>` : '') + row(item, { evidence: ledger, labeled: ledger });
    }).join('');
    items.innerHTML = markup ? `<ul class="sig-lines${timeline ? ' sig-timeline' : ''}">${markup}</ul>` :
      `<p class="sig-empty">${state.scope === 'follow' ? '没有匹配的消息。打开一条详情可关注来源或主题。' :
        '当前条件下暂无消息。'}<button type="button" data-sig-clear>查看全部</button></p>`;
    more.hidden = visible.length >= filtered.length;
    more.textContent = `显示更多 · 剩余 ${filtered.length - visible.length} 条`;
  }
  const update = () => {
    for (const [name, value] of new FormData(form)) state[name] = value;
    state.count = limit;
    paint();
  };
  form.addEventListener('submit', event => { event.preventDefault(); update(); }, { signal });
  form.addEventListener('input',update,{signal});
  form.addEventListener('reset', event => {
    event.preventDefault();
    for (const control of form.querySelectorAll('input,select')) control.value = '';
    state.seen = new Set(rows.filter(r => wasRead(r.id)).map(r => r.id));
    update();
    form.querySelector('input').focus({ preventScroll:true });
  },{signal});
  root.addEventListener('click',event => {
    if (event.target.closest('[data-sig-clear]')) form.reset();
  },{signal});
  more.addEventListener('click', () => {
    const old = state.count;
    state.count += limit;
    paint();
    items.querySelectorAll('.sig-title')[old]?.focus({ preventScroll:true });
  }, {signal});
  toggleFilters(form,state,signal);
  paint();
}
