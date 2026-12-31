import { getData } from '../api.js';
import { recordDownload } from '../collection.js';
import { publicLink, copyText, esc, toast, reducedMotion } from '../utils.js';
import { openContact } from './contact.js';
import { matchesSearch, searchTokens, compactSearch } from '../search.js';

function tabs(labs) {
  return `<nav class="store-tabs" aria-label="好物与实验室">
    ${[['#/store', '灵感好物'], ['#/labs', '未来实验室']].map(([url, title]) =>
      (url === '#/labs') === labs
        ? `<h1><a href="${url}" aria-current="page">${title}</a></h1>`
        : `<a href="${url}">${title}</a>`
    ).join('')}
    <span class="store-imprint" lang="en">${labs ? 'LABS' : 'COLLECTION'}</span>
  </nav>`;
}

function thumbnail(item) {
  return item.art || item.id === 'mark-8k' ? item.image : '/assets/store/' + item.id + '.webp';
}

// 限制长列表的提前下载范围。原生懒加载在桌面端可能提前取回整页商品图。
function lazyShots(root, signal) {
  if (!('IntersectionObserver' in window)) return () => {};
  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting || !target.isConnected || !target.dataset.storeSrc) continue;
      observer.unobserve(target);
      target.src = target.dataset.storeSrc;
      delete target.dataset.storeSrc;
    }
  }, { rootMargin: '100px 0px' });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  return () => {
    observer.disconnect();
    for (const image of root.querySelectorAll('img[data-store-src]')) observer.observe(image);
  };
}

function shot(item, eager = false) {
  if (item.art === 'tool') {
    return `<span class="store-shot store-tool-cover" aria-hidden="true">
      <img src="/assets/hlgdw-logo.svg" width="74" height="26" alt="">
      <b lang="en">${esc(item.id.replaceAll('-', ' '))}</b>
      <small>${esc(item.previewRows[0])}</small>
    </span>`;
  }
  const src = eager || !('IntersectionObserver' in window) ? 'src' : 'data-store-src';
  return `<span class="store-shot"><img ${src}="${esc(thumbnail(item))}" alt="${esc(item.photo?.alt || '')}" width="480" height="360"
    loading="${eager ? 'eager' : 'lazy'}" decoding="async">
    ${item.city ? `<b class="store-city-name" lang="en">${esc(item.cityName)}</b>` : ''}
    </span>`;
}

function saveButton(item) {
  return `<button type="button" class="save-item" data-save="${esc(item.href)}" data-kind="好物"
    data-title="${esc(item.name)}">收藏</button>`;
}

function entry(item, index) {
  const meta = item.download ? [item.art === 'tool' ? '离线 ZIP' : item.format, fileSize(item.bytes)] :
    item.city ? ['在线创作', '4 款'] : [item.format, item.price];
  return `<article class="store-entry">
    <a class="store-more" href="${esc(item.href)}">
      ${shot(item, index < 2)}
      <h2 class="store-name">${esc(item.short)}</h2>
      <p class="store-scenario">${esc(item.scenario)}</p>
    </a>
    <div class="store-media-bar">
      <span class="store-meta">${meta.map(esc).join(' · ')}</span>
      <button type="button" data-preview="${esc(item.id)}" aria-label="预览${esc(item.short)}">预览</button>
    </div>
    <div class="store-quick">
      ${item.download ? `<a download href="${esc(item.download)}" aria-label="免费下载${esc(item.short)}">下载</a>` :
        item.route ? `<a href="${esc(item.route)}" aria-label="在线使用${esc(item.short)}">使用</a>` : ''}
      ${saveButton(item)}
      <button type="button" data-compare="${esc(item.id)}" aria-pressed="false"
        aria-label="对比，${esc(item.short)}">对比</button>
    </div>
  </article>`;
}

const batchSize = 12;
const picks = ['city-berlin', 'split-board', 'pcb-ruler', 'training-pro',
  'city-hefei', 'training', 'scores', 'adc-steps', 'bib-pocket', 'wallpaper-3', 'shot-list', 'city-tokyo'];

function featured(items) {
  const byId = new Map(items.map(item => [item.id, item]));
  return [...picks.map(id => byId.get(id)).filter(Boolean), ...items.filter(item => !picks.includes(item.id))];
}

const groups = {
  all: ['全部', () => true],
  digital: ['数字资源', item => item.mode !== 'interest'],
  merch: ['品牌周边', item => item.mode === 'interest'],
  free: ['免费下载', item => item.mode === 'download'],
  tools: ['离线工具', item => item.art === 'tool'],
  city: ['城市限定', item => item.art === 'city'],
};

const suggestions = ['分段', '城市限定', '训练记录表', '8K', '周边', 'AI 评分表'];

function aliasList(item) {
  if (Array.isArray(item.aliases)) return item.aliases.filter(value => typeof value === 'string');
  return typeof item.aliases === 'string' ? [item.aliases] : [];
}

function searchFields(item) {
  return [
    item.title, item.name, item.short, item.desc, item.story, item.spec,
    item.cat, item.format, item.price, item.file, item.series, item.scenario, ...aliasList(item),
  ];
}

// 精确别名/名称优先，其次是名称或别名命中全部词，最后是简介等字段命中。
function searchRank(item, query) {
  const full = compactSearch(query);
  if (!full) return 0;
  const aliases = aliasList(item).map(compactSearch).filter(Boolean);
  if (aliases.includes(full)) return 5;
  const names = [item.title, item.name, item.short].map(compactSearch).filter(Boolean);
  if (names.includes(full)) return 4;
  if (compactSearch(item.format) === full) return 3;
  const tokens = searchTokens(query);
  const primary = compactSearch([item.title, item.name, item.short, ...aliasList(item)].join(' '));
  return tokens.every(token => primary.includes(token)) ? 3 : 1;
}

function catalogue(items) {
  const feature = items.find(item => item.id === 'mark-8k');
  const cover = items.find(item => item.city === 'shanghai') || items.find(item => item.city);
  const series = [...new Set(items.map(item => item.series))];
  return `${tabs(false)}
    <div class="store-window">
    ${feature ? `<section class="store-feature" aria-label="本期发行">
      <img class="store-cover" src="${esc(feature.image)}" width="1200" height="750" fetchpriority="high" alt="黑底五色丝带标志">
      <p class="store-edition">五色丝带 · 桌面壁纸</p>
      <h2>黑曜 <span>8K</span></h2>
      <p>${esc(feature.spec)}</p>
      <div>
        ${primaryAction(feature)}
        <a href="${esc(feature.href)}" class="store-read">查看详情</a>
      </div>
    </section>` : ''}
    ${cover ? `<a class="store-window-city" href="${esc(cover.href)}">
      <img src="${esc(cover.image)}" width="480" height="360" alt="${esc(cover.photo.alt)}">
      <span>城市限定 · ${esc(cover.photo.title)}</span><strong lang="en">${esc(cover.cityName)}</strong>
      <span>创作城市海报 ↗</span>
    </a>` : ''}
    </div>
    <nav class="store-online" aria-label="在线体验">
      <span>在线体验</span><a href="#/studio/collection">V1 好物馆 ↗</a>
      <a href="#/studio">创作台</a><a href="#/training">训练日</a><a href="#/pace">节奏卡</a><a href="#/ai-assistant">AI 决策台</a>
    </nav>
    <section aria-label="好物目录" class="store-catalogue">
      <div class="store-tools">
        <div class="store-groups" role="group" aria-label="好物分类">
          ${Object.entries(groups).filter(([, [, accepts]]) => items.some(accepts)).map(([key,[name]]) =>
            `<button type="button" aria-controls="storeShelf" data-group="${key}">${name}</button>`).join('')}
        </div>
        <input type="search" id="storeSearch" placeholder="搜索好物或用途" enterkeyhint="search" aria-label="搜索好物名称、用途或文件格式" maxlength="120" autocomplete="off">
        <div class="store-total">
          <span role="status"></span><button type="button" hidden data-reset>重置</button>
        </div>
        <select id="storeScene" aria-label="适用场景">
          <option value="">全部场景</option>
          ${series.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}
        </select>
        <select id="storeMode" aria-label="获取方式">
          <option value="">获取方式</option><option value="download">直接下载</option>
          <option value="online">在线使用</option><option value="interest">登记意向</option>
        </select>
        <select id="storeFormat" aria-label="文件格式">
          <option value="">全部格式</option>
          ${[...new Set(items.filter(item => item.download).map(item => item.format))].sort()
            .map(format => `<option>${esc(format)}</option>`).join('')}
        </select>
        <select id="storeSort" aria-label="好物排序">
          <option value="new">推荐排序</option><option value="name">名称排序</option><option value="mode">按方式排</option>
        </select>
      </div>
      <div class="store-shelf" id="storeShelf"></div>
      <div class="store-pager" hidden>
        <button class="btn ghost" type="button" data-more aria-controls="storeShelf">查看更多</button>
        <button type="button" data-all aria-controls="storeShelf">展开全部</button>
      </div>
      <aside class="store-tray" aria-label="已选择的好物" hidden>
        <span role="status"></span><button type="button" data-clear>清空</button>
        <button type="button" class="btn primary" data-review>查看对比</button>
      </aside>
    </section>
    <p class="store-note">数字资源免费使用。周边均为概念设计，仅登记意向，无需付款。 <a class="store-read" href="#/credits">来源与许可</a></p>`;
}

// 规范化可分享的筛选条件；弹层开合只随本标签页的历史记录恢复。
function bindCatalogue(page, items, signal, params) {
  const find = selector => page.querySelector(selector);
  const result = find('.store-shelf');
  const observeShots = lazyShots(result, signal);
  const search = find('#storeSearch');
  const mode = find('#storeMode');
  const scene = find('#storeScene');
  const format = find('#storeFormat');
  const sort = find('#storeSort');
  const tray = find('.store-tray');
  const tools = find('.store-tools');
  const state = history.state?.store;
  const category = params.get('cat') || state?.group;
  let group = Object.keys(groups).find(key => category === key || groups[key][0] === category) || 'all';
  const ids = params.get('compare')?.split(',') || (Array.isArray(state?.ids) ? state.ids : []);
  const chosen = new Set([...new Set(ids)].filter(id => items.some(item => item.id === id)).slice(0, 3));
  const requested = params.get('page');
  let depth = requested === 'all' ? Infinity : /^[1-9]\d*$/.test(requested) ? Math.min(Number(requested), items.length) : 1;
  search.value = String(params.get('q') ?? state?.search ?? '').slice(0, search.maxLength);
  const filters = { scene, mode, format, sort };
  for (const [key, control] of Object.entries(filters)) {
    control.value = params.get(key) ?? state?.[key] ?? '';
    if (control.selectedIndex < 0) control.selectedIndex = 0;
  }
  const visit = history.state?.hlgdwVisit;
  let timer;
  function remember() {
    clearTimeout(timer);
    if (signal.aborted || history.state?.hlgdwVisit !== visit || !/^#\/store(?:\?|$)/.test(location.hash)) return;
    const next = new URLSearchParams();
    if (group !== 'all') next.set('cat', group);
    if (search.value) next.set('q', search.value);
    for (const [key, control] of Object.entries(filters)) {
      if (control.selectedIndex > 0) next.set(key, control.value);
    }
    if (chosen.size) next.set('compare', [...chosen].join(','));
    if (depth > 1) next.set('page', depth === Infinity ? 'all' : String(depth));
    const url = '#/store' + (next.size ? '?' + next : '');
    history.replaceState({ ...history.state, hlgdwList: url, store: {
      group, search: search.value, scene: scene.value, mode: mode.value, format: format.value, sort: sort.value, ids: [...chosen],
      comparing: !!find('.store-dialog[open] .store-matrix'),
    } }, '', url);
  }
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });

  const mark = () => {
    for (const button of result.querySelectorAll('[data-compare]')) {
      const on = chosen.has(button.dataset.compare);
      button.setAttribute('aria-pressed', String(on));
      button.textContent = on ? '已选' : '对比';
    }
    tray.hidden = !chosen.size;
    tray.querySelector('span').textContent = chosen.size === 1 ? '再选一件对比' : '已选 ' + chosen.size + ' / 3 件';
    tray.querySelector('[data-review]').disabled = chosen.size < 2;
  };
  function rank(list, query) {
    return list
      .map((item, index) => ({ item, index, rank: searchRank(item, query) }))
      .sort((a, b) => b.rank - a.rank || a.index - b.index)
      .map(row => row.item);
  }
  function scrollToTools() {
    tools.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
  }
  function refresh(keepDepth = false) {
    if (!keepDepth) depth = 1;
    const query = search.value;
    const needle = query.trim();
    const matches = items.filter(item =>
      groups[group][1](item) && (!scene.value || item.series === scene.value) &&
      (!format.value || item.format === format.value) &&
      (!mode.value || item.mode === mode.value) &&
      matchesSearch(query, searchFields(item)));
    if (sort.value === 'name') matches.sort((a, b) => a.short.localeCompare(b.short, 'zh-CN', { numeric: true }));
    if (sort.value === 'mode') {
      const methods = ['download', 'online', 'interest'];
      matches.sort((a, b) => methods.indexOf(a.mode) - methods.indexOf(b.mode));
    }
    const ordered = needle ? rank(matches, query) : matches;
    for (const button of page.querySelectorAll('[data-group]')) {
      button.setAttribute('aria-pressed', String(group === button.dataset.group));
    }
    if (depth !== Infinity) depth = Math.min(depth, Math.ceil(ordered.length / batchSize) || 1);
    const visible = ordered.slice(0, batchSize * depth);
    const remaining = ordered.length - visible.length;
    find('.store-total span').textContent = (remaining ? visible.length + ' / ' : '') + ordered.length + ' 件';
    find('[data-reset]').hidden = !needle && !scene.value && !mode.value && !format.value && sort.value === 'new' && group === 'all';
    find('.store-pager').hidden = remaining === 0;
    find('[data-more]').textContent = '再看 ' + Math.min(remaining, batchSize) + ' 件';
    find('[data-all]').hidden = remaining <= batchSize;
    result.innerHTML = ordered.length ? `<div class="store-grid">${visible.map(entry).join('')}</div>` : `<div class="store-empty">
      <h2>没有匹配的好物</h2>
      <p>换个关键词，或试试以下搜索建议。</p>
      <div class="store-suggest" role="group" aria-label="搜索建议">
        ${suggestions.map(term => `<button type="button" data-suggest="${esc(term)}">${esc(term)}</button>`).join('')}
      </div>
      <p>也可以重置上方筛选，查看全部 ${items.length} 件好物。</p>
    </div>`;
    observeShots();
    mark();
  }
  function review() {
    const dialog = compare(page, [...chosen].map(id => items.find(item => item.id === id)), signal);
    dialog.addEventListener('close', remember, { once: true });
  }
  refresh(true);
  if (state?.comparing && chosen.size > 1) {
    find('[data-review]').focus({ preventScroll: true });
    review();
  }
  if (params.size) remember();
  function applySearch(event) {
    if (event.isComposing) return;
    refresh();
    clearTimeout(timer);
    timer = setTimeout(remember, 300);
  }
  search.addEventListener('input', applySearch, { signal });
  search.addEventListener('compositionend', applySearch, { signal });
  search.addEventListener('change', remember, { signal });
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    search.blur();
    scrollToTools();
  }, { signal });
  for (const control of [scene, mode, format, sort]) control.addEventListener('change', () => {
    // 新选择优先。清除互斥的旧条件，让“周边 → 直接下载”等切换始终可用。
    if (control === scene && scene.value) {
      const series = items.filter(item => item.series === scene.value);
      if (!series.some(groups[group][1])) group = 'all';
      if (mode.value && !series.some(item => item.mode === mode.value)) mode.value = '';
      if (format.value && !series.some(item => item.format === format.value)) format.value = '';
    }
    if (control === mode && mode.value) {
      const method = items.filter(item => item.mode === mode.value);
      if (!method.some(groups[group][1])) group = 'all';
      if (scene.value && !method.some(item => item.series === scene.value)) scene.value = '';
      if (format.value && !method.some(item => item.format === format.value)) format.value = '';
    }
    if (control === format && format.value) {
      const options = items.filter(item => item.format === format.value);
      if (!options.some(groups[group][1])) group = 'all';
      if (mode.value !== 'download') mode.value = '';
      if (scene.value && !options.some(item => item.series === scene.value)) scene.value = '';
    }
    refresh();
    remember();
  }, { signal });

  page.addEventListener('click', event => {
    const el = event.target.closest('button,a');
    if (!el) return;
    if (el.matches('a')) {
      return remember();
    } else if (el.matches('[data-more], [data-all]')) {
      const previous = result.querySelectorAll('.store-entry').length;
      depth = el.hasAttribute('data-all') ? Infinity : depth + 1;
      refresh(true);
      const first = result.querySelectorAll('.store-more')[previous];
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else if (el.dataset.group) {
      group = el.dataset.group;
      mode.value = scene.value = format.value = '';
      refresh();
    } else if (el.hasAttribute('data-reset')) {
      group = 'all';
      search.value = mode.value = scene.value = format.value = '';
      sort.value = 'new';
      refresh();
      search.focus({ preventScroll: true });
    } else if (el.dataset.suggest) {
      group = 'all';
      mode.value = scene.value = format.value = '';
      search.value = el.dataset.suggest.slice(0, search.maxLength);
      refresh();
      scrollToTools();
      search.focus({ preventScroll: true });
    } else if (el.dataset.preview) {
      const item = items.find(item => item.id === el.dataset.preview);
      if (item) preview(page, item, signal);
      return;
    } else if (el.dataset.compare) {
      const id = el.dataset.compare;
      if (chosen.has(id)) chosen.delete(id);
      else if (chosen.size < 3) chosen.add(id);
      else return toast('最多对比三件，请先取消一件。');
      mark();
    } else if (el.hasAttribute('data-clear')) {
      (result.querySelector('[data-compare][aria-pressed=true]') || search).focus({ preventScroll: true });
      chosen.clear();
      mark();
    } else if (el.hasAttribute('data-review')) {
      review();
    } else return;
    remember();
  }, { signal });
}

// 浏览器原生模态框处理 Tab、Esc 和焦点返回。销毁路由前先解除页面滚动锁。
function overlay(page, title, html, signal, step) {
  const box = document.createElement('dialog');
  box.className = 'store-dialog' + (step ? ' store-full' : '');
  box.setAttribute('aria-label', title);
  box.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" autofocus>关闭</button></header>${html}`;
  page.append(box);
  const close = () => box.close();
  box.querySelector('header button').addEventListener('click', close);
  box.addEventListener('click', event => {
    if (event.target !== box) return;
    const r = box.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
  });
  box.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') step?.(-1);
    if (event.key === 'ArrowRight') step?.(1);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') close();
  });
  box.addEventListener('close', () => {
    signal.removeEventListener('abort', close);
    box.remove();
  }, { once: true });
  signal.addEventListener('abort', close, { once: true });
  box.showModal();
  return box;
}

function compare(page, items, signal) {
  const rows = [['场景', 'scenario'], ['用途', 'desc'], ['规格', 'spec'], ['形式', 'format'], ['获取', 'price']];
  return overlay(page, '好物对比', `
    <div class="store-matrix">
      <table>
        <thead><tr><td></td>${items.map(item => `<th scope="col"><a href="${esc(item.href)}">${shot(item, true)}${esc(item.short)}</a></th>`).join('')}</tr></thead>
        <tbody>${rows.map(([label, key]) => `<tr><th scope="row">${label}</th>${items.map(item =>
          `<td>${esc(item[key])}</td>`).join('')}</tr>`).join('')}
          <tr><th scope="row">详情</th>${items.map(item =>
            `<td><a href="${esc(item.href)}" aria-label="查看${esc(item.short)}">查看</a></td>`).join('')}</tr>
        </tbody>
      </table>
    </div>`, signal);
}


// 两套演示模板直接展示文件封面，不再重复列出同一张缩略图。
const isTemplate = item => ['slides', 'posters'].includes(item.id);

function media(item) {
  if (item.city) return [['/' + item.photo.hero, item.photo.title]];
  if (item.art === 'tool') return [[item.image, '离线工具实拍 · 内置示例数据']];
  const merch = item.mode === 'interest';
  const cover = item.id === 'mark-8k' ? '桌面预览 · 1200 × 750' :
    isTemplate(item) ? item.preview[0] : merch ? '概念效果图' : '封面效果图';
  const slides = [[item.image, cover]];
  if (merch) {
    slides.push([item.detailImage || '/assets/detail-' + item.id + '.webp', '设计细节 · 概念图']);
  }
  item.preview?.forEach((caption, i) => {
    if (!i && isTemplate(item)) return;
    slides.push(['/assets/preview-' + item.id + '-' + (i + 1) + '.webp', caption]);
  });
  return slides;
}

function gallery(item, slides) {
  const small = thumbnail(item);
  const cover = !item.art && small !== slides[0][0] ? `srcset="${esc(small)}"` : '';
  return `<figure class="store-gallery">
    <button type="button" id="storeZoom" class="store-preview" aria-label="放大查看，${esc(item.short)}">
      <img ${cover} src="${esc(slides[0][0])}" alt="${esc(item.photo?.alt || item.short + ' · ' + slides[0][1])}" width="1448" height="1086" fetchpriority="high">
      <span>放大查看</span>
    </button>
    <figcaption>
      ${slides.length > 1 ? slides.map(([src, label], i) =>
        `<button type="button" data-spot="${i}" aria-pressed="${i === 0}" aria-label="查看${esc(label)}">
          <img src="${esc(i === 0 ? small : src.replace('/assets/', '/assets/store/gallery-'))}" alt="" width="80" height="60" loading="lazy" decoding="async"></button>`).join('') : ''}
      ${item.photo ? `<div class="store-author">${item.sources.map(source => sourceText(source)).join('')}</div>` : ''}
      <span aria-live="polite">${esc(slides[0][1])}</span>
    </figcaption>
  </figure>`;
}

function bindGallery(page, item, signal) {
  const slides = media(item);
  const saved = history.state?.storeDetail;
  const zoom = page.querySelector('#storeZoom');
  const buttons = page.querySelectorAll('[data-spot]');
  const caption = page.querySelector('.store-gallery figcaption > span');
  let active = 0;
  function select(index) {
    active = (index + slides.length) % slides.length;
    const [src, label] = slides[active];
    const img = zoom.querySelector('img');
    img.removeAttribute('data-fallback');
    if (!active && !item.art && src !== thumbnail(item)) img.srcset = thumbnail(item);
    img.src = src;
    if (active) img.removeAttribute('srcset');
    img.alt = item.photo?.alt || item.short + ' · ' + label;
    zoom.classList.toggle('store-sheet', active > 0 && !!item.preview);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(active === i)));
    caption.textContent = label;
  }
  if (saved?.id === item.id && Number.isInteger(saved.slide) && slides[saved.slide]) select(saved.slide);
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i), { signal }));
  zoom.addEventListener('click', () => preview(page, item, signal, active, select), { signal });
  return () => active;
}

function preview(page, item, signal, active = 0, onSelect) {
  const slides = media(item);
  const many = slides.length > 1;
  const box = overlay(page, item.short, `
    <div class="store-canvas"><button type="button" aria-label="切换原尺寸" aria-pressed="false"><img alt="" src="${esc(slides[active][0])}"></button></div>
    <div class="store-controls">
      ${many ? '<button type="button" data-step="-1">上一张</button>' : ''}
      <span aria-live="polite"></span>
      ${many ? '<button type="button" data-step="1">下一张</button>' : ''}
    </div>`, signal, step);
  const canvas = box.querySelector('.store-canvas');
  const toggle = canvas.querySelector('button');
  const image = canvas.querySelector('img');
  function magnify(on) {
    toggle.setAttribute('aria-pressed', String(on));
    canvas.scrollTo(0, 0);
  }
  function step(delta) {
    active = (active + delta + slides.length) % slides.length;
    onSelect?.(active);
    image.removeAttribute('data-fallback');
    image.src = slides[active][0];
    image.alt = item.photo?.alt || item.short + ' · ' + slides[active][1];
    box.querySelector('.store-controls span').textContent = slides[active][1]
      + (item.photo ? ' · 摄影 ' + item.photo.author + ' · ' + item.photo.license : '')
      + (many ? '  ' + (active + 1) + ' / ' + slides.length : '');
    magnify(false);
  }
  toggle.addEventListener('click', () => magnify(toggle.getAttribute('aria-pressed') !== 'true'));
  for (const button of box.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => step(Number(button.dataset.step)));
  }
  step(0);
}

function primaryAction(item) {
  if (item.download) {
    return `<a class="btn primary" download href="${esc(item.download)}">免费下载 ${esc(item.format)}</a>`;
  }
  if (item.route) return `<a class="btn primary" href="${esc(item.route)}">${item.city ? '制作城市海报' : '打开工作流库'}</a>`;
  return `<button type="button" class="btn primary" data-intent="${esc(item.id)}">登记意向</button>`;
}

function fileSize(bytes) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(2) + ' MiB' : (bytes / 1024).toFixed(1) + ' KiB';
}

function mergeMeta(...values) {
  const seen = new Set();
  return values
    .flatMap(value => String(value || '').split(' · '))
    .map(part => part.trim())
    .filter(part => {
      if (!part || seen.has(part)) return false;
      seen.add(part);
      return true;
    })
    .join(' · ');
}

function fileLabel(item) {
  if (typeof item.file === 'string' && item.file.trim()) return item.file.trim();
  const tail = typeof item.download === 'string' ? item.download.split('/').pop() || '' : '';
  try { return decodeURIComponent(tail); } catch { return tail; }
}

function lineList(value) {
  const list = Array.isArray(value) ? value : value == null ? [] : [value];
  return list.flatMap(entry => {
    if (typeof entry === 'string') return entry.trim() ? [entry.trim()] : [];
    if (typeof entry === 'number') return [String(entry)];
    if (entry && typeof entry === 'object') {
      const text = entry.text ?? entry.desc ?? entry.label ?? entry.name ?? '';
      return typeof text === 'string' && text.trim() ? [text.trim()] : [];
    }
    return [];
  });
}

const digitalUse = '供个人学习、训练与创作使用。商业使用或转发完整资源包，请先联系工作室。';
const merchUse = '仅作概念设计参考，尚未量产；外观、材质与工艺以最终打样为准。';

function fitBlock(item) {
  const merch = item.mode === 'interest';
  const online = item.mode === 'online';
  const good = lineList(item.suitable);
  const bad = lineList(item.notSuitable);
  const fallbackGood = merch
    ? '愿意先留下配色、尺码或使用偏好，等打样与开团后再决定的人。'
    : online
      ? '想按现成步骤完成任务，并愿意把自己的材料替换进去的人。'
      : '需要可直接使用的模板或素材，愿意按自己的内容替换修改的人。';
  const fallbackBad = merch
    ? '现在就需要下单收货，或希望先看到明确材质、尺码和价格的人。'
    : online
      ? '期待打开即自动完成，或不愿核对示例与来源的人。'
      : '想要定制设计、成品服务或长期售后支持的人。';
  const positive = good.length ? good : [fallbackGood];
  const negative = bad.length ? bad : [fallbackBad];
  return `<section class="store-section store-fit" aria-labelledby="storeFitTitle">
    <div>
      <h2 id="storeFitTitle">适合谁</h2>
      <ul>${positive.map(text => `<li>${esc(text)}</li>`).join('')}</ul>
    </div>
    <div>
      <h2>不适合谁</h2>
      <ul>${negative.map(text => `<li>${esc(text)}</li>`).join('')}</ul>
    </div>
  </section>`;
}

function stepRows(item) {
  const raw = Array.isArray(item.steps) ? item.steps : item.steps ? [item.steps] : [];
  const rows = raw.map((step, index) => {
    if (typeof step === 'string' && step.trim()) return { title: `第 ${index + 1} 步`, text: step.trim() };
    if (step && typeof step === 'object') {
      const title = String(step.title ?? step.label ?? step.name ?? '').trim();
      const text = String(step.text ?? step.desc ?? step.body ?? step.detail ?? '').trim();
      if (title || text) return { title: title || `第 ${index + 1} 步`, text };
    }
    return null;
  }).filter(Boolean);
  if (rows.length) return rows;
  if (item.mode === 'interest') return [
    { title: '看设计', text: '查看概念图与设计说明，记下喜欢的款式、配色或尺码。' },
    { title: '留意向', text: '点击「登记意向」，写下配色、尺码或使用偏好；无需付款，也不会生成订单。' },
    { title: '等打样', text: '意向用于评估是否打样与开团，后续进展会在站内更新。' },
  ];
  if (item.route || item.mode === 'online') return [
    { title: '打开', text: '进入在线页面，先浏览分类与示例，选一个接近自己任务的条目。' },
    { title: '替换', text: '把示例材料和交付要求换成自己的内容，复制前先移除个人信息、账号与密钥。' },
    { title: '核对', text: '按步骤执行，交付前对照自己的要求逐项检查结果。' },
  ];
  const file = fileLabel(item);
  if (item.format === 'ICS') return [
    { title: '下载', text: `点击「免费下载」保存 ${file || '日历文件'}。` },
    { title: '导入', text: '用系统日历或支持的日历应用打开文件，选择要导入的目标日历。' },
    { title: '核对', text: '导入后核对赛事日期与名称；具体开赛时间以赛事官网为准。' },
  ];
  if (item.format === 'ZIP' && item.series === '桌面与壁纸') return [
    { title: '下载解压', text: `点击「免费下载」保存 ${file || '压缩包'}，解压到本地文件夹。` },
    { title: '选用文件', text: '按文件名或尺寸说明，挑选自己需要的那一份。' },
    { title: '设置壁纸', text: '电脑使用横版，手机使用竖版。在系统设置里选作桌面或锁屏背景。' },
  ];
  if (item.format === 'PDF') return [
    { title: '下载', text: `点击「免费下载」保存 ${file || 'PDF 文件'}。` },
    { title: '阅读', text: '用 PDF 阅读器打开，可以先挑与当前任务相关的一节。' },
    { title: '练习', text: '照着例子写清自己的目标、限制和交付形式，再配合在线工作流练习。' },
  ];
  return [
    { title: '下载', text: `点击「免费下载」保存 ${file || '文件'}。` },
    { title: '打开', text: '用对应软件打开，建议先另存一份副本再编辑。' },
    { title: '替换', text: '按自己的内容替换示例信息，核对无误后再使用。' },
  ];
}

function includedRows(item) {
  const raw = Array.isArray(item.included) ? item.included : item.included ? [item.included] : [];
  const rows = raw.map(entry => {
    if (typeof entry === 'string' && entry.trim()) return { name: entry.trim(), meta: '' };
    if (entry && typeof entry === 'object') {
      const name = String(entry.name ?? entry.file ?? entry.title ?? entry.label ?? '').trim();
      const meta = String(entry.meta ?? entry.note ?? entry.desc ?? '').trim();
      const format = String(entry.format ?? '').trim();
      const bytes = Number(entry.bytes);
      const size = Number.isFinite(bytes) && bytes > 0 ? fileSize(bytes) : '';
      const info = [format, size, meta].filter(Boolean).join(' · ');
      if (name || info) return { name: name || '文件', meta: info };
    }
    return null;
  }).filter(Boolean);
  if (item.mode === 'download' || item.download) {
    const merged = [];
    const file = fileLabel(item);
    if (file) {
      const bytes = Number(item.bytes);
      const size = Number.isFinite(bytes) && bytes > 0 ? fileSize(bytes) : '';
      merged.push({ name: file, meta: [item.format, size].filter(Boolean).join(' · ') });
    }
    for (const row of rows) {
      const same = merged.find(existing => compactSearch(existing.name) === compactSearch(row.name));
      if (same) same.meta = mergeMeta(same.meta, row.meta);
      else merged.push(row);
    }
    if (!merged.length) merged.push({ name: item.name, meta: item.format || '' });
    return merged;
  }
  if (rows.length) return rows;
  if (item.mode === 'interest') return [
    { name: '概念效果图与设计说明', meta: '仅作设计参考' },
    { name: '意向登记记录', meta: '不生成订单 · 无需付款' },
  ];
  return [
    { name: item.spec || item.name, meta: item.format && item.format !== '在线' ? item.format : '在线使用' },
    { name: '在线页面直接使用，无需下载安装', meta: '' },
  ];
}

function faqRows(item) {
  const raw = Array.isArray(item.faq) ? item.faq : [];
  const rows = raw.map(entry => {
    if (Array.isArray(entry) && entry.length >= 2) {
      return { q: String(entry[0] ?? '').trim(), a: String(entry[1] ?? '').trim() };
    }
    if (entry && typeof entry === 'object') {
      return {
        q: String(entry.q ?? entry.question ?? entry.title ?? '').trim(),
        a: String(entry.a ?? entry.answer ?? entry.text ?? entry.body ?? '').trim(),
      };
    }
    return null;
  }).filter(row => row && row.q && row.a);
  if (rows.length) return rows;
  if (item.mode === 'interest') return [
    { q: '现在可以购买或发货吗？', a: '暂时不能。周边仍是概念设计，尚未量产；登记意向不会生成订单，也不需要付款。' },
    { q: '登记意向后会发生什么？', a: '意向会通过联系页提交给主理人，用来评估是否打样与开团；材质、尺码和价格待打样后确认。' },
  ];
  if (item.route || item.mode === 'online') return [
    { q: '需要安装软件或登录吗？', a: '不需要。页面在浏览器中直接打开即可使用，复制内容后可粘贴到自己的工具里。' },
    { q: '示例内容可以直接照搬吗？', a: '建议先换成自己的任务和材料；复制前请移除个人信息、账号与密钥。' },
  ];
  return [
    { q: '下载需要付费或申请吗？', a: '不需要。数字资源可直接下载，无需注册或申请。' },
    { q: '可以用于商业项目或二次分发吗？', a: digitalUse },
  ];
}

function questionBlock(item) {
  const rows = faqRows(item);
  return `<section class="store-section store-faq" aria-labelledby="storeFaqTitle">
    <h2 id="storeFaqTitle">常见问题</h2>
    ${rows.map(row => `<details><summary>${esc(row.q)}</summary><p>${esc(row.a)}</p></details>`).join('')}
  </section>`;
}

function sourceText(value) {
  if (value == null || value === '' || (Array.isArray(value) && !value.length)) return 'HLGDW 工作室整理';
  const list = Array.isArray(value) ? value : [value];
  const parts = list.map(entry => {
    if (typeof entry === 'string') return entry.trim() ? esc(entry.trim()) : '';
    if (!entry || typeof entry !== 'object') return '';
    const name = String(entry.name ?? entry.title ?? entry.label ?? entry.publisher ?? '').trim();
    const raw = typeof entry.url === 'string' ? entry.url.trim() : '';
    const url = /^https?:\/\//i.test(raw) ? raw : '';
    const checked = String(entry.checkedAt ?? '').trim();
    const date = String(entry.date ?? '').trim();
    const label = esc(name || url);
    const link = url
      ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}<span class="sr-only">（外部网站，新窗口打开）</span></a>`
      : (name ? esc(name) : '');
    if (!link) return '';
    const tailDate = checked || date;
    const tail = tailDate ? `（核实于 ${esc(tailDate)}）` : '';
    return link + tail;
  }).filter(Boolean);
  return parts.length ? parts.join('；') : 'HLGDW 工作室整理';
}

function provenanceBlock(item) {
  const merch = item.mode === 'interest';
  const updated = typeof item.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.updatedAt) ? item.updatedAt : '';
  const license = lineList(item.licenseNote ?? item.license);
  const source = sourceText(item.sources ?? item.source);
  return `<section class="store-section store-provenance" aria-label="来源与授权">
    <dl>
      <div><dt>来源</dt><dd>${source}</dd></div>
      <div><dt>版本</dt><dd>${esc(item.version || (merch ? '概念稿' : '未单独标注版本号'))}</dd></div>
      ${updated ? `<div><dt>更新日期</dt><dd><time datetime="${esc(updated)}">${esc(updated)}</time></dd></div>` : ''}
      ${item.releaseNote ? `<div><dt>发行说明</dt><dd>${esc(item.releaseNote)}</dd></div>` : ''}
      <div><dt>授权</dt><dd>${license.length ? license.map(esc).join('<br>') : esc(merch ? merchUse : digitalUse)}</dd></div>
    </dl>
  </section>`;
}

function specs(item) {
  const merch = item.mode === 'interest';
  const rows = [];
  if (item.spec) rows.push([merch ? '设计元素' : '内容规格', item.spec]);
  const wallpaper = item.format === 'ZIP' && /壁纸/.test([item.title, item.name, item.short, item.desc, item.cat].join(' '));
  if (wallpaper) {
    rows.push(['桌面版', '3840 × 2160、2560 × 1440'], ['手机版', '1440 × 3120、1080 × 1920'],
      ['画面处理', '原稿为 1448 × 1086 和 1086 × 1448，裁切后等比放大。4K 为输出尺寸。']);
  }
  if (item.download) rows.push(['文件', item.format + (item.bytes ? ' · ' + fileSize(item.bytes) : '')]);
  if (merch) rows.push(['当前进度', item.progress || '尚未量产。外观为设计示意，材质、尺寸和价格待定。']);
  return rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('');
}

function detail(item, items, contents) {
  const recommendations = (Array.isArray(item.related) ? item.related : [])
    .map(id => items.find(other => id === other.id)).filter(Boolean);
  const merch = item.mode === 'interest';
  const steps = stepRows(item);
  const included = includedRows(item);
  const includedTitle = item.mode === 'download' || item.download ? '包含文件' : merch ? '包含清单' : '包含内容';
  const stepsTitle = steps.length === 3 ? '三步使用' : `使用步骤（${steps.length} 步）`;
  const readHref = Array.isArray(item.read) && /^(#\/|https?:\/\/)/i.test(item.read[0]) ? String(item.read[0] ?? '') : '';
  const readLabel = Array.isArray(item.read) ? String(item.read[1] ?? '') : '';
  const externalRead = /^https?:\/\//i.test(readHref);
  return `<div class="store-back">
      <a href="#/store" data-return-list>返回好物列表</a><span>${esc(item.series || item.cat || '')}</span>
    </div>
    <article class="store-focus selected-product">
      ${gallery(item, media(item))}
      <div class="store-info">
        <p class="store-eyebrow">${esc(item.scenario)}</p>
        <h1>${esc(item.name)}</h1>
        <p class="store-meta">${esc(item.format)}${item.bytes ? ' · ' + fileSize(item.bytes) : ''} · ${esc(item.price)}</p>
        <p class="store-blurb">${esc(item.desc || '')}</p>
        ${item.id === 'tee' ? `<div class="store-colors">
          <label for="storeColor">配色意向</label>
          <select id="storeColor">
            <option>曜石黑</option><option>岩石灰</option><option>深海蓝</option>
          </select>
          <small>概念图仅展示曜石黑</small>
        </div>` : ''}
        <div class="store-order">
          ${primaryAction(item)}
          ${saveButton(item)}
          <button type="button" id="storeShare">复制链接</button>
        </div>
        ${merch ? '<p class="store-note">周边仅为概念设计。提交意向无需付款，也不会生成订单。</p>' : ''}
        ${item.city ? `<nav class="store-create" aria-label="更多城市作品">
          ${item.works.slice(1).map(work => `<a href="${esc(work.href)}">${esc(work.name)}</a>`).join('')}
        </nav>` : `<a class="store-read" href="#/studio/product?id=${esc(item.id)}">做成分享卡</a>`}
        ${item.art === 'tool' ? `<div class="store-kit">
          <strong>解压后打开 index.html</strong>
          <p>${esc(item.spec)}</p>
          <ul>${item.previewRows.map(row => `<li>${esc(row)}</li>`).join('')}</ul>
        </div>` : ''}
        <div class="store-guide">
          <details>
            <summary>${merch ? '设计与适用场景' : '适用场景与限制'}</summary>
            <p class="store-story">${esc(item.story || item.desc || '')}</p>
            ${fitBlock(item)}
          </details>
          <details>
            <summary>${stepsTitle}</summary>
            <section class="store-section store-steps" aria-label="${stepsTitle}">
              <ol>${steps.map(step => `<li><strong>${esc(step.title)}</strong>${step.text ? `<p>${esc(step.text)}</p>` : ''}</li>`).join('')}</ol>
            </section>
          </details>
          <details data-section="specs">
            <summary>${includedTitle}与规格</summary>
            <section class="store-section store-included" aria-label="${includedTitle}">
              <ul class="store-list">${included.map(row => `<li><span>${esc(row.name)}</span>${row.meta ? `<small>${esc(row.meta)}</small>` : ''}</li>`).join('')}</ul>
            </section>
            <section class="store-section store-specs" aria-label="规格">
              <dl>${specs(item)}</dl>
            </section>
          </details>
          <details>
            <summary>版本、更新与授权</summary>
            ${provenanceBlock(item)}
            <a class="store-read" href="#/credits">全站来源与许可</a>
          </details>
        </div>
        ${contents}
        ${readHref ? `<a class="store-read" href="${esc(readHref)}"${externalRead ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(readLabel || readHref)}</a>` : ''}
        ${questionBlock(item)}
      </div>
    </article>
    <section class="store-others">
      <h2>还可以看看</h2>
      <div>${recommendations.map(other => `<a href="${esc(other.href)}">${shot(other)}<span>${esc(other.short)}</span></a>`).join('')}</div>
    </section>`;
}

async function showDetail(page, item, items, signal, params) {
  if (!item) {
    page.innerHTML = '<div class="error-state"><h1>没有找到这件好物</h1><a class="btn ghost" href="#/store" data-return-list>浏览全部好物</a></div>';
    return;
  }
  let contents = '';
  if (item.id === 'calendar') {
    const { CALENDAR_2027 } = await import('./track.js');
    if (signal.aborted) return;
    contents = `<details class="store-inside"><summary>查看收录赛事</summary>
      ${CALENDAR_2027.map((meet, index) => `<a href="#/track?event=${index}">
        <span>${esc(meet.startDate.slice(5).replace('-', ' / '))}</span>${esc(meet.name)}</a>`).join('')}
    </details>`;
  }
  if (item.id === 'workflows') {
    const { WORKFLOWS } = await import('../flows.js');
    if (signal.aborted) return;
    contents = `<details class="store-inside"><summary>查看全部工作流</summary>
      ${WORKFLOWS.map(flow => `<a href="#/workflows?id=${encodeURIComponent(flow.id)}">
        <span>${esc(flow.cat)}</span>${esc(flow.title)}</a>`).join('')}
    </details>`;
  }
  page.innerHTML = detail(item, items, contents);
  lazyShots(page, signal)();
  page.querySelector('a[download]')?.addEventListener('click', event => {
    if (!event.defaultPrevented && !recordDownload(item)) toast('已发起下载，本机未能保存这次记录。');
  }, { signal });
  const currentSlide = bindGallery(page, item, signal);
  const sections = [...page.querySelectorAll('.store-info details')];
  const colorPicker = page.querySelector('#storeColor');
  const saved = history.state?.storeDetail;
  if (saved?.id === item.id) {
    sections.forEach((section, index) => { section.open = !!saved.expanded?.[index]; });
    if (colorPicker?.options[saved.color]) colorPicker.selectedIndex = saved.color;
  } else {
    const target = new Map([['specs', '[data-section="specs"]'], ['faq', '.store-faq'], ['related', '.store-others']]).get(params.get('s'));
    const section = target && page.querySelector(target);
    if (section) {
      if (section.tagName === 'DETAILS') section.open = true;
      section.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }

  // 从相关推荐或关联工具返回时，保持已经展开的内容、预览图和配色。
  page.addEventListener('click', event => {
    if (!event.target.closest('a[href^="#/"]')) return;
    history.replaceState({ ...history.state, storeDetail: {
      id: item.id, slide: currentSlide(), expanded: sections.map(section => section.open),
      color: colorPicker?.selectedIndex,
    } }, '');
  }, { signal });
  const share = page.querySelector('#storeShare');
  share.addEventListener('click', () => copyText(publicLink(item.href), share), { signal });
  page.querySelector('[data-intent]')?.addEventListener('click', () => {
    const color = colorPicker?.value;
    openContact('项目合作', '登记意向：' + item.name + (color ? '\n偏好配色：' + color : ''));
  }, { signal });
}

function vote(item) {
  const votes = Number.isSafeInteger(item.votes) && item.votes >= 0 ? item.votes : 0;
  return `<div class="store-vote">
    <button class="btn ghost" type="button" data-lab="${esc(item.name)}" data-lab-votes="${votes}"
      aria-description="${esc(item.name)}"></button>
    <p role="status"></p>
  </div>`;
}

function laboratory(items) {
  const track = items.find(item => item.id === 'track-lab');
  return `${tabs(true)}
    <nav class="store-back" aria-label="实验室导航"><a href="#/studio">返回创作台</a></nav>
    ${track ? `<article class="store-track">
      <img src="/assets/store/labs-start.webp" alt="短跑选手蹬离起跑器" width="960" height="562" loading="eager" decoding="async">
      <div class="store-track-inner">
        <p>第九道 · 百米模拟</p>
        <h2 lang="en">THE NINTH LANE</h2>
        <h3>冠军冲线时，你跑到了哪里？</h3>
        <p>输入你的百米成绩，拖动时间轴，看每一段的模拟距离。</p>
        <div class="store-actions">
          <a class="btn primary" href="#/race-lab">进入第九道</a>
          <a class="btn ghost" href="#/track-lab">经典百米实验室</a>
          ${vote(track)}
        </div>
      </div>
    </article>` : ''}
    <nav class="store-lab-links" aria-label="更多实验工具">
      <a href="#/ai/real-test">工程 AI 实测</a>
      <a href="#/store?cat=tools">离线工具</a>
      <a href="#/training">训练日</a><a href="#/pace">节奏卡</a>
      <a href="#/pb">个人 PB 档案</a><a href="#/tools">田径工具箱</a>
      <a href="#/bib">纪念号码布</a><a href="#/ai-assistant">AI 决策台</a>
    </nav>
    <p class="store-note">催更数字为初始值加上你的选择，仅保存在当前浏览器。再次点击即可取消。</p>
    ${items.filter(item => item !== track).map(item => `<article class="store-project">
      <p class="store-state">${item.id === 'agent-hub' ? '现已开放' : esc(item.status)}</p>
      <div>
        <h2>${item.id === 'agent-hub' ? 'Agent 工作流库' : esc(item.name)}</h2>
        <p class="store-blurb">${item.id === 'agent-hub' ? '从学习、工程、创作和效率场景中选择任务，复制指令，再填入自己的材料。' : esc(item.desc)}</p>
        ${item.id === 'agent-hub' ? '<a class="store-read" href="#/workflows">打开工作流库</a>' : ''}
        ${item.id === 'residency' ? '<a class="store-read" href="#/join">加入共创</a>' : ''}
      </div>
      ${vote(item)}
    </article>`).join('')}`;
}

// 沿用旧版完整项目名作为键，避免丢失已有的本地记录。
function bindVote(button, signal) {
  const key = 'lab-' + button.dataset.lab;
  const base = Number(button.dataset.labVotes);
  function paint(on) {
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? '已催更 ✓ · ' + (base + 1) : '+1 催更 · ' + base;
  }
  function unavailable() {
    button.disabled = true;
    button.nextElementSibling.textContent = '此浏览器无法保存催更记录。';
  }
  try {
    paint(localStorage.getItem(key) === '1');
  } catch {
    paint(false);
    unavailable();
    return;
  }
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') === 'true';
    try {
      if (on) localStorage.removeItem(key);
      else localStorage.setItem(key, '1');
      paint(!on);
    } catch {
      unavailable();
    }
  }, { signal });
}

export default async function render(page, { hash, signal, params = new URLSearchParams() }) {
  if (hash === '#/labs' || hash === '#/studio/labs') {
    const { items } = await getData('labs');
    if (signal.aborted) return;
    if (!Array.isArray(items) || !items.length || items.some(item =>
      !item || !/^[a-z0-9-]+$/.test(item.id || '') || typeof item.name !== 'string'
    )) throw new Error('暂时无法读取实验室项目');
    page.innerHTML = laboratory(items);
    page.querySelectorAll('[data-lab]').forEach(button => bindVote(button, signal));
    return;
  }
  const { getCatalogue } = await import('../catalogue.js');
  const items = await getCatalogue();
  if (signal.aborted) return;
  const id = hash.slice('#/store/'.length);
  if (id) return showDetail(page, items.find(item => item.id === id), items, signal, params);
  page.innerHTML = catalogue(items);
  bindCatalogue(page, featured(items), signal, params);
}
