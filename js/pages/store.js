import { getData } from '../api.js';
import { getCatalogue } from '../catalogue.js';
import { publicLink, copyText, esc, toast } from '../utils.js';
import { openContact } from './contact.js';

function tabs(labs) {
  return `<nav class="store-tabs" aria-label="好物与实验室">
    ${[['#/store', '灵感好物'], ['#/labs', '未来实验室']].map(([url, title]) =>
      (url === '#/labs') === labs
        ? `<h1><a href="${url}" aria-current="page">${title}</a></h1>`
        : `<a href="${url}">${title}</a>`
    ).join('')}
  </nav>`;
}

function shot(item, eager = false) {
  return `<span class="store-shot"><img src="${item.image}" alt="" width="1448" height="1086"
    loading="${eager ? 'eager' : 'lazy'}" decoding="async"></span>`;
}

function saveButton(item) {
  return `<button type="button" class="save-item" data-save="${item.href}" data-kind="好物"
    data-title="${esc(item.name)}">收藏</button>`;
}

function entry(item, index) {
  return `<article class="store-entry">
    <a class="store-more" href="${item.href}">
      ${shot(item, index < 3)}
      ${item.isNew ? '<span class="store-new">新品</span>' : ''}
      <p class="store-meta">${item.format}<span>${item.price}</span></p>
      <h2>${esc(item.short)}</h2>
    </a>
    <div class="store-quick">
      ${saveButton(item)}
      <button type="button" data-compare="${item.id}" aria-pressed="false"
        aria-label="对比，${esc(item.short)}">对比</button>
    </div>
  </article>`;
}

const groups = {
  all: ['全部', () => true],
  digital: ['数字资源', item => item.mode !== 'interest'],
  merch: ['品牌周边', item => item.mode === 'interest'],
  free: ['免费下载', item => item.mode === 'download'],
};

function catalogue(items) {
  const feature = items.find(item => item.id === 'mat');
  return `${tabs(false)}
    <a class="store-feature" href="${feature.href}">
      <img src="${feature.image}" width="1448" height="1086" fetchpriority="high" alt="桌垫上的电路逐渐延伸成跑道">
      <div>
        <p>本期新作 · 概念周边</p>
        <h2>当电路接上跑道</h2>
        <p>Circuit × Track 桌垫</p>
        <span class="btn primary">查看设计</span>
      </div>
    </a>
    <section aria-label="好物目录" class="store-catalogue">
      <div class="store-tools">
        <div class="store-groups" role="group" aria-label="好物分类">
          ${Object.entries(groups).map(([key,[name]]) =>
            `<button type="button" aria-controls="storeShelf" data-group="${key}">${name}</button>`).join('')}
        </div>
        <input type="search" id="storeSearch" placeholder="搜索好物或文件格式" aria-label="搜索好物或文件格式" maxlength="64" autocomplete="off">
        <select id="storeMode" aria-label="获取方式">
          <option value="">获取方式</option><option value="download">直接下载</option>
          <option value="online">在线使用</option><option value="interest">登记意向</option>
        </select>
        <select id="storeSort" aria-label="好物排序">
          <option value="new">最新上架</option><option value="name">名称排序</option><option value="mode">获取方式排序</option>
        </select>
      </div>
      <div class="store-total"><span role="status"></span><button type="button" hidden data-reset>重置筛选</button></div>
      <div class="store-shelf" id="storeShelf"></div>
      <aside class="store-tray" aria-label="已选择的好物" hidden>
        <span role="status"></span><button type="button" data-clear>清空</button>
        <button type="button" class="btn primary" data-review>查看对比</button>
      </aside>
    </section>
    <p class="store-note">数字资源免费使用。周边均为概念设计，仅登记意向，无需付款。</p>`;
}

// 浏览器后退时恢复本条历史记录的搜索、选择和滚动位置。分享链接保持干净。
function bindCatalogue(page, items, signal) {
  const find = selector => page.querySelector(selector);
  const result = find('.store-shelf');
  const search = find('#storeSearch');
  const mode = find('#storeMode');
  const sort = find('#storeSort');
  const tray = find('.store-tray');
  const state = history.state?.store;
  let group = Object.hasOwn(groups, state?.group) ? state.group : 'all';
  const chosen = new Set(items.filter(i => Array.isArray(state?.ids) && state.ids.includes(i.id)).slice(0, 3).map(i => i.id));
  if (typeof state?.search === 'string') search.value = state.search.slice(0, 64);
  if (state?.mode) mode.value = state.mode;
  if (state?.sort) sort.value = state.sort;
  if (mode.selectedIndex < 0) mode.selectedIndex = 0;
  if (sort.selectedIndex < 0) sort.selectedIndex = 0;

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
  function refresh() {
    const query = search.value.trim().toLowerCase();
    const matches = items.filter(item =>
      groups[group][1](item) && (!mode.value || item.mode === mode.value) &&
      [item.short, item.name, item.desc, item.spec, item.format, item.cat, item.price]
        .join(' ').toLowerCase().includes(query));
    if (sort.value === 'name') matches.sort((a, b) => a.short.localeCompare(b.short, 'zh-CN', { numeric: true }));
    if (sort.value === 'mode') {
      const methods = ['download', 'online', 'interest'];
      matches.sort((a, b) => methods.indexOf(a.mode) - methods.indexOf(b.mode));
    }
    for (const button of page.querySelectorAll('[data-group]')) {
      button.setAttribute('aria-pressed', String(group === button.dataset.group));
    }
    find('.store-total span').textContent = matches.length + ' 件好物';
    find('[data-reset]').hidden = !query && !mode.value && sort.value === 'new' && group === 'all';
    result.innerHTML = matches.length ? matches.map(entry).join('') :
      '<div class="store-empty"><h2>没有匹配的好物</h2><p>换个关键词，或重置上方筛选。</p></div>';
    mark();
  }
  refresh();
  if (Number.isFinite(state?.top) && state.top > 0) requestAnimationFrame(() => {
    if (!signal.aborted) scrollTo({ top: state.top, behavior: 'instant' });
  });
  search.addEventListener('input', refresh, { signal });
  for (const control of [mode, sort]) control.addEventListener('change', refresh, { signal });

  page.addEventListener('click', event => {
    const el = event.target.closest('button,a');
    if (!el) return;
    if (el.matches('a')) {
      history.replaceState({ ...history.state, store: {
        group, search: search.value, mode: mode.value, sort: sort.value, ids: [...chosen], top: scrollY,
      } }, '');
    } else if (el.dataset.group) {
      group = el.dataset.group;
      mode.value = '';
      refresh();
    } else if (el.hasAttribute('data-reset')) {
      group = 'all';
      search.value = mode.value = '';
      sort.value = 'new';
      refresh();
      search.focus({ preventScroll: true });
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
      compare(page, [...chosen].map(id => items.find(item => item.id === id)), signal);
    }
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
  const rows = [['用途', 'desc'], ['规格', 'spec'], ['形式', 'format'], ['获取', 'price']];
  overlay(page, '好物对比', `
    <div class="store-matrix">
      <table>
        <thead><tr><td></td>${items.map(item => `<th scope="col"><a href="${item.href}">${shot(item, true)}${esc(item.short)}</a></th>`).join('')}</tr></thead>
        <tbody>${rows.map(([label, key]) => `<tr><th scope="row">${label}</th>${items.map(item =>
          `<td>${esc(item[key])}</td>`).join('')}</tr>`).join('')}
          <tr><th scope="row">详情</th>${items.map(item =>
            `<td><a href="${item.href}" aria-label="查看${esc(item.short)}">查看</a></td>`).join('')}</tr>
        </tbody>
      </table>
    </div>`, signal);
}


function media(item) {
  const merch = item.mode === 'interest';
  const slides = [[item.image, merch ? '概念效果图' : '封面效果图']];
  if (merch) slides.push(['/assets/detail-' + item.id + '.webp', '设计细节 · 概念图']);
  item.preview?.forEach((caption, i) => slides.push(['/assets/preview-' + item.id + '-' + (i + 1) + '.webp', caption]));
  return slides;
}

function gallery(item, slides) {
  return `<figure class="store-gallery">
    <button type="button" id="storeZoom" class="store-preview" aria-label="放大查看，${esc(item.short)}">
      <img src="${item.image}" alt="${esc(item.short + ' · ' + slides[0][1])}" width="1448" height="1086" fetchpriority="high">
      <span>放大查看</span>
    </button>
    <figcaption>
      ${slides.length > 1 ? slides.map(([src, label], i) =>
        `<button type="button" data-spot="${i}" aria-pressed="${i === 0}" aria-label="查看${esc(label)}">
          <img src="${src}" alt="" width="80" height="60" decoding="async"></button>`).join('') : ''}
      <span aria-live="polite">${slides[0][1]}</span>
    </figcaption>
  </figure>`;
}

function bindGallery(page, item, signal) {
  const slides = media(item);
  const zoom = page.querySelector('#storeZoom');
  const buttons = page.querySelectorAll('[data-spot]');
  const caption = page.querySelector('.store-gallery figcaption span');
  let active = 0;
  function select(index) {
    active = (index + slides.length) % slides.length;
    const [src, label] = slides[active];
    const img = zoom.querySelector('img');
    img.removeAttribute('data-fallback');
    img.src = src;
    img.alt = item.short + ' · ' + label;
    zoom.classList.toggle('store-sheet', active > 0 && !!item.preview);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(active === i)));
    caption.textContent = label;
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i), { signal }));
  zoom.addEventListener('click', () => {
    const many = slides.length > 1;
    const box = overlay(page, item.short, `
      <div class="store-canvas"><button type="button" aria-label="切换原尺寸" aria-pressed="false"><img alt="" src="${slides[active][0]}"></button></div>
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
      select(active + delta);
      image.removeAttribute('data-fallback');
      image.src = slides[active][0];
      image.alt = item.short + ' · ' + slides[active][1];
      box.querySelector('.store-controls span').textContent = slides[active][1] + (many ? '  ' + (active + 1) + ' / ' + slides.length : '');
      magnify(false);
    }
    toggle.addEventListener('click', () => magnify(toggle.getAttribute('aria-pressed') !== 'true'));
    for (const button of box.querySelectorAll('[data-step]')) {
      button.addEventListener('click', () => step(Number(button.dataset.step)));
    }
    step(0);
  }, { signal });
}

function primaryAction(item) {
  if (item.download) {
    return `<a class="btn primary" download href="${item.download}">免费下载 ${item.format}</a>`;
  }
  if (item.route) return `<a class="btn primary" href="${item.route}">打开工作流库</a>`;
  return `<button type="button" class="btn primary" data-intent="${item.id}">登记意向</button>`;
}

function fileSize(bytes) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(2) + ' MiB' : (bytes / 1024).toFixed(1) + ' KiB';
}

function specs(item) {
  const merch = item.mode === 'interest';
  const rows = [[merch ? '设计元素' : '内容规格', item.spec]];
  if (item.format === 'ZIP') {
    rows.push(['桌面版', '3840 × 2160、2560 × 1440'], ['手机版', '1440 × 3120、1080 × 1920'],
      ['画面处理', '原稿为 1448 × 1086 和 1086 × 1448，裁切后等比放大。4K 为输出尺寸。']);
  }
  if (item.download) rows.push(['文件', item.format + (item.bytes ? ' · ' + fileSize(item.bytes) : '')]);
  rows.push(['版本', (merch ? '概念稿' : 'v1.0') + ' · 2026.12.30']);
  if (item.download) rows.push(['本次更新', item.isNew ? '首版发布' : '开放完整文件直接下载，无需申请。']);
  rows.push(merch
    ? ['当前进度', '尚未量产。外观为设计示意，材质、尺寸和价格待定。']
    : ['使用范围', '供个人学习、训练与创作。商业使用或转发完整资源包，请先联系工作室。']);
  return rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('');
}

function detail(item, items, contents) {
  const recommendations = item.related.map(id => items.find(other => id === other.id)).filter(Boolean);
  const merch = item.mode === 'interest';
  return `<div class="store-back">
      <a href="#/store">返回全部好物</a><span>${item.cat}</span>
    </div>
    <article class="store-focus selected-product">
      ${gallery(item, media(item))}
      <div class="store-info">
        <h1>${esc(item.name)}</h1>
        <p class="store-blurb">${esc(item.desc)}</p>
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
        <h2>${merch ? '设计想法' : '打开之后'}</h2>
        <p class="store-story">${esc(item.story)}</p>
        ${item.read ? `<a class="store-read" href="${item.read[0]}">${esc(item.read[1])}</a>` : ''}
        ${contents}<dl>${specs(item)}</dl>
      </div>
    </article>
    <section class="store-others">
      <h2>还可以看看</h2>
      <div>${recommendations.map(other => `<a href="${other.href}">${shot(other)}<span>${esc(other.short)}</span></a>`).join('')}</div>
    </section>`;
}

async function showDetail(page, item, items, signal) {
  if (!item) {
    page.innerHTML = '<div class="error-state"><h1>没有找到这件好物</h1><a class="btn ghost" href="#/store">浏览全部好物</a></div>';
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
  bindGallery(page, item, signal);
  const share = page.querySelector('#storeShare');
  share.addEventListener('click', () => copyText(publicLink(item.href), share), { signal });
  page.querySelector('[data-intent]')?.addEventListener('click', () => {
    const color = page.querySelector('#storeColor')?.value;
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
    ${track ? `<article class="store-track">
      <img src="/track-start.jpg" alt="短跑选手蹬离起跑器" width="1600" height="937" loading="eager" decoding="async">
      <div class="store-track-inner">
        <p>现已开放</p>
        <h2>Track Lab</h2>
        <h3>百米赛道实时模拟器</h3>
        <p>输入你的百米成绩，看看冲线时和名将相差多少米。</p>
        <div class="store-actions">
          <a class="btn primary" href="#/track-lab">进入模拟器</a>
          ${vote(track)}
        </div>
      </div>
    </article>` : ''}
    <nav class="store-lab-links" aria-label="更多实验工具">
      <a href="#/pb">个人 PB 档案</a><a href="#/tools">田径工具箱</a>
      <a href="#/bib">纪念号码布</a><a href="#/ai-assistant">选模型</a>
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

export default async function render(page, { hash, signal }) {
  if (hash === '#/labs') {
    const { items } = await getData('labs');
    if (signal.aborted) return;
    if (!Array.isArray(items) || !items.length || items.some(item =>
      !item || !/^[a-z0-9-]+$/.test(item.id || '') || typeof item.name !== 'string'
    )) throw new Error('暂时无法读取实验室项目');
    page.innerHTML = laboratory(items);
    page.querySelectorAll('[data-lab]').forEach(button => bindVote(button, signal));
    return;
  }
  const items = await getCatalogue();
  if (signal.aborted) return;
  const id = hash.slice('#/store/'.length);
  if (id) return showDetail(page, items.find(item => item.id === id), items, signal);
  page.innerHTML = catalogue(items);
  bindCatalogue(page, items, signal);
}
