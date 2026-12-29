import { getData } from './api.js';
import { NEWS, ARTICLES, newsHref } from './content.js';
import { copyText, navigateTo, syncLayers } from './utils.js';

const routes = [
  ['首页', 'home', '从首页查看工作室精选内容、每周发布和近期项目。'],
  ['故事', 'story', '认识何刘郭戴吴，查看作品和社交账号。', '关于我们 个人介绍'],
  ['田径', 'track', '读短跑与田赛报道，查看下一场比赛倒计时。', '田径新闻'],
  ['2027 赛历', 'track', '查看赛事日期，下载日历文件。', '日程 ics 田径赛历'],
  ['Track Lab · 百米赛道实时模拟器', 'track-lab', '输入百米成绩，比较选手冲线时的身位差。', '百米模拟器 100米 跑步'],
  ['AI', 'ai', '查看大模型排名、评分和模型信息。', 'ai-ranking'],
  ['AI 大模型 Top 20 榜单', 'ai', '按 Artificial Analysis 智能指数查看模型表现。', '排行榜 AA 综合能力榜'],
  ['Arena 榜单', 'ai/arena', '按 Arena 的评分查看模型排名。', 'LMArena 人类盲测榜'],
  ['真实踩坑档案', 'field-notes', '查看工具实测、使用限制和适用人群。', 'Field Notes'],
  ['每周发布', 'weekly', '本期田径周报、AI 使用技巧和 AI 圈动态。', '周刊'],
  ['下期投票', 'poll', '选择下一期最想读的话题。', '选题'],
  ['公开讨论墙', 'discuss', '参与本周话题，查看大家的讨论。', '社区 留言'],
  ['未来实验室 Labs', 'labs', '查看实验项目的进展，为感兴趣的项目催更。'],
  ['灵感好物 Store', 'store', '浏览数字产品和概念周边。', '商店 商品'],
  ['加入我们', 'join', '联系工作室，说明你想参与的共创项目。', '加入共创'],
  ['联系反馈', 'contact', '提交建议、问题或合作意向。', '联系我'],
  ['赞助与合作 Sponsor', 'sponsor', '了解支持工作室和品牌合作的方式。', '赞赏'],
  ['更新日志', 'changelog', '查看网站的版本记录和近期变化。', 'Changelog'],
];

const normalize = text => text.normalize('NFKC').toLowerCase().trim();
const compact = text => normalize(text).replace(/[^\p{L}\p{N}]+/gu, '');
const plain = value => typeof value === 'string' ? value.trim() : '';

function entry(group, title, target, summary, keywords = '', meta = '') {
  return {
    group, title, target, summary: plain(summary), meta: plain(meta),
    name: compact(title),
    terms: compact([title, group, keywords, meta, typeof target === 'string' ? target : ''].join(' ')),
    detail: compact(plain(summary)),
  };
}

function articleEntry(article, target) {
  const item = entry('文章检索', article.title, target, article.intro, '', article.tag);
  item.body = article.body.join(' ').replace(/<[^>]*>/g, '');
  item.detail += compact(item.body);
  return item;
}

const base = [
  ...routes.map(([title, path, summary, keywords]) => entry('快速跳转', title, '#/' + path, summary, keywords)),
  ...NEWS.map((article, index) => articleEntry(article, newsHref(index))),
  ...Object.entries(ARTICLES).map(([key, article]) => articleEntry(article, '#/weekly/' + key)),
  entry('快捷操作', '复制当前页面链接', () => copyText(location.href), '将当前页地址复制到剪贴板。', '分享'),
  entry('快捷操作', '跳到最新一期每周发布', '#/weekly/w1', ARTICLES.w1.title),
  entry('快捷操作', 'RSS 订阅', () => window.open('/rss.html', '_blank', 'noopener'), '在新标签页查看订阅源和文章列表。', 'rss.xml'),
  entry('快捷操作', '前往 GitHub 仓库', () => window.open('https://github.com/HLGDW/wu-server', '_blank', 'noopener'), '在新标签页打开 HLGDW/wu-server。'),
];

async function modelEntries() {
  const [{ boards }, { modelId }] = await Promise.all([getData('llm-top20'), import('./pages/ai.js')]);
  const models = new Map();
  for (const [key, label, page] of [['aa', 'AA', 'ai'], ['arena', 'Arena', 'ai/arena']]) {
    for (const model of boards[key].models) {
      if (!plain(model?.name)) continue;
      const id = modelId(model);
      if (!id) continue;
      const rank = label + ' 第 ' + model.rank + ' 名';
      if (models.has(id)) {
        models.get(id).ranks.push(rank);
      } else {
        models.set(id, { model, ranks: [rank], target: '#/' + page + '?model=' + encodeURIComponent(id) });
      }
    }
  }
  return [...models.values()].map(({ model, ranks, target }) => {
    const meta = [model.provider, model.region, model.license].filter(Boolean).join(' · ');
    const tags = Array.isArray(model.tags) ? model.tags.join('、') : '';
    const summary = [ranks.join('，'), tags].filter(Boolean).join('。');
    return entry('AI 模型', model.name, target, summary, model.note, meta);
  });
}

// 独立加载扩展索引，个别文件读取失败时仍可检索本地栏目与文章。
const sources = new Map([
  ['榜单', modelEntries],
  ['档案', async () => (await getData('field-notes')).notes.filter(note => plain(note?.name))
    .map(note => entry('踩坑档案', note.name, '#/field-notes?tool=' + encodeURIComponent(note.name),
      [note.verdictText, note.free].filter(Boolean).join(' '), note.forWho, note.category))],
  ['好物', async () => (await getData('store')).items.filter(item => plain(item?.name) && typeof item.id === 'string' && /^[a-z0-9-]+$/.test(item.id))
    .map(item => entry('灵感好物', item.name, '#/store/' + item.id, item.desc, item.price, item.cat))],
  ['实验室', async () => (await getData('labs')).items.filter(item => plain(item?.name) && item.id !== 'track-lab')
    .map(item => entry('未来实验室', item.name, '#/labs', item.desc, item.id, item.status))],
]);
const loaded = new Map();
const pending = new Set();
let palette, input, list, preview, status, trigger;
let matches = [], selected = 0, moved = false;

function loadSources() {
  for (const [key, load] of sources) {
    if (loaded.has(key) || pending.has(key)) continue;
    pending.add(key);
    load().then(items => loaded.set(key, items)).catch(() => {
      // 下次打开面板时重试未成功的来源。
    }).finally(() => {
      pending.delete(key);
      if (palette.classList.contains('open')) renderResults(true);
    });
  }
}

function search(query) {
  const entries = base.concat(...Array.from(sources.keys(), key => loaded.get(key) || []));
  if (!query) return entries;
  const full = compact(query);
  if (!full) return [];
  const words = query.split(/\s+/).map(compact).filter(Boolean);
  const buckets = [[], [], [], [], []];
  for (const item of entries) {
    if (item.name === full) buckets[0].push(item);
    else if (item.name.startsWith(full)) buckets[1].push(item);
    else if (words.every(word => item.name.includes(word))) buckets[2].push(item);
    else if (words.every(word => item.terms.includes(word))) buckets[3].push(item);
    else if (words.every(word => item.terms.includes(word) || item.detail.includes(word))) buckets[4].push(item);
  }
  return buckets.flat();
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function showPreview(item) {
  preview.replaceChildren();
  if (!item) return;
  const label = element('span', 'palette-meta', item.meta || item.group);
  const title = element('h3', '', item.title);
  let summary = item.summary;
  const query = normalize(input.value);
  if (item.body && query && !normalize(item.title + item.summary).includes(query)) {
    const position = normalize(item.body).indexOf(query);
    if (position >= 0) {
      const start = Math.max(0, position - 24);
      summary = (start ? '…' : '') + item.body.slice(start, start + 120) + (start + 120 < item.body.length ? '…' : '');
    }
  }
  const description = element('p', '', summary);
  description.id = 'palette-description';
  preview.append(label, title, description);
}

function select(index, scroll = true) {
  if (!matches[index]) return;
  const old = list.querySelector('.sel');
  old?.classList.remove('sel');
  old?.setAttribute('aria-selected', 'false');
  old?.removeAttribute('aria-describedby');
  selected = index;
  const option = list.querySelector('[data-i="' + index + '"]');
  option.classList.add('sel');
  option.setAttribute('aria-selected', 'true');
  showPreview(matches[index]);
  option.setAttribute('aria-describedby', 'palette-description');
  input.setAttribute('aria-activedescendant', option.id);
  if (scroll) option.scrollIntoView({ block: 'nearest' });
}

function renderResults(refresh = false) {
  const previous = refresh && moved ? matches[selected] : null;
  const query = normalize(input.value);
  matches = search(query);
  selected = Math.max(0, matches.indexOf(previous));
  const fragment = document.createDocumentFragment();
  if (query === 'hlgdw') {
    const egg = element('div', 'egg', 'HLGDW · Horizon · Logic · Growth · Drive · World');
    egg.append(element('strong', '', '何 · 刘 · 郭 · 戴 · 吴 — 五个人，一起向前。'));
    fragment.append(egg);
  }
  let lastGroup;
  matches.forEach((item, index) => {
    if (item.group !== lastGroup) {
      const heading = element('h5', '', item.group);
      heading.setAttribute('aria-hidden', 'true');
      fragment.append(heading);
      lastGroup = item.group;
    }
    const row = element('div', 'p-item');
    row.id = 'palette-result-' + index;
    row.dataset.i = index;
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', 'false');
    row.append(element('b', '', item.title));
    if (item.meta) row.append(element('span', '', item.meta));
    fragment.append(row);
  });
  if (!matches.length) {
    fragment.append(element('p', 'palette-empty', pending.size ? '正在查找…' : '没有找到，试试其他关键词。'));
  }
  list.replaceChildren(fragment);
  if (!refresh) list.scrollTop = 0;
  input.removeAttribute('aria-activedescendant');
  if (matches.length) select(selected, Boolean(previous));
  else showPreview(null);
  const unavailable = [...sources.keys()].filter(key => !loaded.has(key) && !pending.has(key));
  const hint = pending.size ? ' · 读取中' : unavailable.length ? ' · ' + unavailable.join('、') + '暂不可用' : '';
  status.textContent = matches.length + ' 项结果' + hint;
}

function run(index) {
  const item = matches[index];
  if (!item) return;
  closePalette();
  if (typeof item.target === 'function') item.target();
  else navigateTo(item.target);
}

function fitViewport() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  palette.style.setProperty('--palette-height', viewport.height + 'px');
  palette.style.setProperty('--palette-top', viewport.offsetTop + 'px');
}

export function openPalette() {
  if (!palette) initPalette();
  if (palette.classList.contains('open')) return;
  if (document.querySelector('#drawer.open')) document.getElementById('burger')?.click();
  if (document.querySelector('#posterModal.open')) document.getElementById('posterClose')?.click();
  trigger = document.activeElement;
  palette.classList.add('open');
  syncLayers();
  fitViewport();
  window.visualViewport?.addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('scroll', fitViewport);
  input.value = '';
  moved = false;
  input.setAttribute('aria-expanded', 'true');
  loadSources();
  renderResults();
  input.focus({ preventScroll: true });
}

export function closePalette() {
  if (!palette?.classList.contains('open')) return;
  palette.classList.remove('open');
  window.visualViewport?.removeEventListener('resize', fitViewport);
  window.visualViewport?.removeEventListener('scroll', fitViewport);
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
  syncLayers();
  if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  trigger = null;
}

export function initPalette() {
  if (palette) return;
  palette = document.getElementById('palette');
  input = document.getElementById('paletteInput');
  list = document.getElementById('paletteList');
  input.placeholder = '搜索文章、模型、好物或栏目';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-label', '站内搜索');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('enterkeyhint', 'go');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', '搜索结果');
  const bar = element('div', 'palette-bar');
  const close = element('button', 'palette-close', '关闭');
  close.type = 'button';
  close.setAttribute('aria-label', '关闭搜索');
  input.before(bar);
  bar.append(input, close);
  preview = element('section', 'palette-preview');
  preview.setAttribute('aria-label', '预览');
  const footer = element('div', 'palette-footer');
  status = element('span');
  status.setAttribute('role', 'status');
  footer.append(status, element('span', 'palette-help', '↑ ↓ 选择　Enter 打开　Esc 关闭'));
  list.after(preview, footer);

  close.addEventListener('click', closePalette);
  palette.addEventListener('click', event => {
    if (event.target === palette) closePalette();
  });
  list.addEventListener('click', event => {
    const row = event.target.closest('[data-i]');
    if (row) run(Number(row.dataset.i));
  });
  list.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const row = event.target.closest('[data-i]');
    if (!row || row.classList.contains('sel')) return;
    moved = true;
    select(Number(row.dataset.i), false);
  });
  input.addEventListener('input', () => {
    moved = false;
    renderResults();
  });
  input.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      run(selected);
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      moved = true;
      const next = selected + (event.key === 'ArrowDown' ? 1 : -1);
      select(Math.max(0, Math.min(matches.length - 1, next)));
    }
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (event.repeat) return;
    if (palette.classList.contains('open')) closePalette();
    else openPalette();
  });
}
