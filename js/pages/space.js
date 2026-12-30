import { esc, storageGet, toast } from '../utils.js';
import { getData } from '../api.js';
import { resolveArticle } from '../content.js';
import { movement, validateRanks } from '../ranks.js';
import { makeCatalog, modelHref, modelId } from './ai.js';
import {
  getResume, kinds, listSaved, localKey, localList, managedKeys, notifyLibraryChange, validList
} from '../library.js';

const backupType = 'HLGDW-space';
const bytesLimit = 3 * 1024 * 1024;
const labels = {
  saved: '收藏与关注', reading: '阅读进度', recent: '最近浏览', pb: '田径成绩',
  ranks: '榜单快照', search: '搜索历史'
};
// 只在当前标签页记住该次访问的内部列表位置，整页位置由路由管理。
const shelfVisits = new Map();
const historyKeys = ['reading', 'recent', 'search'];
const watchBoards = [['aa', '综合能力榜'], ['arena', '人类盲测榜']];

function dataSnapshot(names = managedKeys) {
  return Object.fromEntries(names.map(name => [name, localStorage.getItem(localKey(name))]));
}

function envelope(snapshot) {
  return {
    type: backupType, version: 1, created: new Date().toISOString(),
    data: Object.fromEntries(managedKeys.map(name => [name, JSON.parse(snapshot[name] ?? '[]')]))
  };
}

export async function validBackup(backup) {
  const data = backup?.data;
  if (backup?.type !== backupType || backup.version !== 1 || !data ||
      !managedKeys.every(name => Array.isArray(data[name])) ||
      Object.keys(data).length !== managedKeys.length) return false;
  if (!['saved','reading','recent'].every(name => validList(data[name], name))) return false;
  if (data.search.length > 30 || !data.search.every(s => typeof s === 'string' && s.length <= 256)) return false;
  if (data.pb.length && !(await import('./pb.js')).validatePB(data.pb)) return false;
  if (data.ranks.length && !(await import('../ranks.js')).validateRanks(data.ranks)) return false;
  return true;
}

// 只替换预览中列出的项目。先校验有无其他标签页的新记录，配额不足时恢复旧值。
function replaceData(previous, next) {
  const names = Object.keys(previous);
  if (names.some(name => localStorage.getItem(localKey(name)) !== previous[name])) {
    throw new Error('另一处刚更新了数据，请重新确认。');
  }
  const remove = () => names.forEach(name => localStorage.removeItem(localKey(name)));
  const write = source => {
    for (const name of names) {
      if (source[name] != null) localStorage.setItem(localKey(name), source[name]);
    }
  };
  try {
    remove();
    if (next) write(Object.fromEntries(names.map(name => [name, JSON.stringify(next[name])])));
  } catch {
    remove();
    write(previous);
    throw new Error('写入失败，已恢复原记录。请检查浏览器剩余空间。');
  }
  notifyLibraryChange(names);
}

async function exportData() {
  const backup = envelope(dataSnapshot());
  if (!(await validBackup(backup))) throw new Error('数据格式异常');
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  if (blob.size > bytesLimit) throw new Error('数据量过大');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'HLGDW-space-' + backup.created.slice(0, 10) + '.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function recordCount(name) {
  try {
    const records = JSON.parse(storageGet(localKey(name), '[]'));
    return Array.isArray(records) ? records.length : 0;
  } catch { return 0; }
}

function followedModels() {
  return listSaved().filter(item => item.kind === '模型');
}

function watchedId(href) {
  if (typeof href !== 'string' || !/^#\/ai(?:-ranking)?\?/.test(href)) return '';
  try {
    return new URLSearchParams(href.slice(href.indexOf('?') + 1)).get('model') || '';
  } catch { return ''; }
}

// 只读本机快照；格式异常时不覆盖、不补造，仅标记为数据不足。
function readSnapshots() {
  try {
    const rows = JSON.parse(storageGet(localKey('ranks'), '[]'));
    return validateRanks(rows) ? { state: 'ok', rows } : { state: 'invalid', rows: [] };
  } catch {
    return { state: 'invalid', rows: [] };
  }
}

function latestSnapshot(data) {
  try {
    const ids = key => data.boards[key].models.map((model, index) =>
      model.rank === index + 1 ? modelId(model) : null);
    const row = { date: data.updatedAt, aa: ids('aa'), arena: ids('arena') };
    return validateRanks([row]) ? row : null;
  } catch { return null; }
}

// 只找比当前榜单日期更早的最近一期本机快照，同日记录不当作更早历史。
function earlierSnapshot(rows, date) {
  const exact = rows.findIndex(row => row.date === date);
  if (exact >= 0) return exact > 0 ? rows[exact - 1] : null;
  for (let index = rows.length - 1; index >= 0; index--) {
    if (rows[index].date < date) return rows[index];
  }
  return null;
}

function changeOf(delta) {
  if (delta.text === '新上榜' || delta.text === '新入榜') return { kind: 'new', text: '新上榜' };
  if (delta.text.startsWith('↑') || delta.text.startsWith('↓')) {
    return { kind: delta.kind, text: delta.text + ' 位' };
  }
  return { kind: delta.kind, text: delta.text };
}

function boardMarkup(key, label, rank, change) {
  const rankHtml = rank
    ? `<strong class="space-watch-rank">第 ${esc(rank)} 名</strong>`
    : '<strong class="space-watch-rank is-out">未入前 20</strong>';
  let move = '';
  if (change) {
    const spoken = change.kind === 'up' ? '<span class="sr-only">上升</span>'
      : change.kind === 'down' && change.text.startsWith('↓') ? '<span class="sr-only">下降</span>' : '';
    move = `<span class="space-watch-move is-${change.kind}">${spoken}${esc(change.text)}</span>`;
  }
  return `<div class="space-watch-board" data-board="${key}">
    <span class="space-watch-label">${label}</span>
    <div class="space-watch-value">${rankHtml}${move}</div>
  </div>`;
}

function watchRowMarkup(entry, context) {
  const id = watchedId(entry.href);
  const item = id && context.catalog ? context.catalog.get(id) : null;
  const title = item?.name || entry.title;
  const name = id
    ? `<a class="space-watch-name" href="${esc(modelHref(id))}" data-model-link="${esc(id)}">${esc(title)}</a>`
    : `<span class="space-watch-name">${esc(title)}</span>`;
  let note = '';
  if (context.state === 'ready') {
    note = !id ? '关注记录缺少模型 ID' : item
      ? [item.provider, item.license].filter(Boolean).join(' · ') : '本期双榜未收录';
  } else if (context.state === 'insufficient') note = '榜单数据暂不可用';
  const cells = watchBoards.map(([key, label]) => {
    if (context.state !== 'ready' || !id) {
      return `<div class="space-watch-board" data-board="${key}">
        <span class="space-watch-label">${label}</span>
        <div class="space-watch-value"><strong class="space-watch-rank is-out">数据不足</strong></div>
      </div>`;
    }
    const model = item?.ranks?.[key];
    const rank = Number.isInteger(model?.rank) ? model.rank : null;
    let change;
    if (context.current && context.snapshots.state === 'ok') {
      change = context.previous
        ? changeOf(movement([context.previous, context.current], key, id, model))
        : { kind: 'unknown', text: '暂无对照' };
    } else change = { kind: 'insufficient', text: '数据不足' };
    if (!rank && change.text === '未入前 20') change = null;
    return boardMarkup(key, label, rank, change);
  }).join('');
  return `<li class="space-watch-row" data-watch-row="${esc(id)}">
    <div class="space-watch-model">${name}${note ? `<small>${esc(note)}</small>` : ''}</div>${cells}
  </li>`;
}

function watchModel(saved, status, data) {
  if (status !== 'ready') return { saved, state: status === 'error' ? 'insufficient' : 'loading' };
  let catalog;
  try { catalog = makeCatalog(data?.boards); }
  catch { return { saved, state: 'insufficient' }; }
  const snapshots = readSnapshots();
  const current = latestSnapshot(data);
  const previous = current && snapshots.state === 'ok' ? earlierSnapshot(snapshots.rows, current.date) : null;
  const updatedAt = /^\d{4}-\d{2}-\d{2}$/.test(data?.updatedAt || '') ? data.updatedAt : '';
  return { saved, state: 'ready', catalog, snapshots, current, previous, updatedAt };
}

function resumeMarkup() {
  const entry = getResume();
  const article = resolveArticle(entry?.href)?.article;
  const href = entry?.href || '#/weekly';
  const title = entry?.title || '打开本期周刊';
  return `<a id="spaceContinue" class="space-lead" href="${esc(href)}" title="${esc(title)}">
    <img width="720" height="360" src="${esc(article?.img || '/hero-relay.jpg')}" alt="">
    <div class="space-lead-copy">
      <span>${entry ? '继续阅读 · 已读 ' + entry.percent + '%' : '每周发布'}</span>
      <strong>${esc(title)}</strong>
    </div>
    <span class="space-lead-arrow" aria-hidden="true">→</span>
    ${entry ? `<progress aria-hidden="true" max="100" value="${entry.percent}"></progress>` : ''}
  </a>`;
}

function recentMarkup(order) {
  const recent = localList('recent');
  // 刚点过的项目会被写到历史首位。返回时维持点击前的顺序，避免焦点被列表裁掉。
  if (order?.length) recent.sort((a, b) => order.indexOf(a.href) - order.indexOf(b.href));
  const progress = new Map(localList('reading').map(item => [item.href, item]));
  if (!recent.length) return '<p class="space-empty">打开过的文章和栏目会留在这里，最多显示 30 条。</p>';
  return `<ol class="space-list">${recent.map(item => {
    const read = progress.get(item.href);
    const time = new Date(item.at);
    const label = read?.done ? '已读' : read?.percent ? '读到 ' + read.percent + '%' :
      (time.getMonth() + 1) + ' 月 ' + time.getDate() + ' 日';
    return `<li><a id="spaceRecent-${encodeURIComponent(item.href)}" href="${esc(item.href)}">${esc(item.title)}</a>
      <time datetime="${time.toISOString()}">${label}</time></li>`;
  }).join('')}</ol>`;
}

function savedMarkup(saved, filter) {
  if (!saved.length) {
    return `<div class="space-empty">
      <p>点一下「收藏」，下次就能在这里找到。</p>
      <div class="space-links"><a href="#/track">看赛历</a><a href="#/notes">制作手记</a>
        <a href="#/store">逛好物</a><a href="#/workflows">找工作流</a></div>
    </div>`;
  }
  const available = ['全部', ...kinds.filter(kind => saved.some(item => item.kind === kind))];
  const subset = filter === '全部' ? saved : saved.filter(item => item.kind === filter);
  return `<div class="space-filters" role="group" aria-label="筛选收藏类别">
      ${available.map(kind => `<button type="button" data-filter="${kind}" aria-pressed="${kind === filter}">${kind}</button>`).join('')}
    </div>
    <ul class="space-list">${subset.map(({ href, kind, title }) => `<li>
      <a id="spaceSaved-${encodeURIComponent(href)}" href="${esc(href)}"><small>${esc(kind)}</small>${esc(title)}</a>
      <button type="button" class="save-item" data-save="${esc(href)}" data-kind="${esc(kind)}" data-title="${esc(title)}">
        ${kind === '模型' ? '已关注' : '已收藏'}
      </button></li>`).join('')}</ul>`;
}

export default function space(view, { signal }) {
  view.innerHTML = `<div class="space-head">
      <div><h1>我的空间</h1>
        <p>只保存在此浏览器。换设备前请先备份。</p>
        <nav class="space-quick" aria-label="我的空间分区">
          <button type="button" data-section="Shelf">收藏</button>
          <button type="button" data-section="History">最近浏览</button>
          <button type="button" data-section="Watch">排名变化</button>
          <button type="button" data-section="Data">备份管理</button>
        </nav>
      </div>
      <div id="spaceResume"></div>
    </div>
    <div class="space-columns">
      <section aria-labelledby="spaceShelf">
        <div class="space-title"><h2 id="spaceShelf" tabindex="-1">我的收藏 <span id="spaceCount"></span></h2></div>
        <div id="spaceSaved"></div>
      </section>
      <div>
        <a href="#/pb" class="space-pb"><h2>田径成绩</h2><span id="spacePB"></span></a>
        <section aria-labelledby="spaceHistory">
          <div class="space-title">
            <h2 id="spaceHistory" tabindex="-1">最近浏览</h2>
            <button type="button" id="spaceHistoryClear">清除历史</button>
          </div>
          <div id="spaceRecent"></div>
        </section>
      </div>
    </div>
    <section class="space-watch" aria-labelledby="spaceWatch">
      <div class="space-title">
        <h2 id="spaceWatch" tabindex="-1">关注的模型 · 排名变化 <span id="spaceWatchCount"></span></h2>
        <span class="space-watch-meta" id="spaceWatchMeta"></span>
      </div>
      <div id="spaceWatchBody"></div>
    </section>
    <section class="space-data" aria-labelledby="spaceData">
      <div><h2 id="spaceData" tabindex="-1">备份与数据管理</h2>
        <p>备份包含收藏、关注、阅读进度、历史记录、田径成绩和榜单快照。请妥善保管。</p>
      </div>
      <div class="space-controls">
        <button type="button" id="spaceExport" class="btn ghost">导出数据</button>
        <button type="button" id="spaceImport" class="btn ghost">导入备份</button>
        <input type="file" hidden id="spaceImportFile" accept=".json,application/json" aria-label="选择空间备份">
        <button type="button" id="spaceClear">清除空间数据</button>
      </div>
      <div class="space-review" id="spaceReview" hidden>
        <p id="spacePrompt"></p>
        <div class="space-controls">
          <button type="button" class="btn ghost" id="spaceCancel" aria-describedby="spacePrompt">取消</button>
          <button type="button" class="btn primary" id="spaceConfirm" aria-describedby="spacePrompt">确认</button>
        </div>
      </div>
      <p id="spaceStatus" role="status"></p>
    </section>`;
  const el = id => view.querySelector('#space' + id);
  const on = (target, type, listener) => target.addEventListener(type, listener, { signal });
  const visit = history.state?.hlgdwVisit;
  const previous = shelfVisits.get(visit);
  let filter = previous?.filter || '全部';
  let recentOrder = previous?.recentOrder;
  on(el('Recent'), 'click', event => {
    if (event.target.closest('a')) recentOrder = [...el('Recent').querySelectorAll('a')].map(a => a.hash);
  });
  const list = id => el(id).querySelector('.space-list');
  signal.addEventListener('abort', () => {
    if (!visit) return;
    shelfVisits.set(visit, { filter, recentOrder, saved: list('Saved')?.scrollTop, recent: list('Recent')?.scrollTop });
    if (shelfVisits.size > 20) shelfVisits.delete(shelfVisits.keys().next().value);
  }, { once: true });
  on(view.querySelector('.space-quick'), 'click', event => {
    const section = event.target.closest('button')?.dataset.section;
    if (!section) return;
    const heading = el(section);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start' });
  });
  function renderSaved() {
    const rows = listSaved();
    const reset = filter !== '全部' && !rows.some(record => record.kind === filter);
    if (reset) filter = '全部';
    const focused = document.activeElement;
    const holder = el('Saved');
    const index = Array.from(holder.querySelectorAll('.save-item')).indexOf(focused);
    const inShelf = holder.contains(focused);
    el('Count').textContent = rows.length;
    const position = reset ? 0 : list('Saved')?.scrollTop;
    holder.innerHTML = savedMarkup(rows, filter);
    if (position && list('Saved')) list('Saved').scrollTop = position;
    if (inShelf) {
      const actions = reset ? [] : holder.querySelectorAll('.save-item');
      const fallback = holder.querySelector('[data-filter][aria-pressed="true"]') || el('Shelf');
      (actions[Math.min(actions.length - 1, index)] || fallback).focus({ preventScroll: true });
    }
  }
  function renderRecent() {
    const position = list('Recent')?.scrollTop;
    const resume = el('Resume');
    const leadFocused = resume.contains(document.activeElement);
    const recentFocus = el('Recent').contains(document.activeElement) && document.activeElement.hash;
    resume.innerHTML = resumeMarkup();
    el('Recent').innerHTML = recentMarkup(recentOrder);
    if (position && list('Recent')) list('Recent').scrollTop = position;
    if (leadFocused) resume.querySelector('a').focus({ preventScroll: true });
    if (recentFocus) {
      const link = [...el('Recent').querySelectorAll('a')].find(a => a.hash === recentFocus);
      (link || el('History')).focus({ preventScroll: true });
    }
  }
  function renderPB() {
    const count = recordCount('pb');
    el('PB').textContent = count ? count + ' 条记录 →' : '记一次成绩 →';
  }
  let watch = { status: 'idle', data: null };
  function loadWatch() {
    getData('llm-top20').then(data => {
      if (signal.aborted) return;
      watch = { status: 'ready', data };
      renderWatch();
    }).catch(() => {
      if (signal.aborted) return;
      watch = { status: 'error', data: null };
      renderWatch();
    });
  }
  function renderWatch() {
    const saved = followedModels();
    const context = saved.length ? watchModel(saved, watch.status, watch.data) : { saved, state: 'empty' };
    const holder = el('WatchBody');
    const focused = document.activeElement;
    const inWatch = holder.contains(focused);
    const modelFocus = inWatch ? focused?.dataset?.modelLink || '' : '';
    el('WatchCount').textContent = saved.length ? saved.length : '';
    el('WatchMeta').textContent = context.state === 'ready' && context.updatedAt ? '榜单日期 ' + context.updatedAt : '';
    if (context.state === 'empty') {
      holder.removeAttribute('aria-busy');
      holder.innerHTML = `<div class="space-empty space-watch-empty">
        <p>在 AI 双榜关注模型后，这里会显示名次和变化。</p>
        <div class="space-links"><a href="#/ai">AI 双榜</a><a href="#/ai-desk">AI 动态</a></div>
      </div>`;
    } else if (context.state === 'loading') {
      holder.setAttribute('aria-busy', 'true');
      holder.innerHTML = '<p class="space-empty">正在读取双榜数据…</p>';
    } else {
      holder.removeAttribute('aria-busy');
      const retry = context.state === 'insufficient'
        ? `<div class="space-watch-status" role="status">
            <p>暂时读不到最新排名。你的关注记录仍保留在本机。</p>
            <button type="button" class="btn ghost" data-watch-retry>重试读取榜单</button>
          </div>` : '';
      holder.innerHTML = `${retry}<ul class="space-watch-list">${saved.map(entry => watchRowMarkup(entry, context)).join('')}</ul>
        <div class="space-watch-foot"><p>当前排名与上一次在本机查看的榜单对比，未访问的期次不补记。</p>
          <div class="space-links"><a href="#/ai">AI 双榜</a><a href="#/ai-desk">AI 动态</a></div></div>`;
    }
    if (inWatch) {
      const link = modelFocus
        ? Array.from(holder.querySelectorAll('[data-model-link]')).find(node => node.dataset.modelLink === modelFocus) : null;
      (link || el('Watch')).focus({ preventScroll: true });
    }
  }
  function syncWatch() {
    if (followedModels().length && watch.status === 'idle') {
      watch = { status: 'loading', data: null };
      loadWatch();
    }
    renderWatch();
  }
  renderSaved();
  renderRecent();
  renderPB();
  if (previous?.saved && list('Saved')) list('Saved').scrollTop = previous.saved;
  if (previous?.recent && list('Recent')) list('Recent').scrollTop = previous.recent;
  syncWatch();
  on(window, 'hlgdw:saves', renderSaved);
  on(window, 'hlgdw:saves', syncWatch);
  on(window, 'hlgdw:ranks', renderWatch);
  on(window, 'hlgdw:reading', renderRecent);
  on(window, 'hlgdw:recent', renderRecent);
  on(window, 'hlgdw:pb', renderPB);
  on(el('WatchBody'), 'click', event => {
    if (!event.target.closest('[data-watch-retry]') || watch.status === 'loading') return;
    watch = { status: 'loading', data: null };
    renderWatch();
    loadWatch();
  });
  on(el('Saved'), 'click', event => {
    const key = event.target.closest('[data-filter]')?.dataset.filter;
    if (key) {
      filter = key;
      list('Saved').scrollTop = 0;
      renderSaved();
    }
  });

  let pending, generation = 0;
  const status = message => { el('Status').textContent = message; };
  function cancel() {
    generation++;
    const trigger = pending?.trigger;
    pending = null;
    el('Review').hidden = true;
    trigger?.focus();
  }
  function preview(trigger, message, names, data) {
    pending = { trigger, previous: dataSnapshot(names), data };
    status('');
    el('Prompt').textContent = message;
    el('Confirm').textContent = data ? '确认替换' : '确认清除';
    el('Review').hidden = false;
    el('Cancel').focus();
  }
  on(el('Cancel'), 'click', cancel);
  on(view, 'keydown', event => {
    if (event.key === 'Escape' && pending) { event.preventDefault(); cancel(); }
  });
  on(el('Confirm'), 'click', () => {
    if (!pending) return;
    try {
      replaceData(pending.previous, pending.data);
      recentOrder = null;
      shelfVisits.clear();
      if (pending.data) renderRecent();
      const message = pending.data ? '已恢复备份。' : '已清除所选数据。';
      status(message);
      toast(message);
    } catch (error) { status(error.message || '浏览器无法写入，请检查存储权限。'); }
    cancel();
  });
  on(el('Export'), 'click', async () => {
    try { await exportData(); status('已请求下载 JSON 备份。请确认文件保存成功。'); }
    catch { status('未能导出。请检查本地记录是否完整，以及浏览器存储权限。'); }
  });
  on(el('Import'), 'click', () => { cancel(); el('ImportFile').click(); });
  on(el('ImportFile'), 'change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    cancel();
    const job = generation;
    status('正在检查备份…');
    try {
      if (file.size > bytesLimit) throw new Error();
      const backup = JSON.parse(await file.text());
      if (!await validBackup(backup)) throw new Error();
      if (job !== generation || signal.aborted) return;
      const summary = managedKeys.map(key => labels[key] + ' ' + backup.data[key].length).join('、');
      preview(el('Import'), `备份含${summary}。确认后将替换上述全部本机记录，建议先导出当前数据。`,
        managedKeys, backup.data);
    } catch {
      if (job === generation) status('未能导入。请选择 3 MB 内的完整空间备份，并检查存储权限。原记录未改动。');
    }
  });
  for (const id of ['HistoryClear', 'Clear']) {
    on(el(id), 'click', () => {
      cancel();
      try {
        const all = id === 'Clear';
        preview(el(id), all ? '清除本机全部空间数据，包括收藏、田径成绩、榜单快照和所有历史。此操作无法撤销。'
          : '清除浏览、搜索历史和阅读进度，保留收藏、成绩与榜单快照。此操作无法撤销。',
        all ? managedKeys : historyKeys);
      } catch { status('浏览器无法访问本地数据，请检查存储权限。'); }
    });
  }
  try { dataSnapshot(); }
  catch { status('此浏览器已禁用本地存储，记录无法保存或导出。'); }
}
