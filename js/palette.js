import { getData } from './api.js';
import { NEWS, ARTICLES, newsHref } from './content.js';
import { copyText, navigateTo, storageGet, storageSet, syncLayers, toast } from './utils.js';
import { localKey, localList } from './library.js';

const routes = [
  ['首页', 'home', '从首页查看工作室精选内容、每周发布和近期项目。'],
  ['我的空间', 'space', '回到读过的文章，管理本机收藏、关注与阅读记录。', '最近访问 收藏夹 个人数据 导入 导出'],
  ['故事', 'story', '认识何刘郭戴吴，查看作品和社交账号。', '关于我们 个人介绍'],
  ['田径', 'track', '读短跑与田赛报道，查看下一场比赛倒计时。', '田径新闻'],
  ['2027 赛历', 'track', '查看赛事日期，下载日历文件。', '日程 ics 田径赛历'],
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
  ['地区·合肥', 'region', '查看合肥地区资料：场馆、赛事、体育局与田径协会来源。', '合肥 安徽 场馆 体育局 田径协会 地区'],
  ['田径资料台', 'track-desk', '查询田径规则、赛事资料与资讯，附来源与核实日期。', '田径知识 风速 规则 起跑 接力 全名 赛事 资讯'],
  ['AI 动态', 'ai-desk', '查看 AI 新闻、模型发布与任务组合，附原始来源。', 'AI 动态 新闻 模型 发布'],
  ['隐私与数据说明', 'privacy', '了解本站收集哪些数据、如何使用与如何清除。', '隐私 数据 本机存储 清除'],
  ['内容准则与披露', 'standards', '查看内容准则、来源核实、纠错与 AI 使用披露。', '内容准则 披露 来源 核实 纠错'],
  ['制作手记', 'notes', '阅读本站制作过程的手记与复盘。', '制作手记 幕后 复盘'],
];

const tools = [
  ['Track Lab · 百米赛道实时模拟器', 'track-lab', '输入百米成绩，比较选手冲线时的身位差。', '百米模拟器 100米 跑步'],
  ['个人 PB 档案', 'pb', '保存短跑成绩、查看趋势，让两次成绩同场回放。', '百米 个人最好成绩 和自己比赛'],
  ['纪念号码布生成器', 'bib', '填写号码和昵称，制作自己的纪念号码布与手机壁纸。', '百米 参赛 跑步'],
  ['田径工具箱', 'tools', '换算速度、估算分段或设置训练倒计时。', '跑步计算器'],
  ['配速与速度换算', 'tools?tool=pace', '在跑步配速和速度之间换算。'],
  ['目标成绩分段', 'tools?tool=split', '输入目标成绩，估算每段的用时。', '分段计算器'],
  ['两人成绩差距', 'tools?tool=gap', '估算两位选手的成绩差距。', '百米 距离差'],
  ['接力成绩估算', 'tools?tool=relay', '用各棒成绩估算接力总用时。'],
  ['训练倒计时', 'tools?tool=timer', '设置训练用时，打开计时器。', '计时器'],
  ['赛事倒计时', 'tools?tool=calendar', '查看离比赛日还有多久。', '赛历'],
  ['AI 模型选择助手', 'ai-assistant', '根据任务、预算和能力需求选择模型。', '选模型 推荐大模型'],
  ['Agent 工作流库', 'workflows', '按场景挑选任务模板，复制到自己的 AI 工具。', 'Agent Hub 提示词 指令 模板'],
];

const normalize = text => text.normalize('NFKC').toLowerCase().trim();
const compact = text => normalize(text).replace(/[^\p{L}\p{N}]+/gu, '');
const plain = value => typeof value === 'string' ? value.trim() : '';
const textOf = (...values) => {
  for (const value of values) {
    const text = plain(value);
    if (text) return text;
  }
  return '';
};
const listOf = value => Array.isArray(value)
  ? value.map(item => typeof item === 'string' ? plain(item) : textOf(item?.name, item?.title, item?.label, item?.text)).filter(Boolean).join(' ')
  : plain(value);
const bodyOf = value => Array.isArray(value)
  ? value.map(part => typeof part === 'string' ? part : listOf(part)).join(' ')
  : plain(value);
const htmlText = value => bodyOf(value).replace(/<[^>]*>/g, ' ');
const withBody = (item, ...values) => {
  const body = htmlText(values);
  if (body) {
    item.body = body;
    item.detail += compact(body);
  }
  return item;
};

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
  ...tools.map(([title, path, summary, keywords]) => entry('实用工具', title, '#/' + path, summary, keywords)),
  ...NEWS.map((article, index) => articleEntry(article, newsHref(index))),
  ...Object.entries(ARTICLES).map(([key, article]) => articleEntry(article, '#/weekly/' + key)),
  entry('快捷操作', '复制当前页面链接', () => copyText(location.href), '将当前页地址复制到剪贴板。', '分享'),
  entry('快捷操作', '跳到最新一期每周发布', '#/weekly/w1', ARTICLES.w1.title),
  entry('快捷操作', '下载 2027 田径赛历', () => {
    const link = document.createElement('a');
    link.href = '/downloads/calendar.ics';
    link.download = 'HLGDW-2027.ics';
    link.click();
  }, '下载包含 6 场重点比赛的日历文件，在日历应用中导入。', 'ICS 赛程'),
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
  ['好物', async () => (await (await import('./catalogue.js')).getCatalogue()).map(item =>
    entry('灵感好物', item.name, item.href, item.desc, [item.short, item.id === 'training' ? '百米' : ''].join(' '),
      [item.cat, item.format, item.price].join(' · ')))],
  ['工作流', async () => (await import('./flows.js')).WORKFLOWS.map(flow =>
    entry('工作流', flow.title, '#/workflows?id=' + encodeURIComponent(flow.id), flow.desc, 'Agent 提示词', flow.cat))],
  ['赛事', async () => (await import('./pages/track.js')).CALENDAR_2027.map((meet, index) =>
    entry('赛事', meet.name, '#/track?event=' + index, meet.highlightNote, meet.englishName,
      [meet.startDate, meet.location].join(' · ')))],
  ['实验室', async () => (await getData('labs')).items.filter(item => plain(item?.name) && !['track-lab', 'agent-hub'].includes(item.id))
    .map(item => entry('未来实验室', item.name, '#/labs', item.desc, item.id, item.status))],
  ['地区', async () => (await import('./regions.js')).REGIONS.map(region => {
    const slug = textOf(region.slug, region.id);
    const name = textOf(region.name, region.title, slug);
    const venues = Array.isArray(region.venues) ? region.venues.map(venue => [textOf(venue?.name, venue?.title), textOf(venue?.kind), textOf(venue?.operator), textOf(venue?.athleticsEvidence), textOf(venue?.note)].filter(Boolean).join(' ')).filter(Boolean) : [];
    const official = Array.isArray(region.official) ? region.official.map(item => [textOf(item?.name, item?.title), textOf(item?.type), textOf(item?.note)].filter(Boolean).join(' ')).filter(Boolean) : [];
    const keywords = ['合肥', '安徽', '场馆', '体育局', '田径协会', textOf(region.province), name, ...venues, ...official, listOf(region.events), listOf(region.notes)].filter(Boolean).join(' ');
    return entry('地区', name + '地区', '#/region/' + encodeURIComponent(slug),
      textOf(region.intro, region.summary, region.desc), keywords,
      [textOf(region.province), textOf(region.code)].filter(Boolean).join(' · '));
  })],
  ['田径规则', async () => (await import('./track-desk.js')).TRACK_RULES.map(rule => {
    const slug = textOf(rule.slug, rule.id);
    const title = textOf(rule.title, rule.name, rule.question);
    const keywords = ['风速', '规则', '起跑', '接力', '全名', listOf(rule.tags), listOf(rule.keywords), listOf(rule.aliases), listOf(rule.terms), listOf(rule.keyPoints), listOf(rule.basis), textOf(rule.category), textOf(rule.summary), textOf(rule.desc)].filter(Boolean).join(' ');
    const item = entry('田径知识', title, '#/track-desk/' + encodeURIComponent(slug),
      textOf(rule.summary, rule.desc, rule.intro, rule.excerpt), keywords,
      [textOf(rule.category), textOf(rule.sourceName), textOf(rule.verifiedAt, rule.updatedAt)].filter(Boolean).join(' · '));
    return withBody(item, rule.body, rule.answer, rule.keyPoints, rule.points, rule.basis, rule.content, rule.notes);
  })],
  ['田径赛事', async () => (await import('./track-desk.js')).TRACK_EVENTS.map(event => {
    const slug = textOf(event.slug, event.id);
    const title = textOf(event.title, event.name);
    const keywords = [listOf(event.tags), listOf(event.keywords), textOf(event.category), textOf(event.summary), textOf(event.highlightNote), textOf(event.englishName), textOf(event.calendarName), textOf(event.level), textOf(event.cycle), textOf(event.location), textOf(event.zone), listOf(event.highlights), listOf(event.schedule), listOf(event.sources), listOf(event.disciplines)].filter(Boolean).join(' ');
    const item = entry('赛事', title, '#/track/event/' + encodeURIComponent(slug),
      textOf(event.summary, event.desc, event.highlightNote, event.note), keywords,
      [textOf(event.date, event.startDate, event.dates), textOf(event.level), textOf(event.location, event.city, event.venue)].filter(Boolean).join(' · '));
    return withBody(item, event.body, event.details, event.highlights, event.schedule, event.points, event.history);
  })],
  ['田径资讯', async () => (await import('./track-desk.js')).TRACK_NEWS.map(article => {
    const id = textOf(article.id, article.slug);
    const item = entry('文章检索', textOf(article.title, article.name), '#/track-desk/news/' + encodeURIComponent(id),
      textOf(article.summary, article.desc, article.intro, article.excerpt),
      [textOf(article.tag), listOf(article.tags), listOf(article.keywords), listOf(article.points), textOf(article.category), textOf(article.sourceName)].filter(Boolean).join(' '),
      [textOf(article.date, article.publishedAt), textOf(article.sourceName, article.source), textOf(article.tag, article.category)].filter(Boolean).join(' · '));
    return withBody(item, article.body, article.content, article.text, article.points);
  })],
  ['AI 动态', async () => (await import('./ai-desk.js')).AI_NEWS.map(article => {
    const id = textOf(article.id, article.slug);
    const item = entry('AI 动态', textOf(article.title, article.name), '#/ai-desk/' + encodeURIComponent(id),
      textOf(article.summary, article.desc, article.intro),
      [listOf(article.tags), textOf(article.category), textOf(article.sourceName), listOf(article.points), textOf(article.why), listOf(article.relatedModels)].filter(Boolean).join(' '),
      [textOf(article.date, article.publishedAt), textOf(article.sourceName, article.source), textOf(article.category)].filter(Boolean).join(' · '));
    return withBody(item, article.points, article.why, article.body, article.content);
  })],
  ['AI 模型雷达', async () => (await import('./ai-desk.js')).AI_MODELS.map(model => {
    const id = textOf(model.id, model.slug);
    const name = textOf(model.name, model.title, id);
    const maker = textOf(model.maker, model.provider, model.developer, model.org);
    const bestFor = listOf(model.bestFor);
    const keywords = [name, maker, bestFor, listOf(model.tags), listOf(model.modalities), textOf(model.context), textOf(model.summary), textOf(model.license)].filter(Boolean).join(' ');
    const item = entry('AI 模型', name, '#/ai-desk/model/' + encodeURIComponent(id),
      textOf(model.summary, bestFor), keywords,
      [maker, textOf(model.context), textOf(model.publishedAt), textOf(model.license)].filter(Boolean).join(' · '));
    return withBody(item, model.summary, bestFor, model.notes);
  })],
  ['制作手记', async () => (await import('./trust-data.js')).NOTES.map(note => {
    const slug = textOf(note.slug, note.id);
    const item = entry('制作手记', textOf(note.title, note.name), '#/notes/' + encodeURIComponent(slug),
      textOf(note.summary, note.desc, note.intro),
      [textOf(note.tag), listOf(note.tags), textOf(note.date)].filter(Boolean).join(' '),
      [textOf(note.date), textOf(note.tag)].filter(Boolean).join(' · '));
    return withBody(item, note.body, note.content);
  })],
]);
const loaded = new Map();
const pending = new Set();
const categories = {
  '快速跳转': '栏目', '实用工具': '工具', '快捷操作': '工具', '未来实验室': '工具',
  '文章检索': '文章', 'AI 模型': '模型', '灵感好物': '好物', '工作流': '工作流', '赛事': '赛事', '踩坑档案': '档案',
  '地区': '地区', '田径': '田径', '田径知识': '田径', '田径资讯': '文章', '文章': '文章',
  'AI 动态': 'AI 动态', '制作手记': '文章'
};
const historyKey = localKey('search');
let palette, input, list, preview, status, trigger, filters, historyBar;
let category = '全部', tokens = [], recent = new Set();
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

// 容许一个漏字、错字、多字或相邻字母交换，限定在标题，避免正文产生大量噪声。
function nearTitle(text, word) {
  if (word.length < 3 || word.length > 32 || /^\d+$/.test(word)) return false;
  for (let i = 0; i <= text.length - word.length + 1; i++) {
    let j = 0;
    while (j < word.length && text[i + j] === word[j]) j++;
    const tail = word.slice(j + 1);
    if (text.startsWith(tail, i + j + 1) || text.startsWith(tail, i + j) ||
        text.startsWith(word.slice(j), i + j + 1) ||
        (j + 1 < word.length && text[i + j] === word[j + 1] && text[i + j + 1] === word[j] &&
          text.startsWith(word.slice(j + 2), i + j + 2))) return true;
  }
  return false;
}

function search(query) {
  const entries = base.concat(...Array.from(sources.keys(), key => loaded.get(key) || []))
    .filter(item => category === '全部' || categories[item.group] === category);
  recent = new Set();
  tokens = [...new Set(query.split(/\s+/).map(compact).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!query) {
    if (category === '全部') {
      for (const { href } of localList('recent')) {
        const item = entries.find(row => row.target === href);
        if (item) recent.add(item);
        if (recent.size === 4) break;
      }
    }
    return [...recent, ...entries.filter(item => !recent.has(item))];
  }
  const full = compact(query);
  if (!full) return [];
  const buckets = [[], [], [], [], [], []];
  for (const item of entries) {
    if (item.name === full) buckets[0].push(item);
    else if (item.name.startsWith(full)) buckets[1].push(item);
    else if (tokens.every(word => item.name.includes(word))) buckets[2].push(item);
    else if (tokens.every(word => item.terms.includes(word))) buckets[3].push(item);
    else if (tokens.every(word => item.terms.includes(word) || item.detail.includes(word))) buckets[4].push(item);
    else if (tokens.every(word => item.name.includes(word) || nearTitle(item.name, word))) buckets[5].push(item);
  }
  return buckets.flat();
}

function readHistory() {
  try {
    const rows = JSON.parse(storageGet(historyKey, '[]'));
    if (Array.isArray(rows)) return rows.filter(item => plain(item) && item.length <= 256).slice(0, 30);
  } catch { /* 损坏或不可访问的历史不阻止搜索。 */ }
  return [];
}

function writeHistory(rows) {
  if (!storageSet(historyKey, JSON.stringify(rows))) return false;
  window.dispatchEvent(new Event('hlgdw:search'));
  return true;
}

function showHistory() {
  const rows = !input.value.trim() && category === '全部' ? readHistory() : [];
  historyBar.hidden = !rows.length;
  historyBar.replaceChildren();
  historyBar.scrollLeft = 0;
  if (!rows.length) return;
  const clear = element('button', '', '清空');
  clear.type = 'button';
  clear.dataset.clear = '';
  clear.setAttribute('aria-label', '清空搜索历史');
  historyBar.append(element('span', '', '最近搜索'), clear);
  for (const query of rows) {
    const button = element('button', '', query);
    button.type = 'button';
    button.dataset.query = query;
    historyBar.append(button);
  }
}

function setFilter(name) {
  category = name;
  for (const button of filters.children) button.setAttribute('aria-pressed', String(button.dataset.filter === name));
  if (name === '全部') filters.scrollLeft = 0;
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

// 用折叠后的字符定位中文与混排文本。原文始终通过纯文本节点插入。
function highlighted(tag, text) {
  const node = element(tag);
  if (!tokens.length) {
    node.textContent = text;
    return node;
  }
  const positions = [];
  let folded = '', offset = 0;
  for (const ch of text) {
    const part = compact(ch);
    for (let i = 0; i < part.length; i++) positions.push([offset, offset + ch.length]);
    folded += part;
    offset += ch.length;
  }
  let cursor = 0;
  for (let start = 0; start < folded.length;) {
    const hit = tokens.find(token => folded.startsWith(token, start));
    if (!hit) { start++; continue; }
    const left = positions[start][0];
    start += hit.length;
    const right = positions[start - 1][1];
    if (left < cursor) continue;
    node.append(text.slice(cursor, left), element('mark', '', text.slice(left, right)));
    cursor = right;
  }
  node.append(text.slice(cursor));
  return node;
}

function showPreview(item) {
  preview.replaceChildren();
  if (!item) return;
  const label = element('span', 'palette-meta', item.meta || item.group);
  const title = highlighted('h3', item.title);
  let summary = item.summary;
  const query = normalize(input.value);
  if (item.body && query && !normalize(item.title + item.summary).includes(query)) {
    const position = normalize(item.body).indexOf(query);
    if (position >= 0) {
      const start = Math.max(0, position - 24);
      summary = (start ? '…' : '') + item.body.slice(start, start + 120) + (start + 120 < item.body.length ? '…' : '');
    }
  }
  const description = highlighted('p', summary);
  description.id = 'palette-description';
  preview.append(label, title, description);
  preview.scrollTop = 0;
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
  if (!refresh) showHistory();
  selected = Math.max(0, matches.indexOf(previous));
  const fragment = document.createDocumentFragment();
  if (query === 'hlgdw') {
    const egg = element('div', 'egg', 'HLGDW · Horizon · Logic · Growth · Drive · World');
    egg.append(element('strong', '', '何 · 刘 · 郭 · 戴 · 吴 — 五个人，一起向前。'));
    fragment.append(egg);
  }
  let lastGroup;
  matches.forEach((item, index) => {
    const group = recent.has(item) ? '最近访问' : item.group;
    if (!query && group !== lastGroup) {
      const heading = element('h5', '', group);
      heading.setAttribute('aria-hidden', 'true');
      fragment.append(heading);
      lastGroup = group;
    }
    const row = element('div', 'p-item');
    row.id = 'palette-result-' + index;
    row.dataset.i = index;
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', 'false');
    row.append(highlighted('b', item.title));
    const context = query && category === '全部' ? [categories[item.group], item.meta].filter(Boolean).join(' · ') : item.meta;
    if (context) row.append(highlighted('span', context));
    fragment.append(row);
  });
  if (!matches.length) {
    fragment.append(element('p', 'palette-empty', pending.size ? '正在查找…' : category === '全部' ? '没有找到，试试其他关键词。' : '当前分类没有匹配项，试试「全部」。'));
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
  const query = input.value.trim();
  if (query) {
    writeHistory([query, ...readHistory().filter(row => normalize(row) !== normalize(query))].slice(0, 30));
  }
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
  trigger = document.activeElement?.closest('#gToolList') ? document.getElementById('gTools') : document.activeElement;
  palette.classList.add('open');
  syncLayers();
  fitViewport();
  window.visualViewport?.addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('scroll', fitViewport);
  input.value = '';
  setFilter('全部');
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
  input.placeholder = '搜索文章、模型、工具或好物';
  input.maxLength = 256;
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
  const controls = element('div', 'palette-controls');
  filters = element('div', 'palette-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', '按类型筛选');
  for (const name of ['全部', '工具', '文章', '好物', '工作流', '模型', '赛事', '档案', '栏目', '地区', '田径', 'AI 动态']) {
    const button = element('button', '', name);
    button.type = 'button';
    button.dataset.filter = name;
    filters.append(button);
  }
  historyBar = element('div', 'palette-history');
  controls.append(filters, historyBar);
  bar.after(controls);
  filters.addEventListener('click', event => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    setFilter(button.dataset.filter);
    moved = false;
    renderResults();
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    input.focus({ preventScroll: true });
  });
  historyBar.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if ('clear' in button.dataset) {
      if (!writeHistory([])) toast('当前浏览器无法清空搜索历史。');
    } else {
      input.value = button.dataset.query;
      moved = false;
      renderResults();
    }
    input.focus({ preventScroll: true });
  });
  window.addEventListener('hlgdw:search', () => {
    if (palette.classList.contains('open')) showHistory();
  });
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
