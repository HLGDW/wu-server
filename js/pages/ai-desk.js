import { AI_BUNDLES, AI_DESK_UPDATED, AI_MODELS, AI_NEWS } from '../ai-desk.js';
import { WORKFLOWS } from '../flows.js';
import { matchesSearch } from '../search.js';
import { esc, reducedMotion, safeURL } from '../utils.js';

const SECTIONS = [
  ['#/ai', '双榜'],
  ['#/ai-desk', 'AI 动态'],
  ['#/ai-assistant', '选模型'],
  ['#/workflows', 'Agent 工作流'],
  ['#/field-notes', '踩坑档案']
];
const CATEGORY_ORDER = ['新模型', '产品与 API', '开源', '研究', '安全与政策', '评测'];
const UNCATEGORIZED = '未分类';

const asArray = value => Array.isArray(value) ? value : value == null ? [] : [value];
const news = asArray(AI_NEWS).filter(item => item && item.id != null);
const models = asArray(AI_MODELS).filter(item => item && item.id != null);
const bundles = asArray(AI_BUNDLES).filter(item => item && item.task);
const modelById = new Map(models.map(item => [String(item.id), item]));
const newsById = new Map(news.map(item => [String(item.id), item]));
const workflowTitles = new Map(asArray(WORKFLOWS).map(item => [item.id, item.title]));
const sortedNews = [...news].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

function plainList(value) {
  return asArray(value).map(part => String(part ?? '').trim()).filter(Boolean);
}

function listText(value, fallback = '未标注') {
  return plainList(value).join('、') || fallback;
}

function categoryOf(item) {
  const category = typeof item?.category === 'string' ? item.category.trim() : '';
  return category || UNCATEGORIZED;
}

function weightsOf(value) {
  if (value === true || value === 'true' || value === '是') return { state: 'open', label: '开放权重' };
  if (value === false || value === 'false' || value === '否') return { state: 'closed', label: '闭源' };
  return { state: 'unknown', label: '权重未标注' };
}

function externalURL(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return '';
  const href = safeURL(raw, '');
  try { return href && new URL(href).protocol === 'https:' ? href : ''; } catch { return ''; }
}

function hostOf(href) {
  try { return new URL(href).hostname.replace(/^www\./, ''); } catch { return ''; }
}

function updatedOn() {
  return String(AI_DESK_UPDATED || '').trim() || '未标注';
}

function sectionNav(current) {
  return `<nav class="aid-sections" aria-label="AI 分区导航">${SECTIONS.map(([href, label]) =>
    `<a href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
}

function categoriesOf(list) {
  const present = new Set(list.map(categoryOf));
  const ordered = CATEGORY_ORDER.filter(category => present.has(category));
  for (const category of present) if (!ordered.includes(category)) ordered.push(category);
  return ordered;
}

function newsHaystack(item) {
  const modelNames = asArray(item.relatedModels).map(id => modelById.get(String(id))?.name || String(id));
  const workflowNames = asArray(item.relatedWorkflows).map(id => workflowTitles.get(id) || String(id));
  return [item.title, categoryOf(item), item.sourceName, item.summary, ...plainList(item.points), item.why,
    ...modelNames, ...workflowNames].map(value => value == null ? '' : String(value));
}

function backBar() {
  return `<nav class="aid-topbar" aria-label="页面导航">
    <a class="aid-back" href="#/ai-desk"><span aria-hidden="true">‹</span> 返回 AI 动态</a>
    <div class="aid-toplinks">
      <a href="#/ai">AI 双榜</a>
      <a href="#/ai-assistant">模型选择助手</a>
      <a href="#/workflows">Agent 工作流</a>
    </div>
  </nav>`;
}

function newsCard(item) {
  const category = categoryOf(item);
  const points = plainList(item.points);
  const preview = points.slice(0, 2);
  const summary = typeof item.summary === 'string' ? item.summary.trim() : '';
  const href = '#/ai-desk/' + encodeURIComponent(String(item.id));
  return `<article class="aid-card">
    <p class="aid-meta">
      <time datetime="${esc(item.date || '')}">${esc(item.date || '日期未标注')}</time>
      <span class="aid-cat" data-cat="${esc(category)}">${esc(category)}</span>
      <span class="aid-src">${esc(item.sourceName || '来源未标注')}</span>
    </p>
    <h3><a href="${esc(href)}">${esc(item.title || '未命名动态')}</a></h3>
    ${summary ? `<p class="aid-summary">${esc(summary)}</p>` : ''}
    ${preview.length ? `<ul class="aid-points" aria-label="要点预览">${preview.map(point => `<li>${esc(point)}</li>`).join('')}</ul>` : ''}
    ${points.length > preview.length ? `<p class="aid-more-count">另有 ${points.length - preview.length} 条要点见详情</p>` : ''}
    <span class="aid-card-more" aria-hidden="true">查看详情 <span>→</span></span>
  </article>`;
}

function modelCard(model) {
  const weights = weightsOf(model.openWeights);
  const url = externalURL(model.officialUrl);
  const host = hostOf(url);
  const id = encodeURIComponent(String(model.id));
  const name = model.name || String(model.id);
  const summary = typeof model.summary === 'string' ? model.summary.trim() : '';
  return `<article class="aid-model">
    <div class="aid-model-head">
      <p class="aid-meta aid-maker">${esc(model.maker || '厂商未标注')}</p>
      <span class="aid-weight" data-open="${weights.state}">${weights.label}</span>
    </div>
    <h3><a href="#/ai-desk/model/${esc(id)}">${esc(name)}</a></h3>
    ${summary ? `<p class="aid-model-sum">${esc(summary)}</p>` : ''}
    <dl class="aid-facts">
      <div><dt>上下文</dt><dd>${esc(model.context || '未公开')}</dd></div>
      <div><dt>模态</dt><dd>${esc(listText(model.modalities))}</dd></div>
      <div><dt>适合任务</dt><dd>${esc(listText(model.bestFor))}</dd></div>
      <div><dt>发布时间</dt><dd>${model.publishedAt ? `<time datetime="${esc(model.publishedAt)}">${esc(model.publishedAt)}</time>` : '未标注'}</dd></div>
    </dl>
    <div class="aid-model-foot">
      <a class="aid-inline" href="#/ai-desk/model/${esc(id)}">详情 <span aria-hidden="true">→</span></a>
      ${url
        ? `<a class="aid-ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer">官方来源 ${esc(host)} <span aria-hidden="true">↗</span><span class="sr-only">（新窗口打开）</span></a>`
        : '<span class="aid-ext is-off">官方来源未提供</span>'}
    </div>
  </article>`;
}

function modelRef(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  const id = raw || (value && typeof value === 'object' ? String(value.id ?? '') : '');
  const model = modelById.get(id);
  const label = model?.name || (value && typeof value === 'object' ? value.name : raw) || id;
  if (model) return `<a href="#/ai-desk/model/${esc(encodeURIComponent(String(model.id)))}">${esc(label)}</a>`;
  return `<span class="aid-ref-text">${esc(label)}</span>`;
}

function bundleCard(bundle, index) {
  const task = String(bundle.task || '').trim();
  const modelEntries = asArray(bundle.models).filter(item => typeof item === 'string' ? item.trim() : item);
  const workflows = plainList(bundle.workflows);
  const notes = plainList(bundle.notes);
  return `<article class="aid-bundle">
    <p class="aid-bundle-no">需求组合 ${String(index + 1).padStart(2, '0')}</p>
    <h3>${esc(bundle.title || '未命名组合')}</h3>
    ${bundle.summary ? `<p class="aid-bundle-sum">${esc(bundle.summary)}</p>` : ''}
    <div class="aid-bundle-block">
      <h4>推荐模型</h4>
      <ul class="aid-ref-list">
        ${modelEntries.length ? modelEntries.map(value => `<li>${modelRef(value)}</li>`).join('') : '<li><span class="aid-ref-text">暂未标注</span></li>'}
      </ul>
    </div>
    <div class="aid-bundle-block">
      <h4>配套工作流</h4>
      <ul class="aid-ref-list">
        ${workflows.length ? workflows.map(id => `<li><a href="#/workflows?id=${esc(encodeURIComponent(id))}">${esc(workflowTitles.get(id) || id)}<span aria-hidden="true">→</span></a></li>`).join('') : '<li><span class="aid-ref-text">暂未标注</span></li>'}
      </ul>
    </div>
    ${notes.length ? `<div class="aid-bundle-block">
      <h4>使用提示</h4>
      <ul class="aid-notes">${notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>
    </div>` : ''}
    <div class="aid-bundle-foot">
      <a class="aid-assist" href="#/ai-assistant?task=${esc(encodeURIComponent(task))}">用选择助手继续筛选 <span aria-hidden="true">→</span></a>
    </div>
  </article>`;
}

function renderHome(view, signal) {
  const updated = updatedOn();
  const categories = categoriesOf(sortedNews);
  const counts = new Map(categories.map(category => [category, sortedNews.filter(item => categoryOf(item) === category).length]));
  view.innerHTML = `<div class="ai-lab ai-desk ai-desk-home">
    <header class="aid-head">
      <div class="aid-head-copy">
        <p class="eyebrow2">AI DESK · 更新 <time datetime="${esc(updated)}">${esc(updated)}</time></p>
        <h1>AI 动态</h1>
        <p class="aid-lede">把新模型、产品更新与开源进展收进一条时间线：每条写清来源与核实日期，再接到按需求选好的模型与工作流上。</p>
        <ul class="aid-stats" aria-label="内容概览">
          <li><b>${news.length}</b><span>条动态</span></li>
          <li><b>${models.length}</b><span>个新模型</span></li>
          <li><b>${bundles.length}</b><span>个需求组合</span></li>
        </ul>
      </div>
      ${sectionNav('#/ai-desk')}
    </header>
    <nav class="aid-jumps" aria-label="本页索引">
      <span class="aid-jumps-label">本页</span>
      <button type="button" data-jump="aid-news">动态列表 <span>${news.length}</span></button>
      <button type="button" data-jump="aid-models">新模型雷达 <span>${models.length}</span></button>
      <button type="button" data-jump="aid-bundles">按需求选组合 <span>${bundles.length}</span></button>
    </nav>

    <section class="aid-section" id="aid-news" aria-labelledby="aid-news-title">
      <div class="aid-section-head">
        <div>
          <p class="eyebrow2">01 · 动态</p>
          <h2 id="aid-news-title" tabindex="-1">动态列表</h2>
        </div>
        <p class="aid-fine" id="aid-news-status" role="status">显示 ${sortedNews.length} / ${sortedNews.length} 条动态</p>
      </div>
      <div class="aid-controls">
        <div class="aid-search">
          <label class="sr-only" for="aid-search">搜索 AI 动态</label>
          <input type="search" id="aid-search" placeholder="搜索标题、摘要、来源或模型" autocomplete="off" spellcheck="false" maxlength="120">
        </div>
        <div class="aid-chips" role="group" aria-label="按分类筛选动态">
          <button type="button" class="aid-chip" data-filter="全部" aria-pressed="true">全部 <span>${sortedNews.length}</span></button>
          ${categories.map(category => `<button type="button" class="aid-chip" data-filter="${esc(category)}" aria-pressed="false">${esc(category)} <span>${counts.get(category)}</span></button>`).join('')}
        </div>
      </div>
      <div class="aid-news" id="aid-news-list"></div>
    </section>

    <section class="aid-section" id="aid-models" aria-labelledby="aid-models-title">
      <div class="aid-section-head">
        <div>
          <p class="eyebrow2">02 · 模型雷达</p>
          <h2 id="aid-models-title" tabindex="-1">新模型雷达</h2>
        </div>
        <p class="aid-fine">只列已核对的厂商、权重、上下文与模态，参数以官方来源为准。</p>
      </div>
      ${models.length
        ? `<div class="aid-models">${models.map(modelCard).join('')}</div>`
        : '<div class="aid-empty"><p>新模型雷达整理中。</p><p class="aid-fine">先看看动态列表，或到 AI 双榜对比当前模型。</p></div>'}
    </section>

    <section class="aid-section" id="aid-bundles" aria-labelledby="aid-bundles-title">
      <div class="aid-section-head">
        <div>
          <p class="eyebrow2">03 · 选组合</p>
          <h2 id="aid-bundles-title" tabindex="-1">按需求选组合</h2>
        </div>
        <p class="aid-fine">每个需求给出一组推荐模型与配套工作流，点开工作流即可填入材料。</p>
      </div>
      ${bundles.length
        ? `<div class="aid-bundles">${bundles.map(bundleCard).join('')}</div>`
        : '<div class="aid-empty"><p>需求组合整理中。</p><p class="aid-fine">可以先到模型选择助手按任务、预算与速度筛选。</p></div>'}
    </section>

    <footer class="aid-foot">
      <p class="aid-foot-update"><span class="eyebrow2">来源与核实日期</span><span>最近更新：<time datetime="${esc(updated)}">${esc(updated)}</time></span></p>
      <p class="aid-fine">每条动态、模型参数与需求组合都标注来源与核实日期；模型能力、上下文窗口和开放策略会变化，接入或采购前请以厂商官方页面为准。外链在新窗口打开，内容由第三方负责。</p>
    </footer>
  </div>`;

  const root = view.querySelector('.ai-desk');
  const search = root.querySelector('#aid-search');
  const list = root.querySelector('#aid-news-list');
  const status = root.querySelector('#aid-news-status');
  const chips = [...root.querySelectorAll('.aid-chip')];
  let category = '全部';

  function draw() {
    const query = search.value.trim();
    const visible = sortedNews.filter(item => (category === '全部' || categoryOf(item) === category) && matchesSearch(query, newsHaystack(item)));
    let empty = '<p>没有匹配的动态。</p><p class="aid-fine">换个关键词，或清除分类筛选再看。</p><button type="button" class="btn ghost" data-aid-reset>清除筛选</button>';
    if (!sortedNews.length) empty = '<p>动态正在整理中。</p><p class="aid-fine">先去看看新模型雷达和按需求选组合。</p>';
    list.innerHTML = visible.length ? visible.map(newsCard).join('') : `<div class="aid-empty">${empty}</div>`;
    status.textContent = `显示 ${visible.length} / ${sortedNews.length} 条动态`;
  }

  function syncChips() {
    for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.filter === category));
  }

  draw();
  root.addEventListener('input', event => {
    if (event.target === search) draw();
  }, { signal });
  root.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const chip = target.closest('.aid-chip');
    if (chip && root.contains(chip)) {
      category = chip.dataset.filter || '全部';
      syncChips();
      draw();
      return;
    }
    if (target.closest('[data-aid-reset]')) {
      search.value = '';
      category = '全部';
      syncChips();
      draw();
      search.focus();
      return;
    }
    const jump = target.closest('[data-jump]');
    if (jump) {
      const section = root.querySelector('#' + jump.dataset.jump);
      if (!section) return;
      section.querySelector('h2')?.focus({ preventScroll: true });
      section.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }, { signal });
}

function renderModel(view, model) {
  const weights = weightsOf(model.openWeights);
  const verified = String(model.verifiedAt || '').trim();
  const url = externalURL(model.officialUrl);
  const host = hostOf(url);
  const name = model.name || String(model.id);
  const summary = typeof model.summary === 'string' ? model.summary.trim() : '';
  const related = sortedNews.filter(item => asArray(item.relatedModels).some(id => String(id) === String(model.id)));
  const modalities = plainList(model.modalities);
  const pill = (label, value) => value ? `<span class="aid-pill">${esc(label ? label + ' ' : '')}${esc(value)}</span>` : '';
  view.innerHTML = `<div class="ai-lab ai-desk ai-desk-detail">
    ${backBar()}
    <article class="aid-article" aria-labelledby="aid-title">
      <header class="aid-article-head">
        <p class="eyebrow2">新模型雷达 · ${esc(model.maker || '厂商未标注')}</p>
        <h1 id="aid-title">${esc(name)}</h1>
        <p class="aid-article-lede">${esc(summary || '暂无摘要，请以官方来源为准。')}</p>
        <p class="aid-pill-row">
          <span class="aid-weight" data-open="${weights.state}">${weights.label}</span>
          ${pill('上下文', model.context)}
          ${modalities.length ? `<span class="aid-pill">${esc(modalities.join(' · '))}</span>` : ''}
          <span class="aid-pill">核对于 ${esc(verified || '日期未标注')}</span>
        </p>
      </header>
      <div class="aid-detail-grid">
        <section class="aid-panel" aria-labelledby="aid-profile-title">
          <h2 id="aid-profile-title">模型档案</h2>
          <dl class="aid-spec">
            <div><dt>厂商</dt><dd>${esc(model.maker || '未标注')}</dd></div>
            <div><dt>权重</dt><dd>${weights.label}</dd></div>
            <div><dt>上下文窗口</dt><dd>${esc(model.context || '未公开')}</dd></div>
            <div><dt>模态</dt><dd>${esc(listText(model.modalities))}</dd></div>
            <div><dt>适合任务</dt><dd>${esc(listText(model.bestFor))}</dd></div>
            <div><dt>发布时间</dt><dd>${model.publishedAt ? `<time datetime="${esc(model.publishedAt)}">${esc(model.publishedAt)}</time>` : '未标注'}</dd></div>
            <div><dt>核实日期</dt><dd>${verified ? `<time datetime="${esc(verified)}">${esc(verified)}</time>` : '未标注'}</dd></div>
          </dl>
        </section>
        <aside class="aid-source-card" aria-labelledby="aid-source-title">
          <h2 id="aid-source-title">官方来源</h2>
          <p class="aid-fine">链接通往厂商或项目官方页面，在新窗口打开。</p>
          ${url
            ? `<p><a class="aid-ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(host)} <span aria-hidden="true">↗</span><span class="sr-only">（新窗口打开）</span></a></p>`
            : '<p class="aid-fine">暂未提供官方来源链接。</p>'}
          <p class="aid-fine">核实日期：${verified ? `<time datetime="${esc(verified)}">${esc(verified)}</time>` : '未标注'}。参数与能力会随版本变化，请以官方页面为准。</p>
        </aside>
      </div>
      ${related.length ? `<section class="aid-related" aria-labelledby="aid-related-title">
        <h2 id="aid-related-title">相关动态</h2>
        <ul class="aid-related-list">
          ${related.map(item => `<li>
            <a href="#/ai-desk/${esc(encodeURIComponent(String(item.id)))}">
              <time datetime="${esc(item.date || '')}">${esc(item.date || '日期未标注')}</time>
              <span>${esc(item.title || '未命名动态')}</span>
            </a>
            <span class="aid-src">${esc(item.sourceName || '')}</span>
          </li>`).join('')}
        </ul>
      </section>` : ''}
      <footer class="aid-article-foot">
        <a class="btn ghost" href="#/ai-desk">‹ 返回 AI 动态</a>
      </footer>
    </article>
  </div>`;
}

function renderNews(view, item) {
  const category = categoryOf(item);
  const summary = typeof item.summary === 'string' ? item.summary.trim() : '';
  const why = String(item.why || '').trim();
  const points = plainList(item.points);
  const verified = String(item.verifiedAt || '').trim();
  const url = externalURL(item.sourceUrl);
  const host = hostOf(url);
  const relatedModels = [...new Set(asArray(item.relatedModels).map(id => String(id ?? '').trim()).filter(Boolean))];
  const relatedWorkflows = [...new Set(asArray(item.relatedWorkflows).map(id => String(id ?? '').trim()).filter(Boolean))];
  const title = item.title || '未命名动态';
  view.innerHTML = `<div class="ai-lab ai-desk ai-desk-detail">
    ${backBar()}
    <article class="aid-article" aria-labelledby="aid-title">
      <header class="aid-article-head">
        <p class="aid-meta">
          <time datetime="${esc(item.date || '')}">${esc(item.date || '日期未标注')}</time>
          <span class="aid-cat" data-cat="${esc(category)}">${esc(category)}</span>
          <span class="aid-src">${esc(item.sourceName || '来源未标注')}</span>
        </p>
        <h1 id="aid-title">${esc(title)}</h1>
        ${summary ? `<p class="aid-article-lede">${esc(summary)}</p>` : ''}
      </header>
      <div class="aid-detail-grid">
        <div class="aid-story">
          ${points.length ? `<section class="aid-story-block" aria-labelledby="aid-points-title">
            <h2 id="aid-points-title">要点</h2>
            <ul class="aid-point-list">${points.map(point => `<li>${esc(point)}</li>`).join('')}</ul>
          </section>` : ''}
          ${why ? `<section class="aid-story-block" aria-labelledby="aid-why-title">
            <h2 id="aid-why-title">为什么值得关注</h2>
            <p class="aid-why">${esc(why)}</p>
          </section>` : ''}
          ${!points.length && !why ? `<section class="aid-story-block" aria-labelledby="aid-brief-title">
            <h2 id="aid-brief-title">概要</h2>
            <p class="aid-why">${esc(summary || '这条动态暂未补充正文，请阅读原文。')}</p>
          </section>` : ''}
        </div>
        <aside class="aid-source-card" aria-labelledby="aid-source-title">
          <h2 id="aid-source-title">来源与核实</h2>
          <dl class="aid-source-facts">
            <div><dt>来源</dt><dd>${esc(item.sourceName || '未标注')}</dd></div>
            <div><dt>核实日期</dt><dd>${verified ? `<time datetime="${esc(verified)}">${esc(verified)}</time>` : '未标注'}</dd></div>
          </dl>
          ${url
            ? `<p><a class="aid-ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer">阅读原文 ${esc(host)} <span aria-hidden="true">↗</span><span class="sr-only">（新窗口打开）</span></a></p>`
            : '<p class="aid-fine">暂未提供原文链接。</p>'}
          ${relatedModels.length ? `<div class="aid-aside-block">
            <h3>相关模型</h3>
            <ul class="aid-link-list">
              ${relatedModels.map(id => {
                const model = modelById.get(id);
                return `<li><a href="#/ai-desk/model/${esc(encodeURIComponent(id))}">${esc(model?.name || id)}<span aria-hidden="true">→</span></a></li>`;
              }).join('')}
            </ul>
          </div>` : ''}
          ${relatedWorkflows.length ? `<div class="aid-aside-block">
            <h3>相关工作流</h3>
            <ul class="aid-link-list">
              ${relatedWorkflows.map(id => `<li><a href="#/workflows?id=${esc(encodeURIComponent(id))}">${esc(workflowTitles.get(id) || id)}<span aria-hidden="true">→</span></a></li>`).join('')}
            </ul>
          </div>` : ''}
          <p class="aid-fine">外链在新窗口打开，内容由第三方负责；如有出入，请以官方原文为准。</p>
        </aside>
      </div>
      <footer class="aid-article-foot">
        <a class="btn ghost" href="#/ai-desk">‹ 返回 AI 动态</a>
      </footer>
    </article>
  </div>`;
}

function renderNotFound(view, kind) {
  const label = kind === 'model' ? '模型' : '动态';
  view.innerHTML = `<div class="ai-lab ai-desk ai-desk-detail">
    <section class="error-state aid-404" role="alert">
      <p class="eyebrow2">404 · 未找到${label}</p>
      <h1>这条${label}不在档案里</h1>
      <p>链接可能写错了，或这条内容已经调整。回到 AI 动态重新找找。</p>
      <div class="aid-404-actions">
        <a class="btn primary" href="#/ai-desk">返回 AI 动态</a>
        <a class="btn ghost" href="#/ai">查看 AI 双榜</a>
      </div>
    </section>
  </div>`;
}

function decodePart(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export default function render(view, context = {}) {
  const { key = '', signal } = context;
  const path = String(key || '').replace(/\/+$/, '');
  if (!path || path === 'ai-desk') {
    renderHome(view, signal);
    return;
  }
  if (path.startsWith('ai-desk/model/')) {
    const id = decodePart(path.slice('ai-desk/model/'.length));
    const model = id ? modelById.get(id) : null;
    if (model) renderModel(view, model);
    else renderNotFound(view, 'model');
    return;
  }
  if (path.startsWith('ai-desk/')) {
    const id = decodePart(path.slice('ai-desk/'.length));
    const item = id ? newsById.get(id) : null;
    if (item) renderNews(view, item);
    else renderNotFound(view, 'news');
    return;
  }
  renderNotFound(view, 'news');
}
