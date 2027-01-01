import { freshness } from '../decision.js';
import { getData } from '../api.js';
import { listSaved } from '../library.js';
import { historyFor, movement, recordRanks, modelId } from '../ranks.js';
import { copyText, esc, navigateTo, toast } from '../utils.js';
import { makePoster } from '../poster.js';

const sections = [
  ['ai', '双榜'], ['lab/intelligence', '模型图鉴'], ['ai/real-test', '工程实测'], ['ai-assistant', '决策台'],
  ['ai-desk', 'AI 动态'], ['workflows', '工作流'], ['field-notes', '工具档案']
];

export function aiSections(current) {
  return `<nav class="ai-sections" aria-label="AI 分区">${sections.map(([route, name]) =>
    `<a href="#/${route}"${route === current ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>`;
}

// 与路由共用访问编号。仅在当前标签页的内存中保留筛选条件，避免逐字改写浏览器历史。
const views = new Map();
export function aiVisit() {
  const id = history.state?.hlgdwVisit;
  return {
    prior: views.get(id),
    rememberAI(state) {
      if (!id) return;
      views.set(id, state);
      if (views.size > 80) views.delete(views.keys().next().value);
    }
  };
}

const BOARDS = {
  aa: { label: '综合能力榜', source: 'Artificial Analysis', route: '#/ai/aa', host: 'artificialanalysis.ai' },
  arena: { label: '人类盲测榜', source: 'Arena Text', route: '#/ai/arena', host: 'arena.ai' }
};
const FILTERS = new Map([
  ['全部', () => true],
  ['闭源旗舰', model => model.license === '闭源'],
  ['开源权重', model => model.license === '开源'],
  ['国产模型', model => model.region === '国产'],
  ['已关注', (model, saved) => saved.has(modelHref(modelId(model)))]
]);
const LIMIT = 3;
const SITE = 'https://hlgdw.pages.dev/';
const MISSING = '待补充点评';
const autoNote = 'Arena 人类偏好投票综合排名靠前，值得实测。';

export { modelId };

function present(value) {
  return value != null && String(value).trim() !== '' && value !== '—';
}

export function makeCatalog(boards) {
  const catalog = new Map();
  for (const key of Object.keys(BOARDS)) {
    const models = boards?.[key]?.models;
    if (!Array.isArray(models)) throw new Error('榜单数据暂不可用');
    for (const model of models) {
      const id = modelId(model);
      if (!id || !model.name) continue;
      if (!catalog.has(id)) catalog.set(id, { id, name: model.name, ranks: {}, tags: new Set() });
      const item = catalog.get(id);
      item.ranks[key] = model;
      for (const field of ['provider', 'region', 'license', 'contextWindow']) {
        if (!item[field] && present(model[field])) item[field] = model[field];
      }
      if (Array.isArray(model.tags)) model.tags.filter(present).forEach(tag => item.tags.add(tag));
      if (!item.note && present(model.note) && model.note !== autoNote) item.note = model.note;
    }
  }
  return catalog;
}

// 站长简评与每周更新的榜单独立维护。加载失败仍能看榜、选模型和分享。
export async function modelNotes(signal) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      const response = await fetch('/model-notes.json', { signal: controller.signal });
      if (!response.ok) return {};
      return (await response.json())?.notes || {};
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  } catch {
    return {};
  }
}

export function sourceCredit(key, board) {
  const credit = esc(board.sourceName || BOARDS[key].source);
  try {
    const url = new URL(board.sourceUrl);
    if (url.origin === `https://${BOARDS[key].host}`) {
      return `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${credit} ↗</a>`;
    }
  } catch { /* 保留来源原文 */ }
  return credit;
}

export function modelHref(id) {
  return '#/ai?model=' + encodeURIComponent(id);
}

export function followButton(item) {
  return `<button type="button" class="save-item" data-save="${esc(modelHref(item.id))}" data-kind="模型" data-title="${esc(item.name)}">关注</button>`;
}

function changeMark(event) {
  const text = event.text.replace('↑', '<span class="sr-only">上升</span>↑')
    .replace('↓', '<span class="sr-only">下降</span>↓');
  return `<span class="ai-${event.kind}">${text}</span>`;
}

function rankHistory(rows, id, key) {
  const points = historyFor(rows, key, id).slice(-6);
  if (points.length < 2) return '';
  return `<figure class="rank-history">
    <figcaption>${BOARDS[key].label} · 近 ${points.length} 次本机记录</figcaption>
    <ol>${points.map(({ date, rank }) => `<li>
      <time datetime="${date}" title="${date}">${date.slice(5).replace('-', '/')}</time>
      ${rank ? `<meter min="0" max="20" value="${21 - rank}" aria-label="${date} 第 ${rank} 名" aria-valuetext="第 ${rank} 名"></meter><b>第 ${rank} 名</b>` :
        '<span class="rank-off">未入前 20</span>'}
    </li>`).join('')}</ol>
  </figure>`;
}

function watching(catalog, records, saved) {
  const list = saved.filter(item => item.kind === '模型' && item.href.startsWith('#/ai?model='));
  if (!list.length) return '';
  const changes = { aa: [], arena: [] };
  const lines = list.map(entry => {
    const id = new URLSearchParams(entry.href.slice(5)).get('model');
    const item = catalog.get(id);
    const place = key => {
      const model = item?.ranks[key];
      const delta = movement(records, key, id, model);
      if (!['unknown', 'out'].includes(delta.kind)) changes[key].push(delta.kind);
      return model ? `第 ${esc(model.rank)} 名　${changeMark(delta)}`
        : delta.kind === 'down' ? changeMark(delta) : '未入前 20';
    };
    return `<li>${item ? `<a class="ai-link" href="${esc(modelHref(id))}">${esc(item.name)}</a>` : `<span>${esc(entry.title)}</span>`}
      <span>综合　${place('aa')}</span><span>盲测　${place('arena')}</span></li>`;
  });
  const summary = (key, name) => {
    const comparable = changes[key];
    if (!comparable.length) return `${name}暂无对照`;
    const changed = comparable.filter(kind => kind !== 'same').length;
    return `${name} ${changed} / ${comparable.length} 款有变`;
  };
  return `<details class="ai-saved-models"><summary>关注的模型　${lines.length} 款
      <span id="aiFollowSummary">${summary('aa', '综合')}　${summary('arena', '盲测')}</span></summary>
    <p class="ai-fine">${rankContext(records)}　<a href="#/space">管理关注</a></p>
    <ul>${lines.join('')}</ul></details>`;
}

function rankContext(rows) {
  return rows.length >= 2 ? `与本机上期 ${rows.at(-2).date} 的同榜名次比较。` :
    '变动取自榜单的上期字段。本机有两期记录后显示趋势。';
}

function compareTable(items) {
  const rank = (item, key) => {
    const model = item.ranks[key];
    return model
      ? `<b>第 ${esc(model.rank)} 名</b><small>${esc(model.score)} 分</small>`
      : '<span class="ai-missing">未入前 20</span>';
  };
  const text = field => item => esc(item[field] || '—');
  const rows = [
    ['厂商', text('provider')],
    ['综合能力榜', item => rank(item, 'aa')],
    ['人类盲测榜', item => rank(item, 'arena')],
    ['区域 / 许可', item => esc(`${item.region || '—'} · ${item.license || '—'}`)],
    ['上下文窗口', text('contextWindow')],
    ['特点', item => esc([...item.tags].join(' · ') || '—')],
    ['HLGDW 简评', item => `<span data-critique="${esc(item.id)}">${esc(item.note || MISSING)}</span>`]
  ];
  return `<table class="ai-matrix ai-count-${items.length}">
    <caption class="sr-only">已选模型横向对比</caption>
    <thead><tr><th scope="col">模型</th>${items.map(item => `<th scope="col">${esc(item.name)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([label, render]) => `<tr><th scope="row">${label}</th>${items.map(item => `<td>${render(item)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table><p class="ai-fine">两榜各自计分，分数仅可在同一榜内比较。破折号表示来源未提供该项。</p>`;
}

function rankingRow(model, item, highlight, other, key, records, open) {
  const otherRank = item.ranks[other]?.rank;
  const cross = otherRank ? `第 ${esc(otherRank)} 名` : '未入前 20';
  return `<div class="row2 ai-row${highlight ? ' ai-target' : ''}" data-rank="${esc(model.rank)}" data-model-id="${esc(item.id)}">
    <details${open ? ' open' : ''}>
      <summary>
        <span class="ai-order">${esc(String(model.rank).padStart(2, '0'))}</span>
        <span class="ai-identity"><strong>${esc(model.name)}</strong>
          <small>${esc([model.provider, model.region || '区域未知', model.license || '许可未知'].join(' · '))}</small>
        </span>
        <span class="ai-features">${esc([...item.tags].slice(0, 2).join(' · '))}</span>
        <span class="ai-cross"><span class="sr-only">${BOARDS[other].label}</span>${cross}</span>
        <span class="ai-change">${changeMark(movement(records, key, item.id, model))}</span>
        <b class="ai-score">${esc(model.score)}</b>
      </summary>
      <div class="ai-detail" data-detail="${esc(model.rank)}">
        <p class="ai-other">${BOARDS[other].label}　${cross}</p>
        <p>${esc([...item.tags].join(' · ') || '暂无标签')}　上下文窗口 ${esc(item.contextWindow || '—')}</p>
        <p><b>HLGDW 简评</b>　<span data-critique="${esc(item.id)}">${esc(item.note || MISSING)}</span></p>
        ${rankHistory(records, item.id, key)}
        <div class="ai-follow">
          ${followButton(item)}
          <button type="button" data-copy-model="${esc(item.id)}">复制模型链接</button>
        </div>
      </div>
    </details>
    <button class="ai-toggle" type="button" data-compare="${esc(item.id)}" aria-pressed="false" aria-label="对比 ${esc(model.name)}">＋ 对比</button>
  </div>`;
}

export default async function render(page, { hash, params, signal }) {
  const data = await getData('llm-top20');
  if (signal.aborted) return;
  const catalog = makeCatalog(data.boards);
  const { rows: records, message } = recordRanks(data, modelId);
  const sorted = [...catalog.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));
  const target = catalog.get(params.get('model'));
  const requestedBoard = hash === '#/ai/arena' ? 'arena' : 'aa';
  const key = target && !target.ranks[requestedBoard] ? (target.ranks.aa ? 'aa' : 'arena') : requestedBoard;
  const board = data.boards[key];
  const other = key === 'aa' ? 'arena' : 'aa';
  const leaders = [...new Set(Object.keys(BOARDS).map(k => data.boards[k].models[0]).filter(Boolean).map(modelId))];
  const raw = (params.get('compare') || '').split(',').filter(Boolean);
  let selected = [...new Set(raw)].filter(id => catalog.has(id)).slice(0, LIMIT);
  const { prior, rememberAI } = aiVisit();
  let filter = FILTERS.has(prior?.filter) ? prior.filter : '全部';
  let expanded = prior?.expanded ?? ((target?.ranks[key].rank ?? 0) > 10);
  const openModels = new Set(prior?.openModels ?? (target ? [target.id] : []));

  page.innerHTML = `<div class="ai-lab">
    ${aiSections('ai')}
    <header class="ai-title">
      <h1>AI 实验室</h1>
      <p>第三方双榜 · ${esc(data.updatedAt || '日期未知')}（${freshness(data.updatedAt)}）</p>
    </header>
    <aside class="rt-entry" aria-label="HLGDW 工程实测">
      <span lang="en" aria-hidden="true">A/B</span>
      <p><strong>工程 AI 实测</strong>用同一道题，核对不同答案。</p>
      <div class="ai-actions"><a class="ai-link" href="#/ai/real-test">浏览题库</a>
        <a class="btn ghost" href="#/ai/real-test/blind">盲选解法</a></div>
    </aside>
    <section id="modelCompare" class="ai-workbench" aria-labelledby="compareTitle">
      <div>
        <h2 id="compareTitle" tabindex="-1">模型对比台</h2>
        <p class="ai-fine">不同推理档位分开列出</p>
      </div>
      <div class="ai-picker">
        <select id="compareSelect" aria-label="添加模型到对比台"></select>
        <div class="ai-picked" id="comparePicked"></div>
        <div class="ai-actions">
          <button type="button" class="btn ghost" id="compareLeaders">对比两榜榜首</button>
          <button type="button" id="clearCompare">清空</button>
          <button type="button" class="btn ghost" id="shareCompare">复制对比链接</button>
          <a class="ai-link" id="compareStudio" hidden>制作对比卡</a>
        </div>
      </div>
      <p class="ai-fine" role="status" id="compareStatus"></p>
      <div id="compareResult"></div>
    </section>
    <div id="aiFollowing"></div>
    <section class="ai-board" aria-label="AI 大模型双榜">
      <div class="ai-tabs" role="group" aria-label="切换榜单">
        ${Object.entries(BOARDS).map(([code, spec]) => `<button type="button" id="${code === 'aa' ? 'bAA' : 'bArena'}" data-board="${code}" aria-pressed="${code === key}" class="${code === key ? 'on' : ''}">${spec.label}<small>${spec.source}</small></button>`).join('')}
      </div>
      <div class="ai-line lb-controls">
        <div class="ai-filters" role="group" aria-label="筛选模型">
          ${[...FILTERS.keys()].map(name => `<button type="button" data-f="${name}" aria-pressed="${filter === name}" class="${filter === name ? 'on' : ''}">${name}</button>`).join('')}
        </div>
        <input type="search" id="lbSearch" maxlength="120" aria-label="搜索模型或厂商" placeholder="搜索模型或厂商" autocomplete="off">
      </div>
      <div class="ai-context">
        <span role="status" id="rankCount"></span>
        <details><summary>来源与排名变化</summary>
          <p>${sourceCredit(key, board)}　${key === 'aa' ? '人工核验' : '每周自动同步'}</p>
          <p>${rankContext(records)}</p>
          <p>每个榜单文件日期留一份记录，本机最多保留 26 期。只比较相同榜单，不补齐未查看的日期。未入前 20 时没有具体名次。文件同步日期不代表两榜都更新过。</p>
          <p>展开模型可关注、查看近 6 期变化。记录可在<a href="#/space">我的空间</a>备份或清除。</p>
        </details>
        ${message ? `<p>${esc(message)}</p>` : ''}
      </div>
      <div class="ai-list">
        <div class="ai-headings" aria-hidden="true"><span>排名</span><span>模型 / 厂商</span><span class="ai-features">特点</span><span class="ai-cross">${BOARDS[other].label}</span><span class="ai-change">变动</span><span class="ai-points">分数</span><span>对比</span></div>
        <div id="modelRows"></div>
        <button type="button" id="expand" aria-controls="modelRows"></button>
        <div class="ai-jump" hidden><button type="button" id="jumpCompare" class="btn primary"></button></div>
      </div>
      <div class="ai-line ai-tail">
        <button type="button" class="btn ghost like-btn" id="rankPoster">生成本榜 Top 5 分享图</button>
      </div>
    </section>
  </div>`;
  const root = page.querySelector('.ai-lab');
  const find = selector => root.querySelector(selector);
  const picker = find('#compareSelect');
  const rows = find('#modelRows');
  const search = find('#lbSearch');
  const more = find('#expand');
  search.value = prior?.query || '';
  function remember() {
    rememberAI({ filter, expanded, query: search.value, openModels: [...openModels],
      source: find('.ai-context details').open, following: !!find('#aiFollowing details')?.open });
  }
  const currentRoute = (boardKey = key) => BOARDS[boardKey].route + (selected.length ? `?compare=${selected.join(',')}` : '');

  function drawSelection(message = '') {
    picker.innerHTML = `<option value="">${selected.length === LIMIT ? '已选满 3 个模型' : '选 2–3 款模型对比'}</option>` +
      sorted.filter(item => !selected.includes(item.id)).map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
    picker.disabled = selected.length === LIMIT;
    const picked = selected.map(id => catalog.get(id));
    find('#comparePicked').innerHTML = picked.map(item =>
      `<button type="button" data-remove="${esc(item.id)}" aria-label="移除 ${esc(item.name)}">${esc(item.name)} <span aria-hidden="true">×</span></button>`).join('');
    find('#compareLeaders').hidden = selected.length > 0 || leaders.length !== 2;
    find('#clearCompare').hidden = !selected.length;
    find('#shareCompare').hidden = !selected.length;
    find('#shareCompare').disabled = selected.length < 2;
    const studio = find('#compareStudio');
    studio.hidden = selected.length < 2;
    studio.href = '#/studio/ai-compare?' + new URLSearchParams({
      title: BOARDS[key].label, value: 'TOP 20',
      detail: picked.map(item => item.name + (item.ranks[key] ? ' #' + item.ranks[key].rank : ' 未上榜')).join(' · '),
      note: BOARDS[key].source + ' · 双榜文件 ' + (data.updatedAt || '日期未知')
    });
    find('#compareStatus').textContent = message || (selected.length >= 2
      ? `已选 ${selected.length} / ${LIMIT} 个模型`
      : selected.length ? '再选 1 个即可对比。' : '');
    find('#compareResult').innerHTML = picked.length >= 2 ? compareTable(picked) : '';
    updateButtons();
  }

  function updateButtons() {
    for (const button of rows.querySelectorAll('[data-compare]')) {
      const active = selected.includes(button.dataset.compare);
      button.setAttribute('aria-pressed', String(active));
      button.textContent = active ? '✓ 已选' : '＋ 对比';
      button.disabled = !active && selected.length === LIMIT;
    }
    find('.ai-jump').hidden = !selected.length;
    find('#jumpCompare').textContent = `${selected.length} / ${LIMIT}　${selected.length > 1 ? '查看对比' : '继续选模型'} ↑`;
  }

  function drawRows() {
    const query = search.value.trim().toLowerCase();
    const saved = new Set(listSaved().map(item => item.href));
    const models = board.models.filter(model => FILTERS.get(filter)(model, saved) &&
      `${model.name} ${model.provider}`.toLowerCase().includes(query));
    const visible = expanded ? models : models.slice(0, 10);
    rows.innerHTML = visible.map(model => {
      const item = catalog.get(modelId(model));
      return item ? rankingRow(model, item, target === item, other, key, records, openModels.has(item.id)) : '';
    }).join('') || '<p class="ai-empty">没有符合条件的模型。<button type="button" data-reset>重置筛选</button></p>';
    find('#rankCount').textContent = `显示 ${visible.length} / ${models.length} 个模型`;
    more.hidden = models.length <= 10;
    remember();
    more.setAttribute('aria-expanded', String(expanded));
    more.textContent = expanded ? '收起 ↑' : `展开其余 ${Math.max(0, models.length - 10)} 项 ↓`;
    updateButtons();
  }

  function drawWatching() {
    const summary = find('#aiFollowing');
    const open = summary.querySelector('details')?.open;
    summary.innerHTML = watching(catalog, records, listSaved());
    if (open && summary.firstElementChild) summary.firstElementChild.open = true;
  }
  window.addEventListener('hlgdw:saves', () => {
    const focus = document.activeElement;
    const oldTop = focus?.closest('.ai-row') ? focus.getBoundingClientRect().top : null;
    drawWatching();
    if (filter === '已关注') {
      drawRows();
      if (!focus?.isConnected) find('[data-f="已关注"]').focus();
    } else if (oldTop !== null) {
      scrollBy({ top: focus.getBoundingClientRect().top - oldTop, behavior: 'instant' });
    }
  }, { signal });
  drawWatching();
  find('.ai-context details').open = !!prior?.source;
  if (prior?.following && find('#aiFollowing details')) find('#aiFollowing details').open = true;
  root.addEventListener('toggle', event => {
    const detail = event.target;
    if (!(detail instanceof HTMLDetailsElement) || !root.contains(detail)) return;
    const id = detail.parentElement.dataset.modelId;
    if (id) {
      if (detail.open) openModels.add(id);
      else openModels.delete(id);
    }
    remember();
  }, { capture: true, signal });

  function changeSelection(ids) {
    selected = ids;
    // 仅替换本页比较参数，避免触发路由重建和丢失筛选、滚动位置。
    history.replaceState(history.state, '', currentRoute());
    drawSelection();
  }

  function updateFilter(name) {
    filter = name;
    expanded = false;
    for (const button of root.querySelectorAll('[data-f]')) {
      button.classList.toggle('on', button.dataset.f === filter);
      button.setAttribute('aria-pressed', String(button.dataset.f === filter));
    }
    drawRows();
  }

  picker.addEventListener('change', () => {
    if (!catalog.has(picker.value) || selected.includes(picker.value) || selected.length >= LIMIT) return;
    changeSelection([...selected, picker.value]);
    if (picker.disabled) find('#shareCompare').focus({ preventScroll: true });
  }, { signal });
  search.addEventListener('input', () => { expanded = false; drawRows(); }, { signal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { board: next, compare, remove, f } = button.dataset;
    if (button.dataset.copyModel) {
      copyText(SITE + modelHref(button.dataset.copyModel), button);
    } else if (next) {
      if (next !== key) navigateTo(currentRoute(next));
    } else if (f) {
      updateFilter(f);
    } else if (button.hasAttribute('data-reset')) {
      search.value = '';
      updateFilter('全部');
      search.focus();
    } else if (compare) {
      const oldTop = button.getBoundingClientRect().top;
      changeSelection(selected.includes(compare) ? selected.filter(id => id !== compare) : [...selected, compare]);
      // 表格在榜单上方展开或收起后，让当前操作行保持在原处。
      scrollBy({ top: button.getBoundingClientRect().top - oldTop, behavior: 'instant' });
    } else if (remove || button.id === 'clearCompare') {
      changeSelection(remove ? selected.filter(id => id !== remove) : []);
      picker.focus({ preventScroll: true });
    } else if (button.id === 'compareLeaders') {
      changeSelection(leaders);
      find('#shareCompare').focus({ preventScroll: true });
    } else if (button.id === 'shareCompare') {
      copyText(SITE + currentRoute(), button);
    } else if (button.id === 'jumpCompare') {
      find('#compareTitle').focus({ preventScroll: true });
      find('#modelCompare').scrollIntoView({ block: 'start' });
    } else if (button.id === 'expand') {
      expanded = !expanded;
      drawRows();
      if (!expanded) more.scrollIntoView({ block: 'nearest' });
    } else if (button.id === 'rankPoster') {
      makePoster({ tag: 'AI 大模型 Top 20', date: data.updatedAt, title: `${BOARDS[key].label} · Top 5`,
        url: SITE + BOARDS[key].route, top5: board.models.slice(0, 5) });
    }
  }, { signal });

  drawSelection(raw.some(id => !catalog.has(id)) ? '链接中有模型已不在双榜，已保留其余选项。' : '');
  drawRows();
  if (params.has('model') && !target) toast('该模型已不在双榜中');
  if (target && !prior) requestAnimationFrame(() => {
    if (signal.aborted) return;
    const row = find('.ai-target');
    row?.querySelector('summary').focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'center' });
  });
  modelNotes(signal).then(notes => {
    if (signal.aborted) return;
    for (const item of catalog.values()) {
      const note = notes[item.id];
      if (typeof note === 'string' && present(note)) item.note = note;
    }
    for (const element of root.querySelectorAll('[data-critique]')) {
      element.textContent = catalog.get(element.dataset.critique)?.note || MISSING;
    }
  });
}
