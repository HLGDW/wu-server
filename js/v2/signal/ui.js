import { esc, copyText, publicLink } from '../../utils.js';
import { listSaved } from '../../library.js';
import { getFeed } from '../feed.js';
import { follows, toggleFollow, wasRead } from '../personal.js';
import { day, deskNames, external, stamp, statusNames, stories } from './desk.js';

const summaryLabels = new Map([['feed','来源摘要'],['editor','编辑注'],['machine','机译']]);
const tabs = [
  ['latest','快讯'], ['pulse','热议'], ['people','人物'], ['companies','公司'], ['models','模型'],
  ['primer','知识库'], ['calendar','日历'], ['radar','双榜'], ['history','历史'], ['following','关注']
];

export function header(key, feed, title = 'AI 资讯') {
  const tab = key.split('/')[1];
  const updated = stamp(feed?.updated_at);
  const sub = key === 'ai' ? 'h1' : 'div';
  const current = tab === 'timeline' || tab === 'insights' || tab === 'item' ? 'latest' : tab;
  return `<header class="sig-mast">
    <div class="sig-edition">
      <${sub} class="sig-wordmark"><a href="#/ai"><span lang="en">SIGNAL</span> ${esc(title)}</a></${sub}>
      ${updated ? `<p>${updated} <span>北京时间</span></p>` : ''}
    </div>
    <nav aria-label="AI 分区">${tabs.map(([id,name]) =>
      `<a href="#/ai/${id}"${current === id ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
  </header>`;
}

export function pageTitle(title, description = '') {
  return `<div class="sig-heading"><h1>${esc(title)}</h1>${description ? `<p>${esc(description)}</p>` : ''}</div>`;
}
export const linkOut = (url, label) => external(url) ?
  `<a class="sig-external" href="${esc(external(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>` : '';

export function refURL(item, evidence = false) {
  const route = evidence || item.desk !== 'ai' ? '#/ledger/' : '#/ai/item/';
  return route + item.id + (day(item.edition) && item.kind !== 'archive' ? '?date=' + item.edition : '');
}

export async function readEdition({ key, signal, params }) {
  const wanted = day(params.get('date'));
  const id = key.startsWith('ledger/') || key.startsWith('ai/item/') ? key.split('/').at(-1) : null;
  const read = async date => {
    const feed = await getFeed(signal, date);
    const rows = stories(feed.items).map(row => ({ ...row, edition: day(feed.date) }));
    return { ...feed, rows };
  };
  // Prefer current corrections on saved links. A stable edition also resolves items that rotated out.
  if (wanted && !id) return read(wanted);
  let current;
  try {
    current = await read('latest');
  } catch (error) {
    if (signal?.aborted || !id || !wanted) throw error;
    return { ...await read(wanted), stale:true };
  }
  if (id && wanted && current.date !== wanted && !current.rows.some(r => r.id === id))
    return read(wanted);
  return current;
}

export function feedback(feed) {
  const delayed = Date.now() - Date.parse(feed.updated_at) > 26 * 3600000;
  if (!(feed.stale || delayed || feed.offline || feed.status === 'degraded')) return '';
  return `<p role="status" class="sig-alert">${feed.stale || feed.offline ? '正在阅读已保存的版本' :
    delayed ? '更新可能延迟' : '部分来源暂不可用'}，请留意每条消息的发布时间。 <button type="button" data-sig-retry>重新读取</button></p>`;
}

export function badge(item) {
  return `<span class="sig-trust" data-level="${item.status}">${statusNames[item.status]}</span>${item.corrected ? '<span class="sig-correction">已更正</span>' : ''}`;
}

export function sourceButton(item) {
  return `<button type="button" class="sig-origin" data-ledger-id="${item.id}" aria-haspopup="dialog" aria-label="查看来源与更正，${esc(item.title)}">来源 ${item.refs.length}</button>`;
}

export function follow(name) {
  if (!name || name.length > 80) return '';
  const selected = follows(name);
  return `<button type="button" class="sig-follow" data-sig-follow="${esc(name)}" aria-pressed="${selected}">${selected ? '已关注' : '关注'} ${esc(name)}</button>`;
}

export const savedHref = row => listSaved().find(record => record.href.split('?')[0] === refURL(row).split('?')[0])?.href;
export function save(row) {
  return `<button type="button" class="save-item" data-save="${esc(savedHref(row) || refURL(row))}" data-title="${esc(row.title.slice(0,230))}" data-kind="文章">收藏</button>`;
}

export function metrics(item) {
  if (!item.discussion || !item.snapshot || (item.comments == null && item.score == null)) return '';
  return `<span class="sig-snapshot">${[item.comments == null ? '' : item.comments + ' 条评论',item.score == null ? '' : item.score + ' 分'].filter(Boolean).join(' · ')}<small>${item.snapshot} 采样</small></span>`;
}

export function row(item, { evidence = false, labeled = false } = {}) {
  const read = typeof window !== 'undefined' && wasRead(item.id);
  const date = item.clock || '日期待核';
  return `<li class="sig-entry">
    <div class="sig-stamp">${item.clock ? `<time datetime="${esc(item.published_at)}">${date}</time>` : '日期待核'}
      ${labeled ? `<span>${deskNames[item.desk]}</span>` : ''}</div>
    <div class="sig-line">
      <a class="sig-title" href="${refURL(item, evidence)}"${read ? ' data-seen="1"' : ''}>${esc(item.title)}</a>
      <div class="sig-byline">${badge(item)}<span>${esc(item.source.name)}</span>${item.discussion ? metrics(item) : ''}
        ${evidence ? '' : sourceButton(item)}</div>
    </div></li>`;
}

export function brief(item, render = esc) {
  const type = summaryLabels.get(item.summary_type);
  return item.summary && item.summary !== item.title ?
    `<p class="sig-brief">${type ? `<small>${esc(type)}</small> ` : ''}${render(item.summary)}</p>` : '';
}

const notices = new Map([
  ['official','发布方的一手资料。性能与效果按发布方原话理解。'],
  ['confirmed','原始材料和佐证列在下方，可逐条核对。'],
  ['reported','报道内容归原媒体，后续有修订时保留更正记录。'],
  ['academic','预印本尚未经过同行评议。'],
  ['community','这是社区讨论。评论数和得分只反映采样时的讨论情况。'],
  ['opinion','仅代表原作者的判断。'],
  ['unconfirmed','这条消息仍待核实。'],
  ['estimated','估算结果和正式公布的数据可能有差异。']
]);
const actions = new Map([['first_seen','首次收录'],['publish','发布'],['correct','更正'],['correction','更正'],
  ['update','更新'],['confirm','确认'],['withdraw','撤回'],['verified','核验'],['suppressed','已撤下']]);

export function evidencePanel(item) {
  const verified = stamp(item.last_verified || item.last_verified_at || item.verified_at);
  const first = stamp(item.first_seen_at || item.fetched_at);
  return `<div class="sig-evidence">
    <div class="sig-byline">${badge(item)}${metrics(item)}</div>
    <p>${esc(notices.get(item.status) || '请核对来源和发布日期。')}</p>
    ${item.unavailable ? '<p class="sig-correction">原始链接可能已失效。</p>' : ''}
    <h2>原始出处</h2>
    <ul>${item.refs.map(ref => `<li>${linkOut(ref.url, ref.name)}
      <small>${esc(new URL(ref.url).hostname)} ${ref.published}</small>${ref.note ? `<p>${esc(ref.note)}</p>` : ''}</li>`).join('')}</ul>
    <h2>收录与更正</h2>
    <ol><li><time>${item.clock || '日期待核'}</time>原文发布</li>
    ${first ? `<li><time>${first}</time>收录</li>` : ''}
    ${verified ? `<li><time>${verified}</time>核对来源</li>` : ''}
    ${item.history.map(event => `<li><time>${stamp(event.at)}</time>${esc(actions.get(event.action) || event.action || '记录')}
      ${event.note || event.reason ? `<p>${esc(event.note || event.reason)}</p>` : ''}
      ${event.old != null || event.new != null ? `<p>${esc(event.old ?? '—')} → ${esc(event.new ?? '—')}</p>` : ''}
      ${linkOut(event.source_url,'更正来源')}</li>`).join('')}</ol>
    ${item.editor_notes ? `<p>${esc(item.editor_notes)}</p>` : ''}
    <p>${item.corrected ? '已更正，以上为当前收录信息。' : '暂无更正记录。'} 时间均为北京时间。</p>
    <div class="sig-actions"><button type="button" data-sig-copy="${refURL(item,true)}">复制来源链接</button>
      <a href="#/ledger">全部来源</a></div></div>`;
}

export function bind(view, rows, signal) {
  let dialog;
  const show = (opener, item) => {
    if (!item) return;
    dialog = document.createElement('dialog');
    dialog.className = 'sig-panel';
    dialog.setAttribute('aria-labelledby','sig-panel-title');
    dialog.innerHTML = `<div class="sig-panel-head"><h2 id="sig-panel-title">来源与更正</h2>
      <button autofocus type="button" data-sig-close>关闭</button></div>
      <h3>${esc(item.title)}</h3>${evidencePanel(item)}
      <a class="sig-deep" href="${refURL(item, true)}">查看完整记录</a>`;
    (view.querySelector('.signal') || view).append(dialog);
    dialog.addEventListener('close', event => {
      event.target.remove();
      if (!signal.aborted && opener.isConnected) opener.focus({ preventScroll: true });
    }, { once: true });
    dialog.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') dialog.close();
    });
    dialog.showModal();
  };
  signal.addEventListener('abort', () => dialog?.close(), { once:true });
  view.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (control?.hasAttribute('data-sig-close') || event.target === dialog) dialog.close();
    if (!control) return;
    const { ledgerId, sigCopy, sigFollow } = control.dataset;
    if (ledgerId) show(control, rows.find(row => row.id === ledgerId));
    if (control.hasAttribute('data-sig-retry')) location.reload();
    if (sigCopy) copyText(publicLink(sigCopy), control);
    if (sigFollow) {
      toggleFollow(sigFollow);
      for (const button of view.querySelectorAll('[data-sig-follow]')) {
        if (button.dataset.sigFollow !== sigFollow) continue;
        const active = follows(sigFollow);
        button.setAttribute('aria-pressed', String(active));
        button.textContent = (active ? '已关注 ' : '关注 ') + sigFollow;
      }
    }
  }, { signal });
}
