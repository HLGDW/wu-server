import { getData } from './api.js';
import { NEWS, ARTICLES, newsHref } from './content.js';
import { copyText, navigateTo, publicLink, storageGet, storageSet, syncLayers, toast } from './utils.js';
import { localKey, localList } from './library.js';
import {
  normalizeSearch as normalize, compactSearch as compact, searchTokens, indexSearch, rankSearch, searchHistory
} from './search.js';

// V1 的公开路由。用户草稿、照片、实验结果和私人记录不进入搜索索引。
const v1 = [
  ['今日版','today','浏览今日新闻、比赛与日刊版画。','today 每日头版'],
  ['隔夜资讯','today/overnight','按所在时区查看夜间消息。','overnight 昨夜'],
  ['日刊档案','today/archive','按日期查找往期日刊。','历史 归档'],
  ['日刊版画','today/plate','查看当天数据的品牌排版。','下载 海报'],
  ['月度与年度回顾','today/recap','按日刊整理本月、本年的重要内容。','recap'],
  ['来源与更正','ledger','查阅消息来源与更新记录。','ledger 溯源'],
  ['圈内热议','ai/pulse','AI 社区正在讨论什么。','pulse 热点 热搜'],
  ['AI 快讯','ai/latest','按日期读人工智能行业动态。','AI 新闻'],
  ['模型中心','ai/models','模型情报、双榜与实测方法。','AI'],
  ['AI 发布日历','ai/calendar','查看有出处的发布信息。','日程'],
  ['AI 时光机','ai/timeline','回顾大模型和产品的发布历史。','时间线'],
  ['AI 深度观察','ai/insights','阅读行业报道与观点。','深读'],
  ['探索','explore','进入实验室、城市和创作台。','explore'],
  ['我的关注','my/following','本机关注和未读。','关注 订阅'],
  ['海报馆','studio/posters','浏览、下载 HLGDW 品牌与专题海报。','图库 壁纸'],
  ['数字博物馆','studio/versions','回顾历代版本与品牌作品。','历史'],
  ['田径纪录','track/records','按项目核对成绩与原始来源。','田径 数据'],
  ['V2 导览','v2','HLGDW CURRENT','今日 旗舰'],
  ['V1 导览', 'v1', '从一场百米开始，走过 HLGDW 的五个世界。', 'BEYOND THE FINISH 终点之外 新版 导览'],
  ['竞技场', 'arena', '回放一场百米，或把接力棒交给朋友。', 'ARENA 田径 跑步'],
  ['百米回放', 'arena/race', '输入成绩，拖动时间轴查看每一段的距离。', '竞速 对决 冲线 模拟 第九道'],
  ['接力棒', 'arena/baton', '生成接力链接，把下一棒交给朋友。', '接力 BATON'],
  ['工程实验室', 'lab', '用浏览器测算计时误差、观察波形和总线时序。', 'LAB 工程 仪器 信号'],
  ['快捷计算', 'lab/tools', '电路、采样、计数器、串口与 ADC 计算。', '工程计算器 电子工具箱'],
  ['AI 情报站', 'lab/intelligence', '从模型图鉴进入对比、成本和显存估算。', 'INTELLIGENCE AI 模型'],
  ['模型图鉴', 'lab/intelligence/models', '按模型查阅信息和能力说明。', 'AI 模型库 大模型'],
  ['模型对比', 'lab/intelligence/compare', '并排查看候选模型，比较公开数据。', 'AI 比较 compare'],
  ['成本估算', 'lab/intelligence/cost', '按输入和输出用量估算模型调用成本。', 'AI 价格 费用 Token'],
  ['显存估算', 'lab/intelligence/hardware', '按模型规模和量化精度估算显存需求。', 'GPU 显卡 本地部署'],
  ['工程实测', 'lab/intelligence/benchmark', '从实际工程任务了解模型表现。', 'AI 测评 benchmark'],
  ['模型动态', 'lab/intelligence/news', '查阅模型发布与行业动向。', 'AI 新闻'],
  ['AI 工作流', 'lab/intelligence/workflows', '按任务选择合适的工具组合。', 'Agent 工作流'],
  ['世界地图', 'world', '在地球上查看城市与当地时间。', 'WORLD 地球 时区 日光'],
  ['全球城市索引', 'world/cities', '通过城市名、英文名或时区查找目的地。', '世界 城市指南 时区'],
  ['模板库', 'studio/templates', '选择运动、品牌、城市、工程或期刊模板。', 'STUDIO 海报设计 创作 模板'],
  ['创作工程', 'studio/works', '继续编辑本机保存的设计。', '草稿 作品'],
  ['好物馆', 'studio/collection', '浏览工作室精选好物与设计。', 'COLLECTION 藏品 周边'],
  ['期刊', 'journal', '沿着赛道，读比赛、信号与工程。', 'JOURNAL 杂志'],
  ['创刊号', 'journal/issues/001', '打开 001 期，阅读三篇互动文章。', 'JOURNAL 期刊'],
  ['我的空间', 'my', '打开本机的运动档案、作品、实验和数据备份。', 'MY 个人中心'],
  ['运动档案', 'my?tab=motion', '回顾保存在本机的运动数据。', 'MY 个人记录'],
  ['城市足迹', 'my?tab=passport', '在本机查看城市护照和足迹。', 'MY 护照'],
  ['收藏与下载', 'my?tab=saved', '查看收藏的内容和下载记录。', 'MY 收藏夹'],
  ['历史与实验', 'my?tab=history', '查看历史、期刊划线与本机实验记录。', 'MY 我的实验 实验存档 划线本'],
  ['时间胶囊', 'my?tab=tape', '打开本机的时间胶囊。', 'MY TAPE'],
  ['数据备份', 'my?tab=data', '在本机管理备份、导入与导出。', 'MY 恢复'],
];

const routes = [
  ['首页', 'home', '浏览五个世界，打开本期期刊。'],
  ['经典版空间', 'space', '回到读过的文章，管理本机收藏、关注与阅读记录。', '最近访问 收藏夹 个人数据 导入 导出'],
  ['故事', 'story', '在 V1 导览中点选五个姓氏，读懂 HLGDW。', '关于我们 个人介绍'],
  ['田径', 'track', '读短跑与田赛报道，查看下一场比赛倒计时。', '田径新闻'],
  ['2027 赛历', 'track/calendar', '查看赛事日期，下载日历文件。', '日程 ics 田径赛历'],
  ['AI 资讯', 'ai', '浏览行业快讯、圈内热议与模型发布。', 'ai-ranking'],
  ['AI 大模型 Top 20 榜单', 'ai/aa', '按 Artificial Analysis 智能指数查看模型表现。', '排行榜 AA 综合能力榜'],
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
  ['城市', 'region', '从合肥到柏林，沿着跑道探索十二座城市。', '城市 安徽 场馆 体育局 田径协会 地区'],
  ['跑道模式', 'track-mode', '在操场快速记组、休息计时，查看赛历。', '赛场 训练 常亮 track mode'],
  ['田径资料台', 'track-desk', '查询田径规则、赛事资料与资讯，附来源与核实日期。', '田径知识 风速 规则 起跑 接力 全名 赛事 资讯'],
  ['AI 动态', 'ai-desk', '查看 AI 新闻、模型发布与任务组合，附原始来源。', 'AI 动态 新闻 模型 发布'],
  ['来源与许可', 'credits', '查阅站内图片、字体和资料的出处与使用许可。', '版权 授权 许可 素材来源 署名 更正 来源许可与更正 credits'],
  ['隐私与数据说明', 'privacy', '了解本站收集哪些数据、如何使用与如何清除。', '隐私 数据 本机存储 清除'],
  ['内容准则与披露', 'standards', '查看内容准则、来源核实、纠错与 AI 使用披露。', '内容准则 披露 来源 核实 纠错'],
  ['制作手记', 'notes', '阅读本站制作过程的手记与复盘。', '制作手记 幕后 复盘'],
];

const tools = [
  ['第九道', 'race-lab', '输入百米成绩，看看冠军冲线时你在哪。', '百米模拟 反应时 第9道 Race Lab Ghost Run'],
  ['创作台', 'studio', '用个人成绩、城市和照片制作海报。', 'Studio 海报 壁纸 号码布 城市限定'],
  ['工程 AI 实测', 'ai/real-test', '试做工程题，查看推导与实测依据。', 'REAL TEST FPGA DSP Verilog'],
  ['解法盲选', 'ai/real-test/blind', '两份解法，选出更可靠的一份。', 'AI 盲测'],
  ['城市护照', 'space?tab=passport', '在本机记录足迹。', '城市 足迹'],
  ['原创专题', 'features', '从终点摄影到数字工程。', 'Originals'],
  ['运动员档案', 'track?tab=athletes', '查阅比赛成绩与原始出处。', 'Athletes'],
  ['训练日', 'training', '记录每次训练，查看周跑量和赛季成绩。', '训练日志 训练日记 训练打卡 训练记录 周跑量 training'],
  ['节奏卡', 'pace', '选一张照片，配上成绩、训练记录和个人短句，导出横版或竖版卡片。', '配速卡 节奏卡片 训练卡 运动海报 pace'],
  ['起跑反应测试', 'reaction', '看到 GO 立刻点按，查看最近十次的最佳反应和中位数。', '起跑反应 反应测试 反应时间 反应速度 reaction'],
  ['百米实验室', 'track-lab', '输入百米成绩，比较选手冲线时的身位差。', '百米模拟器 百米赛道实时模拟器 100米 TrackLab 跑步'],
  ['个人 PB 档案', 'pb', '保存短跑成绩、查看趋势，让两次成绩同场回放。', '百米 个人最好成绩 和自己比赛'],
  ['纪念号码布生成器', 'bib', '填写号码和昵称，制作自己的纪念号码布与手机壁纸。', '百米 参赛 跑步'],
  ['田径工具箱', 'tools', '换算速度、估算分段或设置训练倒计时。', '跑步计算器'],
  ['配速与速度换算', 'tools?tool=pace', '在跑步配速和速度之间换算。'],
  ['目标成绩分段', 'tools?tool=split', '输入目标成绩，估算每段的用时。', '分段计算器'],
  ['两人成绩差距', 'tools?tool=gap', '估算两位选手的成绩差距。', '百米 距离差'],
  ['接力成绩估算', 'tools?tool=relay', '用各棒成绩估算接力总用时。'],
  ['训练倒计时', 'tools?tool=timer', '设置训练用时，打开计时器。', '计时器'],
  ['赛事倒计时', 'tools?tool=calendar', '查看离比赛日还有多久。', '赛历'],
  ['AI 决策台', 'ai-assistant', '按任务、预算和能力偏好比较候选模型。', '决策台 模型决策台 AI模型决策台 决策卡 选模型 模型选择助手 AI模型选择助手 推荐大模型'],
  ['Agent 工作流库', 'workflows', '按场景挑选任务模板，复制到自己的 AI 工具。', 'Agent Hub 提示词 指令 模板'],
];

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
    item.detail += '\n' + compact(body);
  }
  return item;
};

function entry(group, title, target, summary, keywords = '', meta = '', aliases = []) {
  const terms = [group, keywords, meta, typeof target === 'string' ? target : ''];
  return {
    group, title, target, summary: plain(summary), meta: plain(meta),
    ...indexSearch({ title, aliases, terms, summary: plain(summary) }),
  };
}

function destination(group, [title, path, summary, keywords = '']) {
  return entry(group, title, '#/' + path, summary, '', '', [path, ...keywords.split(' ')]);
}

function articleEntry(article, target) {
  const item = entry('文章检索', article.title, target, article.intro, '', article.tag);
  item.body = article.body.join(' ').replace(/<[^>]*>/g, '');
  item.detail += '\n' + compact(item.body);
  return item;
}

const base = [
  ...v1.map(row => destination('快速跳转', row)),
  ...routes.map(row => destination('快速跳转', row)),
  ...tools.map(row => destination('实用工具', row)),
  ...NEWS.map((article, index) => articleEntry(article, newsHref(index))),
  ...Object.entries(ARTICLES).map(([key, article]) => articleEntry(article, '#/weekly/' + key)),
  entry('快捷操作', '复制当前页面链接', () => {
    const [path, query] = location.hash.split('?');
    const draft = path.startsWith('#/studio') && new URLSearchParams(query).has('draft');
    return copyText(publicLink(draft ? path : location.hash || '#/home'));
  }, '将当前页地址复制到剪贴板。', '分享'),
  entry('快捷操作', '阅读田径周报第一期', '#/weekly/w1', ARTICLES.w1.title),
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
  const [{ boards }, { modelId }] = await Promise.all([getData('llm-top20'), import('./ranks.js')]);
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

// 目录只加载公开检索字段，周榜和可全文查找的原文仍从各自的数据源读取。
const publicIndex = () => import('./data/search-index.js');
const sources = new Map([
  ['今日版', async () => {
    const { getFeed, itemLink } = await import('./v2/feed.js');
    const { items, date } = await getFeed();
    return items.filter(row => row.desk === 'ai').map(row => entry('AI 资讯', row.title_zh || row.title,
      itemLink(row, date), row.summary, [row.title, ...row.tags].join(' '), row.source.name));
  }],
  ['工程仪器', async () => (await import('./lab/index.js')).labIndex.map(row =>
    entry('工程仪器', row.title, row.href, row.summary, '工程 LAB 实验', row.href.includes('/tools/') ? '快捷计算' : '仪器台', row.aliases))],
  ['世界地图', async () => (await import('./world/nodes.js')).nodes.map(node =>
    entry('世界城市', node.name, '#/world/cities/' + node.slug, [node.en, node.zone].join(' · '),
      '世界 城市 WORLD 地图 ' + node.slug, node.area + (node.guide ? ' · 城市指南' : ' · 时区'), [node.en, node.slug]))],
  ['创作台模板', async () => {
    const { templates, series, formats } = await import('./press/catalog.js');
    return templates.map(t => entry('新版模板', t.name, '#/studio/templates/' + t.id, t.description,
      ['STUDIO 海报 模板', t.id, t.city, ...t.sizes.flatMap(size => [size, formats[size][2]])].join(' '),
      series[t.series][0] + ' · 模板库', [t.id]));
  }],
  ['互动期刊', async () => (await import('./data/issue.js')).issue.map(row =>
    withBody(entry('期刊', row.title, row.href, row.lead, 'JOURNAL 期刊 ' + row.tag, '创刊号 · ' + row.tag, [row.mark]), ...row.chapters))],
  ['城市', async () => (await publicIndex()).cities.filter(row => row.slug !== 'hefei').map(row =>
    entry('地区', row.name + ' · 城市档案', '#/region/' + row.slug, row.tagline, row.en + ' 城市 ' + row.slug, row.zone))],
  ['运动员', async () => (await publicIndex()).athletes.map(row =>
    entry('田径', row.name, '#/athletes/' + row.slug, row.summary, row.englishName, '运动员档案'))],
  ['原创专题', async () => (await publicIndex()).FEATURES.map(row =>
    entry('文章', row.title, '#/features/' + row.slug, row.summary, row.tag, '原创专题'))],
  ['创作模板', async () => (await publicIndex()).templates.map(row =>
    entry('实用工具', row.name, '#/studio/' + row.id, row.description, row.id, '创作台'))],
  ['工程题库', async () => (await publicIndex()).tasks.map(row =>
    entry('实用工具', row.title, '#/ai/real-test/' + row.id, row.prompt, row.domain, '工程 AI 实测'))],
  ['榜单', modelEntries],
  ['档案', async () => (await getData('field-notes')).notes.filter(note => plain(note?.name))
    .map(note => entry('踩坑档案', note.name, '#/field-notes?tool=' + encodeURIComponent(note.name),
      [note.verdictText, note.free].filter(Boolean).join(' '), note.forWho, note.category))],
  ['好物', async () => (await publicIndex()).catalogue.map(item => ({
    ...entry('灵感好物', item.name, item.href, item.desc, [item.short, item.spec, item.file, item.series, item.scenario].filter(Boolean).join(' '),
      [item.cat, item.format, item.price].join(' · '), item.aliases),
    image: item.image,
  }))],
  ['工作流', async () => (await publicIndex()).WORKFLOWS.map(flow =>
    entry('工作流', flow.title, '#/workflows?id=' + encodeURIComponent(flow.id), flow.desc, 'Agent 提示词', flow.cat, flow.aliases))],
  ['赛事', async () => {
    const { season, eventLink } = await import('./v2/motion/season.js');
    return season.map(meet => entry('赛事', meet.name, eventLink(meet), meet.highlightNote,
      meet.englishName, [meet.startDate, meet.location].join(' · ')));
  }],
  ['海报馆', async () => {
    const { readCatalog, statusOf, labels } = await import('./v2/rail.js');
    const { items } = await readCatalog();
    return items.filter(p => ['live','archived'].includes(statusOf(p))).map(p =>
      entry('海报', p.zh, '#/studio/posters?p=' + p.slug, p.title, p.glyph + ' ' + p.slug, labels[p.type]));
  }],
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
    const keywords = ['规则', listOf(rule.tags), listOf(rule.keywords), listOf(rule.aliases), listOf(rule.terms), listOf(rule.keyPoints), listOf(rule.basis), textOf(rule.category), textOf(rule.summary), textOf(rule.desc)].filter(Boolean).join(' ');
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
const pending = new Map();
const categories = {
  '工程仪器': '工具', '世界城市': '世界', '新版模板': '模板', '期刊': '文章',
  '快速跳转': '栏目', '实用工具': '工具', '快捷操作': '工具', '未来实验室': '工具',
  '文章检索': '文章', 'AI 模型': '模型', '灵感好物': '好物', '工作流': '工作流', '赛事': '赛事', '踩坑档案': '档案',
  '地区': '地区', '田径': '田径', '田径知识': '田径', '田径资讯': '文章', '文章': '文章',
  'AI 动态': 'AI 动态', '制作手记': '文章'
};
const historyKey = localKey('search');
const quick = ['arena', 'lab', 'world', 'studio/templates', 'journal', 'my']
  .map(path => base.find(item => item.target === '#/' + path));
const actions = base.filter(item => item.group === '快捷操作');
// 命令使用明确的路由表，输入内容永远不会被解析为 URL 或执行代码。
const commandPaths = {
  home:'home', arena:'arena', race:'arena/race', baton:'arena/baton', track:'track',
  training:'training', pb:'pb', lab:'lab', chrono:'lab/chrono', scope:'lab/scope',
  logic:'lab/logic', circuit:'lab/circuit', clock:'lab/clock', embed:'lab/embed',
  tools:'lab/tools', intelligence:'lab/intelligence', compare:'lab/intelligence/compare',
  cost:'lab/intelligence/cost', hardware:'lab/intelligence/hardware', benchmark:'lab/intelligence/benchmark',
  world:'world', studio:'studio', templates:'studio/templates', collection:'studio/collection',
  journal:'journal', my:'my', tape:'my?tab=tape', v1:'v1'
};
const commands = Object.entries(commandPaths).map(([name,path]) => {
  const target = '#/' + path;
  const route = base.find(item => item.target === target);
  return entry('快捷操作', '>' + name, target, route?.summary || '直接打开对应的实验仪器。', '', route?.title || '工程实验室');
});
commands.push(
  entry('快捷操作', '>复制本页链接', actions[0].target, '复制当前页面的分享地址。'),
  entry('快捷操作', '>回到顶部', () => window.scrollTo({ top:0, behavior:'instant' }), '返回当前页面顶部。'),
  entry('快捷操作', '>清除搜索历史', () => {
    if (window.confirm('清除当前浏览器中的全部搜索历史？')) toast(writeHistory([]) ? '搜索历史已清除' : '当前浏览器无法清空搜索历史。');
  }, '确认后清除本机记录。')
);
function commandSearch(query) {
  const term = normalize(query).slice(1).trim();
  return commands.filter(item => item.title.slice(1).startsWith(term))
    .sort((a,b) => Number(b.title.slice(1) === term) - Number(a.title.slice(1) === term));
}
let palette, input, list, preview, status, trigger, filters, historyBar, reset, retry;
let category = '全部', tokens = [], recent = new Set(), refreshFrame;
let matches = [], selected = 0, moved = false;

function loadSources() {
  for (const [key, load] of sources) {
    if (loaded.has(key) || pending.has(key)) continue;
    pending.set(key, load().then(items => loaded.set(key, items)).catch(() => {
      // 下次打开面板时重试未成功的来源。
    }).finally(() => {
      pending.delete(key);
      if (refreshFrame || !palette?.classList.contains('open')) return;
      refreshFrame = requestAnimationFrame(() => {
        refreshFrame = null;
        if (palette.classList.contains('open')) renderResults(true);
      });
    }));
  }
  return Promise.all(pending.values());
}

// The result page shares the public index without sharing the palette's focus or filter state.
export async function publicResults(query) {
  await loadSources();
  const rows = base.concat(...Array.from(sources.keys(), key => loaded.get(key) || []))
    .filter(row => typeof row.target === 'string' && row.target.startsWith('#/'));
  const items = normalize(query).startsWith('>')
    ? commandSearch(query).filter(item => typeof item.target === 'string')
    : query ? rankSearch(rows, normalize(query), searchTokens(query)) : rows;
  const unique = new Map();
  for (const row of items) {
    if (!unique.has(row.target)) unique.set(row.target, row);
  }
  return { rows: [...unique.values()], history: readHistory(), missing: [...sources.keys()].filter(key => !loaded.has(key)) };
}
export function saveQuery(query) {
  if (query.trim() && !normalize(query).startsWith('>')) writeHistory(searchHistory([query.trim(), ...readHistory()]));
}

function search(query) {
  const entries = base.concat(...Array.from(sources.keys(), key => loaded.get(key) || []))
    .filter(item => category === '全部' || categories[item.group] === category ||
      (category === '田径' && /^#\/(?:track(?:-desk|-lab)?|training|pace|reaction|pb|bib|tools)(?:[/?]|$)/.test(item.target)));
  recent = new Set();
  tokens = searchTokens(query).sort((a, b) => b.length - a.length);
  if (query.startsWith('>')) return commandSearch(query);
  if (query) return rankSearch(entries, query, tokens);
  if (category !== '全部') return entries;
  // Keep common actions stable as optional indexes arrive. Show only known
  // destinations in history and do not repeat the current page or a shortcut.
  const shortcuts = quick.filter(item => item.target !== location.hash);
  const shown = new Set([location.hash, ...shortcuts.map(item => item.target)]);
  for (const { href } of localList('recent')) {
    if (shown.has(href)) continue;
    const item = entries.find(row => row.target === href);
    if (item) {
      recent.add(item);
      shown.add(href);
    }
    if (recent.size === 3) break;
  }
  return [...shortcuts, ...recent, ...actions.filter(item => !shown.has(item.target))];
}

function readHistory() {
  try {
    return searchHistory(JSON.parse(storageGet(historyKey, '[]')));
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
    const remove = element('button', 'history-remove', '×');
    remove.type = 'button';
    remove.dataset.remove = query;
    remove.setAttribute('aria-label', '移除搜索记录「' + query + '」');
    historyBar.append(button, remove);
  }
}

function setFilter(name) {
  category = name;
  for (const button of filters.children) {
    const current = button.dataset.filter === name;
    button.tabIndex = current ? 0 : -1;
    button.setAttribute('aria-pressed', String(current));
  }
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
  const retainFocus = preview.contains(document.activeElement);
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
  if (item.image && /^\/assets\/product-[a-z0-9-]+\.webp$/.test(item.image)) {
    const photo = element('img', 'palette-product');
    photo.alt = '';
    photo.src = item.image;
    photo.addEventListener('error', () => { photo.hidden = true; }, { once: true });
    preview.append(photo);
  }
  const action = element('button', 'palette-go', typeof item.target === 'function' ? item.title : '打开');
  action.type = 'button';
  action.setAttribute('aria-label', typeof item.target === 'function' ? item.title : '打开' + item.title);
  action.addEventListener('click', () => run(selected));
  preview.append(label, title, description, action);
  if (retainFocus) action.focus({ preventScroll: true });
  else preview.scrollTop = 0;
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
  reset.hidden = !input.value;
  selected = Math.max(0, matches.indexOf(previous));
  const fragment = document.createDocumentFragment();
  const exact = compact(query);
  if (query === 'hlgdw') {
    const egg = element('div', 'egg', 'HLGDW · Horizon · Logic · Growth · Drive · World');
    egg.append(element('strong', '', '何 · 刘 · 郭 · 戴 · 吴 — 五个人，一起向前。'));
    fragment.append(egg);
  }
  let lastGroup;
  matches.forEach((item, index) => {
    const group = recent.has(item) ? '最近访问' : !query && category === '全部' && quick.includes(item) ? '常用入口' : item.group;
    if (!query && group !== lastGroup) {
      const heading = element('h5', '', group);
      heading.setAttribute('aria-hidden', 'true');
      fragment.append(heading);
      lastGroup = group;
    }
    const row = element(typeof item.target === 'string' ? 'a' : 'div', 'p-item');
    if (typeof item.target === 'string') {
      row.href = item.target;
      row.tabIndex = -1;
    }
    row.id = 'palette-result-' + index;
    row.dataset.i = index;
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', 'false');
    row.append(highlighted('b', item.title));
    const alias = query && tokens.some(word => !item.name.includes(word)) && item.aliases.includes(exact)
      ? input.value.trim() : '';
    const context = [query && category === '全部' && categories[item.group], alias, item.meta].filter(Boolean).join(' · ');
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
  retry.hidden = pending.size > 0 || !unavailable.length;
  status.textContent = matches.length + (query ? ' 项结果' : ' 个入口') + hint;
}

function run(index) {
  const item = matches[index];
  if (!item) return;
  const query = input.value.trim();
  saveQuery(query);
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
  if (trigger?.isConnected && trigger !== document.body && trigger.getClientRects().length) {
    trigger.focus({ preventScroll: true });
  } else {
    const control = document.getElementById(matchMedia('(max-width: 1024px)').matches ? 'msearch' : 'gK');
    control?.focus({ preventScroll: true });
  }
  trigger = null;
}

export function initPalette() {
  if (palette) return;
  palette = document.getElementById('palette');
  input = document.getElementById('paletteInput');
  list = document.getElementById('paletteList');
  input.placeholder = '搜内容，或输入 > 查看命令';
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
  reset = element('button', 'palette-reset', '×');
  reset.type = 'button';
  reset.setAttribute('aria-label', '清空关键词');
  reset.addEventListener('click', () => {
    input.value = '';
    moved = false;
    renderResults();
    input.focus({ preventScroll: true });
  });
  const logo = element('img', 'palette-logo');
  logo.src = '/assets/hlgdw-logo.svg';
  logo.width = 1521;
  logo.height = 534;
  logo.alt = '';
  const allResults = element('button', 'palette-all', '全部结果');
  allResults.type = 'button';
  allResults.addEventListener('click', () => {
    const term = input.value.trim();
    saveQuery(term);
    closePalette();
    navigateTo('#/search' + (term ? '?' + new URLSearchParams({ q: term }) : ''));
  });
  bar.append(logo, input, reset, allResults, document.getElementById('gTools'), close);
  const controls = element('div', 'palette-controls');
  filters = element('div', 'palette-filters');
  filters.setAttribute('role', 'toolbar');
  filters.setAttribute('aria-label', '按类型筛选');
  for (const name of ['全部', '工具', '文章', '世界', '模板', '好物', '工作流', '模型', '赛事', '档案', '栏目', '地区', '田径', 'AI 动态']) {
    const button = element('button', '', name);
    button.type = 'button';
    button.dataset.filter = name;
    filters.append(button);
  }
  historyBar = element('div', 'palette-history');
  controls.append(filters, historyBar);
  bar.after(controls);
  filters.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const buttons = [...filters.children];
    const index = buttons.indexOf(event.target);
    const next = { Home: 0, End: -1, ArrowLeft: index - 1, ArrowRight: (index + 1) % buttons.length };
    if (!Object.hasOwn(next, event.key)) return;
    event.preventDefault();
    const target = buttons.at(next[event.key]);
    for (const button of buttons) button.tabIndex = button === target ? 0 : -1;
    target.focus();
  });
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
    } else if ('remove' in button.dataset) {
      if (!writeHistory(readHistory().filter(row => row !== button.dataset.remove))) toast('当前浏览器无法移除搜索记录。');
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
  retry = element('button', 'palette-retry', '重试');
  retry.type = 'button';
  retry.addEventListener('click', () => {
    loadSources();
    renderResults(true);
    input.focus({ preventScroll: true });
  });
  const help = element('span', 'palette-help', '↑ ↓ 选择　Enter 打开　Esc 关闭');
  help.id = 'palette-help';
  input.setAttribute('aria-describedby', help.id);
  footer.append(status, retry, help);
  list.after(preview, footer);

  close.addEventListener('click', closePalette);
  palette.addEventListener('click', event => {
    if (event.target === palette) closePalette();
  });
  list.addEventListener('click', event => {
    const row = event.target.closest('[data-i]');
    if (!row || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    run(Number(row.dataset.i));
  });
  list.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const row = event.target.closest('[data-i]');
    if (!row || row.classList.contains('sel')) return;
    moved = true;
    select(Number(row.dataset.i), false);
  });
  function updateQuery(event) {
    if (event.isComposing) return;
    moved = false;
    renderResults();
  }
  input.addEventListener('input', updateQuery);
  input.addEventListener('compositionend', updateQuery);
  input.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      const target = matches[selected]?.target;
      if ((event.metaKey || event.ctrlKey) && typeof target === 'string') {
        saveQuery(input.value);
        window.open(target, '_blank', 'noopener');
      } else run(selected);
    } else if (['ArrowDown', 'ArrowUp', 'PageUp', 'PageDown'].includes(event.key)) {
      event.preventDefault();
      moved = true;
      const step = event.key.startsWith('Page') ? Math.max(1, Math.floor(list.clientHeight / 56)) : 1;
      const next = selected + (event.key.endsWith('Down') ? step : -step);
      select(Math.max(0, Math.min(matches.length - 1, next)));
    }
  });
}
