import { NOTES, TRUST_PAGES } from '../trust-data.js';

const CONTACT_EMAIL = '2899265225@qq.com';
const UPDATED_AT = '2026-12-30';
const HASH_LINK = /^#\/[a-z0-9-]+(?:\/[a-z0-9-]+)?(?:\?[A-Za-z0-9_.~%=&+-]+)?$/i;
const SLUG = /^[a-z0-9-]+$/;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function safeHash(href) {
  return typeof href === 'string' && HASH_LINK.test(href) ? href : null;
}

function safeExternal(href) {
  if (typeof href !== 'string') return null;
  try {
    const url = new URL(href);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function decorateExternal(anchor) {
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.append(el('span', 'trust-arrow', '↗'));
  anchor.querySelector('.trust-arrow').setAttribute('aria-hidden', 'true');
  anchor.append(el('span', 'sr-only', '（在新窗口打开）'));
}

// 生成一个安全链接；目标不合法时退化为纯文本。
function makeLink({ label, href, note, className, external = false, arrow = true }) {
  const text = String(label ?? '');
  const destination = external ? safeExternal(href) : safeHash(href);
  if (!destination) {
    const span = el('span', className || 'trust-link', text);
    if (note) span.append(el('span', 'trust-link-note', String(note)));
    return span;
  }
  const anchor = el('a', className || 'trust-link');
  anchor.href = destination;
  const head = el('span', 'trust-link-label', text);
  anchor.append(head);
  if (note) anchor.append(el('span', 'trust-link-note', String(note)));
  if (external) decorateExternal(anchor);
  else if (arrow) {
    const tail = el('span', 'trust-arrow', '→');
    tail.setAttribute('aria-hidden', 'true');
    anchor.append(tail);
  }
  return anchor;
}

function listNode(tag, items, className) {
  const list = el(tag, className);
  for (const item of Array.isArray(items) ? items : []) {
    if (item === undefined || item === null) continue;
    list.append(el('li', null, item));
  }
  return list;
}

function linksNode(items) {
  const list = el('ul', 'trust-linklist');
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== 'object') continue;
    const href = typeof item.href === 'string' ? item.href : '';
    const external = href.startsWith('https://');
    const li = el('li');
    li.append(makeLink({
      label: item.label, href, note: item.note, external,
      className: 'trust-link', arrow: true
    }));
    list.append(li);
  }
  return list;
}

function blockNode(block) {
  if (!block || typeof block !== 'object') return null;
  switch (block.type) {
    case 'p':
      return el('p', null, block.text);
    case 'h2':
      return el('h2', null, block.text);
    case 'h3':
      return el('h3', null, block.text);
    case 'ul':
      return listNode('ul', block.items, 'trust-list');
    case 'ol':
      return listNode('ol', block.items, 'trust-list trust-list-numbered');
    case 'steps': {
      const list = el('ol', 'trust-steps');
      for (const item of Array.isArray(block.items) ? block.items : []) {
        if (item === undefined || item === null) continue;
        list.append(el('li', null, item));
      }
      return list;
    }
    case 'quote': {
      const quote = el('blockquote', 'trust-quote');
      quote.append(el('p', null, block.text));
      return quote;
    }
    case 'links':
      return linksNode(block.items);
    default:
      return typeof block.text === 'string' && block.text ? el('p', null, block.text) : null;
  }
}

function blocksFragment(blocks) {
  const fragment = document.createDocumentFragment();
  for (const block of Array.isArray(blocks) ? blocks : []) {
    const node = blockNode(block);
    if (node) fragment.append(node);
  }
  return fragment;
}

function buildHeader({ eyebrow, title, summary, updatedAt, tag, headingId = 'trustTitle' }) {
  const header = el('header', 'trust-head');
  if (eyebrow) header.append(el('p', 'trust-eyebrow', eyebrow));
  const heading = el('h1', null, title);
  heading.id = headingId;
  header.append(heading);

  const meta = el('p', 'trust-meta');
  if (tag) meta.append(el('span', 'trust-tag', tag));
  if (updatedAt) {
    const date = el('span', 'trust-date');
    date.append(document.createTextNode('更新于 '));
    const time = el('time', null, updatedAt);
    time.dateTime = updatedAt;
    date.append(time);
    meta.append(date);
  }
  if (meta.childNodes.length) header.append(meta);
  if (summary) header.append(el('p', 'trust-summary', summary));
  return header;
}

function renderSections(sections) {
  const holder = el('div', 'trust-sections');
  for (const section of Array.isArray(sections) ? sections : []) {
    if (!section || typeof section !== 'object') continue;
    const node = el('section', 'trust-section');
    if (typeof section.id === 'string' && /^[a-z0-9-]+$/.test(section.id)) {
      node.id = 'trust-' + section.id;
      node.setAttribute('aria-labelledby', node.id + '-title');
    }
    const heading = el('h2', 'trust-section-title', section.title);
    if (node.id) heading.id = node.id + '-title';
    node.append(heading, el('div', 'trust-prose'));
    node.querySelector('.trust-prose').append(blocksFragment(section.body));
    holder.append(node);
  }
  return holder;
}

function actionLink({ label, href, external = false, className = 'trust-action' }) {
  return makeLink({ label, href, external, className, arrow: true });
}

function contactBlock(kind) {
  const section = el('section', 'trust-contact');
  section.setAttribute('aria-labelledby', 'trustContactTitle');
  const heading = el('h2', 'trust-contact-title', '来源与更正');
  heading.id = 'trustContactTitle';
  const copy = kind === 'note'
    ? '这篇手记依据工作室的开发记录和站内功能整理。发现遗漏或错误，请附上相关页面和可供查证的材料。'
    : '本页依据工作室的开发记录与站内功能整理。图片出处、字体许可和纠错记录可在来源页查阅。导出或清除个人记录，请前往我的空间。';

  const actions = el('div', 'trust-actions');
  actions.append(
    actionLink({ label: '来源、许可与更正', href: '#/credits' }),
    actionLink({ label: '纠错与反馈', href: '#/contact' }),
    actionLink({ label: '我的空间', href: '#/space' }),
    actionLink({ label: 'GitHub · HLGDW', href: 'https://github.com/HLGDW', external: true })
  );

  const mailLine = el('p', 'trust-mail');
  mailLine.append(document.createTextNode('联系邮箱：'));
  const mail = el('a', 'trust-inline-link', CONTACT_EMAIL);
  mail.href = 'mailto:' + CONTACT_EMAIL;
  mailLine.append(mail);

  section.append(heading, el('p', null, copy), actions, mailLine);
  return section;
}

function backNav(back, related = []) {
  const nav = el('nav', 'trust-back');
  nav.setAttribute('aria-label', '继续阅读与返回');
  const links = el('div', 'trust-back-links');
  if (back) links.append(makeLink({ label: back.label, href: back.href, className: 'trust-back-link' }));
  for (const item of related) {
    if (item && item.label && item.href) {
      links.append(makeLink({ label: item.label, href: item.href, className: 'trust-back-link' }));
    }
  }
  nav.append(links);
  return nav;
}

function sectionIndex(sections) {
  const nav = el('nav', 'trust-index');
  nav.setAttribute('aria-label', '页内目录');
  for (const { id, title } of sections) {
    const button = el('button', '', title.replace(/（.*）$/, ''));
    button.type = 'button';
    button.setAttribute('aria-controls', 'trust-' + id);
    button.addEventListener('click', () => {
      const section = document.getElementById('trust-' + id);
      if (!section) return;
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    nav.append(button);
  }
  return nav;
}

function noteSequence(note) {
  const index = NOTES.indexOf(note);
  const items = [];
  for (const step of [-1, 1]) {
    const other = NOTES[index + step];
    if (!other || !SLUG.test(other.slug)) continue;
    items.push({ label: other.title, note: step === 1 ? '下一篇' : '上一篇', href: '#/notes/' + other.slug });
  }
  items.push({ label: '回到周刊专题', note: '制作手记', href: '#/weekly?series=notes' });
  const nav = el('nav', 'trust-sequence');
  nav.setAttribute('aria-label', '制作手记连载');
  nav.append(linksNode(items));
  return nav;
}

function renderTrustPage(view, page) {
  if (!page) {
    renderNotFound(view);
    return;
  }
  const article = el('article', 'trust trust-doc');
  article.setAttribute('aria-labelledby', 'trustTitle');
  article.append(buildHeader({
    eyebrow: page.eyebrow, title: page.title, summary: page.summary, updatedAt: page.updatedAt || UPDATED_AT
  }));
  article.append(sectionIndex(page.sections), renderSections(page.sections));
  article.append(contactBlock('page'));
  const isPrivacy = page === TRUST_PAGES.privacy;
  article.append(backNav(
    { label: '← 回到首页', href: '#/home' },
    isPrivacy
      ? [{ label: '内容准则与披露', href: '#/standards' }, { label: '制作手记', href: '#/notes' }]
      : [{ label: '隐私与数据', href: '#/privacy' }, { label: '制作手记', href: '#/notes' }]
  ));
  view.replaceChildren(article);
}

function renderNotesList(view) {
  const article = el('article', 'trust trust-notes-page');
  article.setAttribute('aria-labelledby', 'trustTitle');
  const latest = NOTES.map(note => note.date).filter(Boolean).sort().at(-1) || UPDATED_AT;
  article.append(buildHeader({
    eyebrow: 'STUDIO NOTES',
    title: '制作手记',
    updatedAt: latest,
    summary: '写下一个工具从想法到上线的过程，讲清每个数字从哪里来，设计为什么这样取舍。'
  }));

  const section = el('section', 'trust-section');
  section.setAttribute('aria-labelledby', 'trustNotesList');
  const heading = el('h2', 'trust-section-title', '全部手记');
  heading.id = 'trustNotesList';
  section.append(heading);

  const list = el('ol', 'trust-notes');
  for (const note of NOTES) {
    if (!note || typeof note.slug !== 'string' || !SLUG.test(note.slug)) continue;
    const li = el('li');
    const card = el('a', 'trust-note-card');
    card.href = '#/notes/' + note.slug;
    const meta = el('p', 'trust-note-meta');
    if (note.tag) meta.append(el('span', 'trust-tag', note.tag));
    if (note.date) {
      const time = el('time', null, note.date);
      time.dateTime = note.date;
      meta.append(time);
    }
    const title = el('h3', 'trust-note-title', note.title);
    const summary = el('p', 'trust-note-summary', note.summary);
    const more = el('span', 'trust-note-more');
    more.append(document.createTextNode('阅读全文 '));
    const arrow = el('span', 'trust-arrow', '→');
    arrow.setAttribute('aria-hidden', 'true');
    more.append(arrow);
    card.append(meta, title, summary, more);
    li.append(card);
    list.append(li);
  }
  section.append(list);
  article.append(section, contactBlock('page'));
  article.append(backNav(
    { label: '← 回到首页', href: '#/home' },
    [{ label: '隐私与数据', href: '#/privacy' }, { label: '内容准则与披露', href: '#/standards' }]
  ));
  view.replaceChildren(article);
}

function renderNote(view, slug) {
  const note = NOTES.find(item => item && item.slug === slug);
  if (!note) {
    renderNoteNotFound(view);
    return;
  }
  const article = el('article', 'trust trust-note');
  article.setAttribute('aria-labelledby', 'trustTitle');
  article.append(buildHeader({
    eyebrow: '制作手记',
    title: note.title,
    summary: note.summary,
    updatedAt: note.date || UPDATED_AT,
    tag: note.tag
  }));

  const body = el('div', 'trust-prose trust-note-body');
  body.append(blocksFragment(note.body));
  article.append(body, noteSequence(note), contactBlock('note'));
  article.append(backNav(
    { label: '← 返回制作手记', href: '#/notes' },
    [{ label: '隐私与数据', href: '#/privacy' }, { label: '内容准则与披露', href: '#/standards' }]
  ));
  view.replaceChildren(article);
}

function renderNoteNotFound(view) {
  const section = el('section', 'error-state trust-404');
  section.setAttribute('role', 'alert');
  section.setAttribute('aria-labelledby', 'trust404Title');
  const eyebrow = el('p', 'trust-eyebrow', '404 · 制作手记');
  const heading = el('h1', null, '这篇手记还没找到');
  heading.id = 'trust404Title';
  const copy = el('p', null, '没有找到对应的制作手记，可能是地址写错了，或者它还没有发布。');
  const actions = el('div', 'trust-404-actions');
  const back = el('a', 'btn primary', '返回制作手记');
  back.href = '#/notes';
  const home = el('a', 'btn ghost', '回到首页');
  home.href = '#/home';
  actions.append(back, home);
  section.append(eyebrow, heading, copy, actions);
  view.replaceChildren(section);
}

function renderNotFound(view) {
  const section = el('section', 'error-state trust-404');
  section.setAttribute('role', 'alert');
  section.setAttribute('aria-labelledby', 'trust404Title');
  const heading = el('h1', null, '页面不存在');
  heading.id = 'trust404Title';
  section.append(el('p', 'trust-eyebrow', '404 · HLGDW'), heading, el('p', null, '没有找到这个页面。'));
  const actions = el('div', 'trust-404-actions');
  const back = el('a', 'btn primary', '回到首页');
  back.href = '#/home';
  actions.append(back);
  section.append(actions);
  view.replaceChildren(section);
}

function parseSlug(value) {
  let raw = String(value || '').split('?')[0].split('#')[0];
  try { raw = decodeURIComponent(raw); } catch { /* Keep the raw value for matching. */ }
  raw = raw.replace(/\/+$/, '');
  return raw;
}

export default function render(view, { signal, key = '', type = '', hash = '', params } = {}) {
  if (!view || signal?.aborted) return;
  const cleanKey = String(key || '').replace(/^\/+/, '');
  const cleanType = String(type || '');
  const route = cleanType === 'trust' ? cleanKey : cleanType;

  if (cleanType === 'privacy' || route === 'privacy' || cleanKey === 'privacy') {
    renderTrustPage(view, TRUST_PAGES.privacy);
    return;
  }
  if (cleanType === 'standards' || route === 'standards' || cleanKey === 'standards') {
    renderTrustPage(view, TRUST_PAGES.standards);
    return;
  }

  let slug = '';
  if (route.startsWith('notes/')) slug = parseSlug(route.slice(6));
  else if (cleanKey.startsWith('notes/')) slug = parseSlug(cleanKey.slice(6));
  else if (hash.startsWith('#/notes/')) slug = parseSlug(hash.slice(8));
  if (slug) {
    renderNote(view, slug);
    return;
  }

  if (cleanType === 'notes' || route === 'notes' || cleanKey === 'notes') {
    renderNotesList(view);
    return;
  }
  if (cleanType === 'trust' && !cleanKey) {
    renderNotesList(view);
    return;
  }
  renderNotFound(view);
}
