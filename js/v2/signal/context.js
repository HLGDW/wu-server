import { esc, toast } from '../../utils.js';
import { followed, toggleSubscription } from '../../x/signal-data.js';
import { linkOut } from './ui.js';

const paths = {person:'people?person=',company:'companies?company=',model:'models?model=',term:'primer?term='};
export const hrefFor = (type,id) => type === 'trace' ? '#/trace/' + encodeURIComponent(id) :
  '#/ai/' + paths[type] + encodeURIComponent(id);

export function subscribe(type, entry, selected = followed()) {
  const key = type + ':' + entry.id;
  const on = selected.has(key);
  return `<button type="button" class="sig-follow sx-sub" data-sx-follow="${esc(key)}" data-sx-name="${esc(entry.name)}"
    aria-pressed="${on}" aria-label="关注 ${esc(entry.name)}">${on ? '已关注' : '＋ 关注'}</button>`;
}

const termButton = (concept,text) => `<button type="button" aria-haspopup="dialog" data-sx-term="${esc(concept.id)}" class="sx-lookup">${esc(text)}</button>`;

// Match on plain text before escaping. Only the first instance of a concept becomes a control.
export function annotate(value, concepts) {
  const original = String(value ?? '');
  const all = new Map();
  for (const concept of concepts) {
    for (const word of [concept.term, concept.english, ...(Array.isArray(concept.aliases) ? concept.aliases : [])])
      if (typeof word === 'string' && word.length >= 2) all.set(word.toLowerCase(),concept);
  }
  if (!all.size) return esc(original);
  const alternatives = [...all.keys()].sort((a,b) => b.length-a.length).map(word => {
    const literal = word.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&');
    return (/^[a-z]/.test(word) ? '\\b' : '') + literal + (/[a-z]$/.test(word) ? '\\b' : '');
  });
  const pattern = new RegExp(alternatives.join('|'),'gi');
  let start = 0, html = '';
  const seen = new Set();
  for (const hit of original.matchAll(pattern)) {
    const concept = all.get(hit[0].toLowerCase());
    if (!concept || seen.has(concept.id)) continue;
    seen.add(concept.id);
    html += esc(original.slice(start,hit.index)) + termButton(concept,hit[0]);
    start = hit.index + hit[0].length;
  }
  return html + esc(original.slice(start));
}

export function card(concept, dialog = false) {
  const tag = dialog ? 'h2' : 'h1';
  return `<section class="sx-def">
    <p class="sx-eyebrow" lang="en">PRIMER　/　${esc(concept.english)}</p>
    <${tag} id="sx-term-name">${esc(concept.term)}</${tag}>
    <p>${esc(concept.oneLiner)}</p>
    <h3>读新闻时，看什么？</h3><p>${esc(concept.whyItMatters)}</p>
    <div class="sig-actions">${linkOut(concept.source.url,concept.source.name)}
      ${dialog ? `<a href="${hrefFor('term',concept.id)}">展开词条</a>` :
        `<button type="button" data-sig-copy="${hrefFor('term',concept.id)}">复制词条链接</button>`}
      ${concept.relatedTraceIds?.includes('deepseek') ? '<a href="#/trace/deepseek">追踪 DeepSeek 训练成本 →</a>' : ''}
    </div></section>`;
}

export function connections(item, data) {
  const linked = item.associations;
  const links = [['people','person'],['companies','company'],['models','model'],['concepts','term']].flatMap(([field,type]) =>
    data[field].filter(entry => linked?.[field]?.includes(entry.id)).map(entry =>
      type === 'term' ? termButton(entry,entry.term) : `<a href="${hrefFor(type,entry.id)}">${esc(entry.name)} →</a>`));
  if (linked?.traceId === 'deepseek') links.push('<a href="#/trace/deepseek">DeepSeek 成本追踪 →</a>');
  return links.length ? `<div class="sx-inline"><span>关联档案</span>${links.join('')}</div>` : '';
}

export function bindContext(view, data, signal, onChange) {
  let active;
  signal.addEventListener('abort',() => active?.close(),{once:true});
  view.addEventListener('click',event => {
    const opener = event.target.closest('[data-sx-term],[data-sx-follow]');
    if (!opener) return;
    const {sxTerm,sxFollow} = opener.dataset;
    if (sxFollow) {
      if (!toggleSubscription(sxFollow)) return toast('关注未保存，请检查浏览器存储或关注数量。');
      const selected = followed();
      for (const button of view.querySelectorAll('[data-sx-follow]')) {
        const on = selected.has(button.dataset.sxFollow);
        button.setAttribute('aria-pressed',String(on));
        button.textContent = on ? '已关注' : '＋ 关注';
      }
      toast((selected.has(sxFollow) ? '已关注 ' : '已取消关注 ') + opener.dataset.sxName);
      onChange?.(sxFollow);
      return;
    }
    const concept = data.concepts.find(c => c.id === sxTerm);
    if (!concept || active?.open) return;
    const dialog = document.createElement('dialog');
    active = dialog;
    dialog.className = 'sig-panel sx-dictionary';
    dialog.setAttribute('aria-labelledby','sx-term-name');
    dialog.innerHTML = `<div class="sig-panel-head"><a href="#/ai/primer">AI 知识库</a>
      <button type="button" autofocus>关闭</button></div>${card(concept,true)}`;
    dialog.querySelector('button').addEventListener('click',() => dialog.close());
    dialog.addEventListener('click',e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown',e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') dialog.close();
    });
    dialog.addEventListener('close',() => {
      dialog.remove();
      if (!signal.aborted && opener.isConnected) opener.focus({preventScroll:true});
    }, {once:true});
    (view.querySelector('.signal') || view).append(dialog);
    dialog.showModal();
  },{signal});
}
