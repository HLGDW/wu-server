import { ARTICLES, NEWS, newsHref } from '../content.js';
import { readState } from '../library.js';
import { siteAPI, getData } from '../api.js';
import { esc, storageGet, storageSet } from '../utils.js';
import { openContact } from './contact.js';

const issueDate = '2026-12-28'; // 与本期 RSS 的发布日期一致
const pollID = 'issue2';
const voteKey = 'hlgdw-poll-' + pollID;
const choices = [
  '田径冬训观察：塞维尔、汤普森与布森备战 2027',
  'AI Agent 实测：一个能直接落地的自动化用法',
  '学生党与独立开发者：真正值回票价的免费云与 AI 工具',
  '我有其他想看的选题 →',
];
const visible = item => item && !item.hidden && !item.deleted &&
  item.status !== 'hidden' && item.status !== 'deleted';

// 专题编号只表示阅读顺序。周刊、新闻和手记继续用各自原有的固定地址。
const sections = [
  ['', '本期'], ['track', '田径'], ['ai', 'AI'], ['notes', '制作手记'],
];
const issueHref = key => `#/weekly/${encodeURIComponent(key)}`;
const labelOf = item => item.tag?.split('·').at(-1)?.trim() || '';
const serial = n => String(n + 1).padStart(2, '0');
// 按原稿图片匹配同构图的小图，周刊顺序变化时也不会串图。
const coverSources = {
  '/hero-finish.jpg': '/assets/reading-lead.webp',
  '/join-ai.jpg': '/assets/reading-issue-ai.webp',
  '/ai-time.jpg': '/assets/reading-issue-time.webp',
};

function cover([key, article], feature = false) {
  const title = article.title || '';
  const headline = title.replace(/^[^：]*第一期：/, '').split(/(?<=，)/u);
  const intro = (article.intro || article.lead || '')
    .replace(/^HLGDW 田径周报第一期：/, '')
    .replace(/^用 AI 干活[^。]*。/, '');
  const picture = /^\/[\w-]+\.(?:jpg|webp|png)$/i.test(article.img) ? article.img : '';
  const href = issueHref(key);
  const [width, height] = feature ? [1920, 960] : key === 'w3' ? [1535, 1920] : [1920, 1280];
  const candidate = coverSources[picture] ? `srcset="${coverSources[picture]}"` : '';
  const image = picture ? `<img src="${esc(picture)}" ${candidate} decoding="async" width="${width}" height="${height}"
    loading="${feature ? 'eager' : 'lazy'}" alt="${esc(article.cap || title)}">` : '';
  return `<article class="wk-story ${feature ? 'wk-lead' : 'wk-brief'}">
    <a href="${href}">
      ${image}
      <div class="wk-copy">
        <div class="wk-byline">${esc(labelOf(article))}</div>
        <h2>${headline.map(part => `<span>${esc(part)}</span>`).join('')}</h2>
        <p class="wk-summary">${esc(intro)}</p>
        <span class="wk-read" data-reader-href="${href}"></span>
      </div>
    </a>
  </article>`;
}

function issue(entries) {
  const [lead, ...briefs] = entries;
  if (!lead) return '<p class="wk-empty">本期暂无文章。</p>';
  return `<div class="wk-columns">${cover(lead, true)}
    ${briefs.length ? `<div class="wk-briefs">${briefs.map(entry => cover(entry)).join('')}</div>` : ''}
  </div>`;
}

async function series(key, entries) {
  let title, more, items;
  if (key === 'features') {
    const { FEATURES } = await import('../data/features.js');
    title = '原创专题';
    more = ['#/features', '全部原创专题'];
    items = FEATURES;
  } else if (key === 'notes') {
    const { NOTES } = await import('../trust-data.js');
    title = '工作室的制作日记';
    more = ['#/notes', '全部手记'];
    items = NOTES.filter(visible).map(note => ({
      href: '#/notes/' + encodeURIComponent(note.slug), title: note.title, tag: note.tag, summary: note.summary,
    }));
  } else {
    const track = key === 'track';
    title = track ? '从百米跑道到标枪赛场' : '从提问到选模型';
    more = track ? ['#/track-desk', '田径资料台'] : ['#/ai-desk', '更多 AI 动态'];
    items = entries.filter(([, article]) => labelOf(article).startsWith(track ? '田径' : 'AI'))
      .map(([id, article]) => ({ href: issueHref(id), title: article.title, tag: labelOf(article) }));
    if (track) {
      for (const [index, item] of NEWS.entries()) {
        if (visible(item) && item.tag?.startsWith('田径')) {
          items.push({ href: newsHref(index), title: item.title, tag: labelOf(item) });
        }
      }
    }
  }
  return `<section class="wk-series" aria-label="专题连载">
    <header><h2>${title}</h2><a href="${more[0]}">${more[1]} <span aria-hidden="true">→</span></a></header>
    <ol>${items.map((item, i) => `<li class="wk-story">
      <a href="${esc(item.href)}">
        <span class="wk-no" aria-hidden="true">${serial(i)}</span>
        <div><div class="wk-byline">${esc(item.tag)}</div>
          <h3>${esc(item.title)}</h3>
          ${item.summary ? `<p class="wk-summary">${esc(item.summary)}</p>` : ''}
        </div>
        <span class="wk-read" ${key === 'notes' ? '' : `data-reader-href="${esc(item.href)}"`}>阅读全文</span>
      </a></li>`).join('')}</ol>
  </section>`;
}

export default async function render(page, { signal, params } = {}) {
  const entries = Object.entries(ARTICLES).filter(([, article]) => visible(article));
  const selected = params?.get('tab') === 'features' ? 'features' : sections.find(([id]) => id === params?.get('series'))?.[0] || '';
  const content = selected ? await series(selected, entries) : issue(entries);
  if (signal?.aborted) return;
  page.innerHTML = `<div class="wk-edition">
    <header class="wk-masthead">
      <div class="wk-title">
        <span lang="en" aria-hidden="true">WEEKLY</span>
        <h1>每周发布</h1>
        ${!selected ? `<div class="wk-issue">第一期 <time datetime="${issueDate}">${issueDate.replaceAll('-', '.')}</time></div>` : ''}
      </div>
      <div class="wk-nav">
        <nav id="weeklySeries" aria-label="周刊与专题连载">
          ${sections.map(([key, label]) => `<a href="#/weekly${key ? '?series=' + key : ''}"${selected === key ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
        </nav>
        <nav class="wk-shortcuts" aria-label="周刊快捷入口">
          <a href="#/features">原创专题</a>
          <a href="#/poll">下期投票</a><a href="#/discuss">公开讨论墙</a>
          <a href="/rss.html" target="_blank" rel="noopener noreferrer">RSS 订阅 <span aria-hidden="true">↗</span><span class="sr-only">（新窗口打开）</span></a>
        </nav>
      </div>
    </header>
    ${content}
    <div id="pollBox"></div>
    <section id="discuss" class="disc" aria-label="公开讨论墙"></section>
  </div>`;
  // 阅读层覆盖在周刊上方，返回后原卡片显示上次阅读的位置。
  function refreshLinks() {
    for (const label of page.querySelectorAll('[data-reader-href]')) {
      const state = readState(label.dataset.readerHref);
      const action = state?.done ? '已读 · 再读一遍' : state?.pixel && state.percent < 100
        ? `继续阅读 · ${state.percent}%` : '阅读全文';
      if (action === label.textContent) continue;
      label.textContent = action;
      const link = label.closest('a');
      link.setAttribute('aria-label', `${action}，${link.querySelector('h2, h3').textContent}`);
    }
  }
  refreshLinks();
  window.addEventListener('hlgdw:reading', refreshLinks, { signal });
  mountPoll(page.querySelector('#pollBox'));
  mountDiscussion(page.querySelector('#discuss'), signal);
}

// 周刊和文章层都可以挂载投票。一次写入同步更新两个视图，旧读取不得回滚已确认的计票结果。
function savedChoice() {
  const saved = storageGet(voteKey);
  return /^[012]$/.test(saved) ? Number(saved) : null;
}
let myVote = savedChoice();
let voting = false;
let counts = null;
let reading = false;
let voteError = '';
let readError = '';
let revision = 0;

function parseCounts(result) {
  const values = result?.counts;
  if (!Array.isArray(values) || values.length < 3 ||
      !values.slice(0, 3).every(n => Number.isSafeInteger(n) && n >= 0)) {
    throw new Error('暂时无法读取票数。');
  }
  return values.slice(0, 3);
}

function showStatus(node, message, retry) {
  node.textContent = message;
  if (!retry) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'like-btn wk-retry';
  button.textContent = '重试';
  button.addEventListener('click', retry, { once: true });
  node.append(' ', button);
}

function paintPoll(el) {
  const total = counts?.reduce((sum, n) => sum + n, 0);
  el.querySelectorAll('[data-poll]').forEach((button, i) => {
    if (i === 3) return;
    button.disabled = voting || myVote !== null;
    button.setAttribute('aria-pressed', String(i === myVote));
    if (!counts) return;
    const pct = total ? Math.round(100 * counts[i] / total) : 0;
    button.querySelector('.bar').style.width = pct + '%';
    button.querySelector('.pct').textContent = `${counts[i]} 票 · ${pct}%`;
  });
  const message = voting ? '正在提交…' : voteError || readError ||
    (myVote !== null ? '已投票 · 感谢参与' : !counts ? '正在读取票数…' : total ? `共 ${total} 票` : '暂无投票');
  showStatus(el.querySelector('.poll-done'), message, !voting && readError && !voteError && !reading && refreshPoll);
}

function paintPolls() {
  document.querySelectorAll('.wk-poll').forEach(paintPoll);
}

async function refreshPoll() {
  if (reading || voting) return;
  const version = revision;
  reading = true;
  readError = '';
  paintPolls();
  try {
    const result = await siteAPI('poll');
    if (version === revision) counts = parseCounts(result);
  } catch (error) {
    if (version === revision) readError = error.message || '暂时无法读取票数。';
  } finally {
    reading = false;
    paintPolls();
  }
}

async function vote(choice) {
  if (choice === 3) {
    openContact('选题建议', '【下期选题建议】');
    return;
  }
  myVote ??= savedChoice();
  if (voting || myVote !== null) return paintPolls();
  voting = true;
  voteError = '';
  paintPolls();
  try {
    const result = await siteAPI('poll', { poll: pollID, choice });
    const next = parseCounts(result);
    if (!next[choice]) throw new Error('未收到计票确认，请刷新后再试。');
    revision++;
    counts = next;
    readError = '';
    myVote = choice;
    storageSet(voteKey, String(choice));
  } catch (error) {
    voteError = error.message || '未能确认投票结果，请刷新票数。';
  } finally {
    voting = false;
    paintPolls();
  }
}

export function mountPoll(root) {
  if (!root) return;
  root.innerHTML = `<section class="poll wk-poll" aria-label="下期选题投票">
    <div class="wk-prompt"><span class="wk-label">下期选题投票</span>
      <h3>第二期，<span>你最想先看哪一篇？</span></h3>
      <p class="privacy-note">匿名投票，同一网络每 10 分钟最多一票，无法保证严格一人一票。</p>
    </div>
    <div class="poll-opts">${choices.map((title, i) => `
      <button type="button" class="poll-opt" data-poll="${i}" data-i="${i}">
        <span class="row"><span>${esc(title)}</span><span class="pct"></span></span>
        <span class="bar" aria-hidden="true"></span>
      </button>`).join('')}
      <p role="status" class="poll-done"></p>
    </div>
  </section>`;
  const panel = root.firstElementChild;
  panel.querySelectorAll('[data-poll]').forEach((button, i) => {
    button.addEventListener('click', () => vote(i));
  });
  paintPoll(panel);
  refreshPoll();
}

// 草稿只保留在本次浏览中。切换话题不串稿，切页期间复用正在提交的表单。
const drafts = new Map();
const liked = new Set();
const reader = { nick: '', badge: '读者', topic: '', message: '' };
let pendingWall = null;

function discussionEntries(topic, state) {
  const seeds = (topic.seed || []).map((item, index) => {
    const id = `seed:${topic.id}:${index}`;
    return { ...item, id, likes: (item.likes || 0) + (state.seedLikes?.[id] || 0) };
  });
  return [...seeds, ...state.items.filter(item => item?.topic === topic.id)].filter(visible);
}

async function mountDiscussion(root, signal) {
  if (pendingWall) {
    root.replaceWith(pendingWall);
    return;
  }
  root.innerHTML = `<div class="wk-wall-heading">
      <h2>公开讨论墙</h2>
      <div class="lb-controls" role="group" aria-label="切换话题"></div>
    </div>
    <h3 class="wk-question"></h3>
    <div class="wk-wall">
      <div class="disc-cards"></div>
      <form class="disc-form" hidden>
        <div class="wk-reader">
          <input id="discNick" aria-label="称呼" placeholder="称呼（可选）" maxlength="20">
          <select id="discBadge" aria-label="身份">
            <option>读者</option><option>田径迷</option><option>AI 玩家</option><option>开发者</option><option>学生</option>
          </select>
        </div>
        <input type="text" name="website" tabindex="-1" aria-hidden="true" autocomplete="off" hidden>
        <textarea id="discText" required maxlength="240" aria-label="观点" placeholder="写下你的看法（2–240 字）"></textarea>
        <div class="wk-submit">
          <span id="discCount">0 / 240</span><button type="submit" class="btn primary" id="discPost">发布观点</button>
        </div>
      </form>
      <p class="poll-done" role="status" aria-live="polite">正在读取讨论…</p>
    </div>`;
  const form = root.querySelector('form');
  const status = root.querySelector('[role=status]');
  const tabs = root.querySelector('.lb-controls');
  const cards = root.querySelector('.disc-cards');
  const text = form.querySelector('#discText');
  const nick = form.querySelector('#discNick');
  const badge = form.querySelector('#discBadge');
  let topics, state, active, entries;

  function setStatus(message) {
    reader.message = message;
    showStatus(status, message);
  }

  function saveDraft() {
    drafts.set(active.id, text.value);
    reader.nick = nick.value;
    reader.badge = badge.value;
    form.querySelector('#discCount').textContent = `${[...text.value].length} / 240`;
  }

  function draw() {
    root.querySelector('.wk-question').textContent = active.title;
    for (const button of tabs.querySelectorAll('button')) {
      const selected = button.dataset.topic === active.id;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
    entries = discussionEntries(active, state);
    cards.innerHTML = entries.map((item, i) => `
      <article class="disc-card">
        <header><b>${esc(item.nick || '匿名读者')}</b><span class="tag2">${esc(item.badge || '读者')}</span></header>
        <p>${esc(item.text || '')}</p>
        <div class="wk-feedback"><span>${esc(item.date || '')}</span>
          <button type="button" class="like-btn" data-like="${i}" ${liked.has(item.id) ? 'disabled' : ''}>
            ${liked.has(item.id) ? '已赞同' : '+1 赞同'} · <span>${esc(item.likes || 0)}</span>
          </button>
        </div>
      </article>`).join('') || '<p class="wk-empty">这个话题还没有留言。</p>';
  }

  async function send(payload) {
    if (pendingWall || !form.isConnected || form.elements.website.value) return;
    saveDraft();
    pendingWall = root;
    setStatus('正在提交…');
    for (const button of root.querySelectorAll('button')) button.disabled = true;
    text.readOnly = !payload.like;
    try {
      const result = await siteAPI('discussions', payload);
      if (!Array.isArray(result?.items)) throw new Error('未能确认保存结果，请刷新后核对。');
      state = result;
      if (payload.like) liked.add(payload.like);
      else if (text.value.trim() === payload.text) text.value = '';
      saveDraft();
      setStatus(payload.like ? '已赞同' : '已发布');
    } catch (error) {
      setStatus(error.message || '未能确认保存结果，请刷新后核对。');
    } finally {
      pendingWall = null;
      text.readOnly = false;
      for (const button of root.querySelectorAll('button')) button.disabled = false;
      draw();
    }
  }

  try {
    const [data, wall] = await Promise.all([getData('discussions'), siteAPI('discussions')]);
    if (signal?.aborted || !root.isConnected) return;
    if (!Array.isArray(data?.topics) || !Array.isArray(wall?.items)) throw new Error();
    topics = data.topics.filter(visible);
    if (!topics.length) {
      showStatus(status, '暂无公开话题。');
      return;
    }
    state = wall;
  } catch {
    if (!signal?.aborted && root.isConnected) {
      showStatus(status, '讨论暂时无法读取。', () => mountDiscussion(root, signal));
    }
    return;
  }

  active = topics.find(topic => topic.id === reader.topic) || topics[0];
  reader.topic = active.id;
  tabs.innerHTML = topics.map(topic => `<button type="button" data-topic="${esc(topic.id)}"
    aria-label="${esc(topic.tag)} · ${esc(topic.title)}">${esc(topic.tag)}</button>`).join('');
  tabs.addEventListener('click', event => {
    const button = event.target.closest('[data-topic]');
    if (!button || pendingWall || active.id === button.dataset.topic) return;
    saveDraft();
    active = topics.find(topic => topic.id === button.dataset.topic);
    reader.topic = active.id;
    text.value = drafts.get(active.id) || '';
    saveDraft();
    setStatus('');
    draw();
  });
  cards.addEventListener('click', event => {
    const button = event.target.closest('[data-like]');
    if (!button || button.disabled) return;
    const entry = entries[Number(button.dataset.like)];
    if (entry?.id && !liked.has(entry.id)) send({ like: entry.id });
  });
  form.addEventListener('input', saveDraft);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (pendingWall || form.elements.website.value) return;
    const body = text.value.trim();
    if ([...body].length < 2 || [...body].length > 240) {
      setStatus('请填写 2 到 240 字的观点。');
      text.focus();
      return;
    }
    if ([...nick.value.trim()].length > 20) {
      setStatus('称呼请控制在 20 字以内。');
      nick.focus();
      return;
    }
    send({ topic: active.id, nick: nick.value.trim(), badge: badge.value, text: body, website: form.elements.website.value });
  });
  nick.value = reader.nick;
  badge.value = reader.badge;
  text.value = drafts.get(active.id) || '';
  form.hidden = false;
  saveDraft();
  draw();
  setStatus(reader.message);
}
