import { ARTICLES, NEWS, newsHref } from '../content.js';
import { publicLink, activeLayer, copyText, esc, navigateTo, reducedMotion, syncLayers, toast } from '../utils.js';
import { makePoster } from '../poster.js';
import { mountPoll } from './weekly.js';
import { openContact } from './contact.js';
import { readState, recordReading, remember } from '../library.js';

const $ = id => document.getElementById(id);
const weeklyKeys = Object.keys(ARTICLES);
// 原刊发布日期与订阅源保持一致。新稿可在内容模块指定 pubDate。
const issueDate = '2026-12-28';
const figures = {
  '/su-bingtian.jpg': [1920, 1280, '/assets/reading-su-bingtian.webp'],
  '/hero-finish.jpg': [1920, 960, '/assets/reading-lead.webp'],
  '/hero-start.jpg': [1763, 1175, '/assets/reading-hero-start.webp'],
  '/chen-yujie.jpg': [660, 1009],
  '/yan-ziyi.jpg': [800, 1067],
  '/join-ai.jpg': [1920, 1280],
  '/ai-time.jpg': [1535, 1920, '/assets/reading-ai-time.webp'],
};
// 按固定文章标识关联原稿的成绩，排序调整不会错位。
const stats = {
  'su-bingtian-tokyo-983': [['9.83 s', '百米亚洲纪录'], ['0.142 s', '起跑反应'], ['9.98 s', '决赛第六名']],
  'seville-thompson': [['9.77 s', '塞维尔世锦赛夺冠'], ['9.75 s', '汤普森个人最好'], ['9.82 s', '塞维尔 2026 赛季']],
  'boonson-990': [['9.90 s', '百米亚运纪录'], ['19.88 s', '追平 200 米亚洲纪录'], ['9.83 s', '下一个目标']],
  'chen-yujie-1106': [['11.06 s', '百米亚运金牌'], ['22.84 s', '200 米个人最好'], ['3 金 1 银', '亚运身兼四项']],
  'yan-ziyi-7174': [['71.74 m', '女子标枪亚洲纪录'], ['70.46 m', '亚运夺金'], ['历史第二', '女子标枪']],
};
const promptExample = '目标：做 10 页田径主题 PPT，给社团招新用。\n限制：今晚交，只要大图大字。\n交付：每页一个标题加一张图，末页留联系方式。\n先列计划，再动手。';

let current = null;
let opener = null;
let openerGroup = null;
let dialog;
let pointerSelection = '';
let resumeTimer;
let done = false;

function adjacent(offset) {
  const { index, isNews } = current;
  const size = isNews ? NEWS.length : weeklyKeys.length;
  const n = (index + offset + size) % size;
  if (isNews) return { href: newsHref(n), article: NEWS[n] };
  const key = weeklyKeys[n];
  return { href: `#/weekly/${key}`, article: ARTICLES[key] };
}

function articleDate(article) {
  if (!article.pubDate) return issueDate;
  const date = new Date(article.pubDate);
  return Number.isNaN(date.getTime()) ? issueDate
    : new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(date);
}

function minutes(article) {
  const plainText = [article.intro, ...article.body].join('').replace(/<\/?(?:h4|b)>|\s/g, '');
  return Math.max(1, Math.ceil(plainText.length / 450));
}

// 旧稿只有小标题与加粗两种标记，其余内容按纯文本渲染。
function typeset(body) {
  const headings = [];
  const paragraphs = body.map(line => {
    const title = /^<h4>(.+)<\/h4>$/.exec(line);
    if (title) {
      const idx = headings.push(title[1]) - 1;
      return `<h2 tabindex="-1" id="articleSection${idx}">${esc(title[1])}</h2>`;
    }
    const text = line.split(/<b>(.*?)<\/b>/g).map((part, i) =>
      i % 2 ? `<strong>${esc(part)}</strong>` : esc(part)).join('');
    return `<p>${text}</p>`;
  });
  return { headings, paragraphs: paragraphs.join('') };
}

function storyExtras() {
  const { article, href } = current;
  if (href === '#/weekly/w2') {
    return `<div class="prompt-block"><div>提示词示例<button type="button" data-copy-prompt>复制</button></div><pre>${esc(promptExample)}</pre></div>`;
  }
  const records = stats[article.id];
  if (!records) return '';
  const lab = article.id === 'su-bingtian-tokyo-983'
    ? '<a class="btn ghost" href="#/track-lab">在百米实验室回看前 60 米 →</a>' : '';
  return `<dl class="stat-grid">${records.map(([number, label]) =>
    `<div><dt>${esc(label)}</dt><dd>${esc(number)}</dd></div>`).join('')}</dl>${lab}`;
}

function renderBody() {
  const { article, isNews, index } = current;
  const { headings, paragraphs } = typeset(article.body);
  const links = [-1, 1].map(offset => {
    const next = adjacent(offset);
    return `<a href="${esc(next.href)}" rel="${offset < 0 ? 'prev' : 'next'}">
      <span>${offset < 0 ? '← 上一篇' : '下一篇 →'}</span>
      <strong>${esc(next.article.title)}</strong>
    </a>`;
  });
  $('dBody').innerHTML = `
    <aside class="article-rail" aria-label="文章工具">
      ${headings.length ? `<nav id="readerSections" aria-label="本文目录">${headings.map((title, n) =>
        `<button type="button" data-section="${n}">${esc(title)}</button>`).join('')}</nav>` : ''}
      <div class="reader-actions">
        <button type="button" class="save-item" data-save="${esc(current.href)}" data-kind="文章" data-title="${esc(article.title)}">收藏</button>
        <button type="button" id="articleReadToggle" data-read-toggle>标为已读</button>
        <button type="button" class="reader-contents" aria-controls="readerSections" aria-expanded="false" ${headings.length ? '' : 'hidden'}>本文目录</button>
      </div>
    </aside>
    <div class="article-column">
      <article aria-labelledby="dTitle" class="article-copy">${paragraphs}${storyExtras()}</article>
      <div class="article-credit">
        <span class="sources">${isNews || current.href === '#/weekly/w1'
          ? '世界田联 · 新华社 · HLGDW 整理' : current.href === '#/weekly/w3'
            ? '《时代》杂志 · HLGDW 整理' : 'HLGDW 工作室'}</span>
        <a class="cta-article" href="#/contact">聊聊这篇内容 ↗</a>
      </div>
      <div class="reader-end"><button type="button" data-read-toggle>标为已读</button><a href="#/space">我的空间</a></div>
      <nav class="prevnext" aria-label="继续阅读">${links.join('')}</nav>
      ${isNews ? '' : '<div class="article-poll"></div>'}
    </div>`;
  $('dIdx').textContent = `${index + 1} / ${isNews ? NEWS.length : weeklyKeys.length}`;
  $('dPrev').title = `上一篇 · ${adjacent(-1).article.title}`;
  $('dNext').title = `下一篇 · ${adjacent(1).article.title}`;
  if (!isNews) mountPoll(dialog.querySelector('.article-poll'));
}

function renderOpener() {
  const { article, isNews } = current;
  const date = articleDate(article);
  dialog.classList.toggle('weekly-issue', !isNews);
  $('dTag').textContent = article.tag;
  // 周刊按分句排标题，新闻中的姓名、地名和比赛成绩尽量连排。
  const fragments = isNews
    ? article.title.split(/(\d+ [秒米] \d+|「[^」]+」|苏炳添|布森|陈妤颉|严子怡|塞维尔|汤普森|东京|亚洲人?|亚运)/g)
    : article.title.split(/(?<=[：，])/);
  $('dTitle').innerHTML = fragments.map((phrase, i) =>
    isNews && i % 2 === 0 ? esc(phrase) : `<span>${esc(phrase)}</span>`).join('');
  $('dLead').textContent = article.intro;
  $('dMeta').innerHTML = `<span>HLGDW 工作室</span><time datetime="${date}">${date.replaceAll('-', '.')}</time><span>约 ${minutes(article)} 分钟</span>`;
  const figure = $('dFigure');
  const size = figures[article.img];
  figure.hidden = !size;
  $('dImg')?.remove();
  if (!size) return;
  const [width, height, preview] = size;
  const img = new Image(width, height);
  img.id = 'dImg';
  img.className = 'hero';
  img.alt = article.cap || article.title;
  img.loading = 'eager';
  img.decoding = 'async';
  if (preview) img.srcset = preview;
  img.src = article.img;
  $('dCap').textContent = article.cap || '';
  figure.prepend(img);
}

function updateProgress() {
  const max = dialog.scrollHeight - dialog.clientHeight;
  const value = current && max > 0 ? Math.min(100, Math.max(0, dialog.scrollTop / max * 100)) : 0;
  $('progress').style.width = `${value}%`;
  $('progress').setAttribute('aria-valuenow', Math.round(value));
  if (!current) return;
  const baseline = dialog.querySelector('.detail-top').getBoundingClientRect().bottom + 32;
  const sections = dialog.querySelectorAll('[data-section]');
  let active = null;
  for (const button of sections) {
    if ($('articleSection' + button.dataset.section).getBoundingClientRect().top <= baseline) active = button;
  }
  for (const button of sections) {
    if (button === active) button.setAttribute('aria-current', 'location');
    else button.removeAttribute('aria-current');
  }
}

function showReadState() {
  for (const button of dialog.querySelectorAll('[data-read-toggle]')) {
    button.textContent = done ? '已读' : '标为已读';
    button.title = done ? '标记为未读' : '标记为已读';
    button.setAttribute('aria-pressed', String(done));
  }
}

function savePosition(force = false) {
  clearTimeout(resumeTimer);
  if (!current || (!force && done)) return;
  const { article, href } = current;
  const max = dialog.scrollHeight - dialog.clientHeight;
  const pixel = Math.max(0, Math.round(dialog.scrollTop));
  const percent = max > 0 ? Math.max(0, Math.min(100, Math.round(pixel / max * 100))) : 0;
  // 跨屏幕宽度时以正文段落为锚点。投票区异步展开时，正文坐标不受影响。
  const blocks = dialog.querySelectorAll('.article-copy > *');
  const baseline = dialog.querySelector('.detail-top').getBoundingClientRect().bottom + 12;
  const anchor = Array.from(blocks).findLastIndex(node => node.getBoundingClientRect().top <= baseline);
  const offset = anchor < 0 ? 0 : Math.round(baseline - blocks[anchor].getBoundingClientRect().top);
  const ok = recordReading({ href, title: article.title, done, percent: done ? 100 : percent,
    pixel, width: dialog.clientWidth, anchor, offset });
  if (!ok && force) {
    done = !done;
    toast('无法保存已读状态，请检查浏览器存储权限。');
  }
}

function restorePosition(state) {
  done = Boolean(state?.done);
  showReadState();
  dialog.scrollTop = 0;
  if (!state || done || !state.pixel) return;
  if (dialog.clientWidth === state.width) {
    dialog.scrollTop = state.pixel;
    return;
  }
  const block = dialog.querySelectorAll('.article-copy > *')[state.anchor];
  const top = dialog.querySelector('.detail-top').getBoundingClientRect().bottom + 12;
  dialog.scrollTop = block ? block.getBoundingClientRect().top - top + state.offset
    : state.percent / 100 * (dialog.scrollHeight - dialog.clientHeight);
}

function selectedText() {
  const selection = document.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return '';
  const node = selection.getRangeAt(0).commonAncestorContainer;
  const inText = dialog.querySelector('.article-copy').contains(node) || $('dLead').contains(node) || $('dTitle').contains(node);
  return inText ? selection.toString().trim() : '';
}

function shareURL() {
  return publicLink(current.href);
}

function copyQuote(event) {
  const excerpt = pointerSelection || selectedText() || current.article.intro;
  pointerSelection = '';
  const url = shareURL();
  copyText(`“${excerpt}”\n—— HLGDW《${current.article.title}》\n${url}`, event.currentTarget);
}

function handleAction(event) {
  if (!current) return;
  const target = event.target.closest('button, a');
  if (!target) return;
  const { article, href } = current;
  if (target.hasAttribute('data-read-toggle')) {
    done = !done;
    savePosition(true);
    showReadState();
  } else if (target.matches('.reader-contents')) {
    const expanded = target.getAttribute('aria-expanded') !== 'true';
    target.setAttribute('aria-expanded', String(expanded));
    $('readerSections').classList.toggle('expanded', expanded);
    if (expanded) $('readerSections').querySelector('button')?.focus({ preventScroll: true });
  } else if (target.id === 'articlePoster') {
    makePoster({ tag: article.tag, date: articleDate(article), title: article.title,
      lead: article.intro, url: `https://hlgdw.pages.dev/${href}` });
  } else if (target.matches('.cta-article') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    openContact('技术交流', `想聊聊《${article.title}》：`);
  } else if (target.hasAttribute('data-copy-prompt')) {
    copyText(promptExample, target);
  } else if (target.hasAttribute('data-section')) {
    const heading = $('articleSection' + target.dataset.section);
    $('readerSections').classList.remove('expanded');
    dialog.querySelector('.reader-contents').setAttribute('aria-expanded', 'false');
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
  }
}

function handleKeys(event) {
  if (!current || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey ||
      event.altKey || event.shiftKey || event.repeat || activeLayer() !== 'detailPage') return;
  if (event.target.closest?.('input, textarea, select, [contenteditable], [role="slider"], [role="radiogroup"]')) return;
  if (!['ArrowLeft', 'ArrowRight', 'Backspace'].includes(event.key)) return;
  if (event.key !== 'Backspace' && !document.getSelection()?.isCollapsed) return;
  event.preventDefault();
  if (event.key === 'Backspace') returnFromArticle();
  else navigateTo(adjacent(event.key === 'ArrowLeft' ? -1 : 1).href);
}

export function initArticle() {
  if (dialog) return;
  const page = $('detailPage');
  if (!page) return;
  dialog = page;
  const openerBox = document.createElement('header');
  openerBox.className = 'article-opener';
  openerBox.innerHTML = `<div class="article-headline"><div class="meta-row" id="dMeta"></div><p class="lead" id="dLead"></p></div>
    <figure id="dFigure" hidden><figcaption id="dCap" class="cap"></figcaption></figure>`;
  $('dImg')?.remove();
  $('dCap')?.remove();
  openerBox.firstElementChild.prepend($('dTag'), $('dTitle'));
  $('dBody').before(openerBox);
  const quote = document.createElement('button');
  quote.id = 'copyQuote';
  quote.type = 'button';
  quote.textContent = '复制引用';
  quote.setAttribute('aria-label', '复制引用，选中正文可引用选段，未选时复制导读');
  quote.title = '选中正文后复制引用，未选择时引用导读';
  const pager = $('dPager');
  pager.style.removeProperty('display');
  pager.hidden = false;
  pager.setAttribute('role', 'group');
  pager.setAttribute('aria-label', '文章翻页');
  const brand = new Image();
  brand.src = '/assets/hlgdw-logo.svg';
  brand.alt = 'HLGDW';
  brand.className = 'reader-logo';
  const poster = document.createElement('button');
  poster.id = 'articlePoster';
  poster.type = 'button';
  poster.textContent = '分享海报';
  poster.setAttribute('aria-haspopup', 'dialog');
  $('copyLink').before(brand, pager, quote);
  $('copyLink').after(poster);
  poster.addEventListener('click', handleAction);
  $('progress').hidden = true;
  $('progress').setAttribute('role', 'progressbar');
  $('progress').setAttribute('aria-label', '阅读进度');
  $('dBack').setAttribute('aria-keyshortcuts', 'Escape Backspace');
  $('dPrev').setAttribute('aria-keyshortcuts', 'ArrowLeft');
  $('dNext').setAttribute('aria-keyshortcuts', 'ArrowRight');
  $('dBack').addEventListener('click', returnFromArticle);
  $('dPrev').addEventListener('click', () => navigateTo(adjacent(-1).href));
  $('dNext').addEventListener('click', () => navigateTo(adjacent(1).href));
  $('copyLink').addEventListener('click', e => copyText(shareURL(), e.currentTarget));
  quote.addEventListener('pointerdown', () => { pointerSelection = selectedText(); });
  quote.addEventListener('pointercancel', () => { pointerSelection = ''; });
  quote.addEventListener('click', copyQuote);
  $('dBody').addEventListener('click', handleAction);
  document.addEventListener('keydown', handleKeys);
  dialog.addEventListener('scroll', () => {
    updateProgress();
    clearTimeout(resumeTimer);
    if (current && !done) resumeTimer = setTimeout(savePosition, 240);
  }, { passive: true });
  window.addEventListener('pagehide', () => savePosition());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) savePosition();
  });
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(updateProgress);
    observer.observe(dialog.querySelector('.detail-inner'));
    observer.observe(dialog);
  }
}

export function openDetail(resolved) {
  initArticle();
  if (!dialog || !resolved) return;
  savePosition();
  if (!current) {
    opener = document.activeElement;
    openerGroup = opener?.closest('#spaceSaved, #spaceResume, #spaceRecent');
  }
  pointerSelection = '';
  current = resolved;
  document.title = `${resolved.article.title} · HLGDW`;
  renderOpener();
  renderBody();
  dialog.hidden = false;
  $('progress').hidden = false;
  dialog.classList.add('open');
  syncLayers();
  restorePosition(readState(resolved.href));
  remember(resolved.href, resolved.article.title);
  $('dBack').focus({ preventScroll: true });
  updateProgress();
}

export function closeDetail() {
  if (!current) return;
  savePosition();
  current = null;
  pointerSelection = '';
  dialog.classList.remove('open');
  $('progress').hidden = true;
  $('dBody').replaceChildren();
  $('dImg')?.remove();
  $('dFigure').hidden = true;
  updateProgress();
  syncLayers();
  // 在阅读期间，收藏夹与继续阅读会刷新并替换链接。
  if (!opener?.isConnected && openerGroup?.isConnected) {
    opener = Array.from(openerGroup.querySelectorAll('a[href]')).find(link => link.hash === opener?.hash)
      || openerGroup.querySelector('a[href]') || $('spaceShelf');
  }
  if (opener?.isConnected && !opener.closest('[inert]')) opener.focus({ preventScroll: true });
  opener = null;
  openerGroup = null;
}

export function returnFromArticle() {
  if (!current) return;
  if (history.state?.articleBack) history.back();
  else location.replace(current.isNews ? '#/track' : '#/weekly');
}
