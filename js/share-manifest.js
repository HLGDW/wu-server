// Build-time allowlist. No browser state, ranking feeds, drafts or user data.
import { liveRecord } from './x/visibility.js';
import { getCatalogue } from './catalogue.js';
import { ARTICLES, NEWS, newsHref } from './content.js';
import { cities } from './city/index.js';
import { athletes, meets } from './data/sports.js';
import { tasks, domains } from './data/real-test-tasks.js';
import { issue } from './data/issue.js';
import { FEATURES } from './data/features.js';
import { templates } from './studio/registry.js';

function photoInfo(photo) {
  return {
    img: '/' + (photo.hero || photo.src),
    credit: { author: photo.author, license: photo.license, licenseUrl: photo.licenseUrl, source: photo.url }
  };
}

function excerpt(text, length = 110) {
  const lead = text.split('\n')[0];
  if (lead.length <= length) return lead;
  const cut = lead.slice(0, length);
  const stop = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('？'));
  return stop > 24 ? cut.slice(0, stop + 1) : cut + '…';
}

function product(item) {
  const row = {
    href: item.href, title: item.short, format: item.format,
    img: item.image, intro: item.desc + ' ' + item.price + '。', schema: 'CreativeWork'
  };
  if (item.art === 'city') {
    return { ...row, ...photoInfo(item.photo), title: item.name, style: 'edition',
      primary: item.cityName.toUpperCase(), caption: '城市实景档案', secondary: item.short.split(' · ')[0] };
  }
  if (item.art === 'tool') {
    return { ...row, style: 'tool', primary: item.short.replace(/(分析台|试算|时间单|腕带|秒表|实验台|分频台|定位台|预算尺|计分台|排期台|交接单|分配器|核对表)$/, '\n$1'), caption: '离线工具  /  ZIP',
      secondary: item.series };
  }
  return row;
}

function trackEntries() {
  const label = '第九道 · 百米模拟';
  const entries = [{
    key: 'race-lab', href: '#/race-lab', title: label,
    intro: '输入百米成绩，查看参考选手冲线时你在跑道上的估算位置。拖动时间轴，比较分段，制作个人对决卡。',
    style: 'race', primary: '09', secondary: '第九道', caption: 'THE NINTH LANE'
  }];
  for (const runner of athletes.filter(a => ['bolt', 'su'].includes(a.race))) {
    const { mark, meet } = runner.results[0];
    entries.push({
      key: 'race-lab-duel-' + runner.slug, href: '#/race-lab?vs=' + runner.race,
      title: '第九道 · 与' + runner.name + '同场',
      intro: '以' + runner.name + '的' + meet + '成绩为参照，模拟同一时刻的跑道位置。结果仅供对比。',
      style: 'race', primary: mark, secondary: '与' + runner.name.split('·').at(-1) + '同场', caption: '第九道  /  百米模拟'
    });
  }
  return entries;
}

export async function getShareManifest() {
  const entries = [
    ...NEWS.map((row, i) => ({ ...row, href: newsHref(i), schema: 'Article' })),
    ...Object.entries(ARTICLES).map(([id, row]) => ({ ...row, href: '#/weekly/' + id, schema: 'Article' })),
    ...(await getCatalogue()).map(product),
    ...cities.map(city => ({
      href: '#/region/' + city.slug, title: city.name + ' · ' + city.tagline,
      intro: city.story.split('。')[0] + '。' + '查看' + city.name + '的场馆、赛事与限定作品。',
      ...photoInfo(city.photo), style: 'city', primary: city.en.toUpperCase(),
      secondary: city.name, caption: city.tagline, about: { '@type': 'City', name: city.name }
    })),
    ...athletes.map(person => ({
      href: '#/athletes/' + person.slug, title: person.name + ' · 运动员档案', intro: person.summary,
      style: 'athlete', primary: person.results[0].mark, secondary: person.name,
      caption: person.results[0].event + '  /  ' + person.results[0].mark + ' ' + person.unit,
      about: { '@type': 'Person', name: person.name, alternateName: person.englishName }
    })),
    ...meets.map(meet => ({
      href: '#/meets/' + meet.slug, title: meet.startDate.slice(0, 4) + ' ' + meet.name + ' · 观赛指南',
      intro: meet.summary, style: 'meet', primary: meet.startDate.slice(5).replace('-', '.'),
      secondary: meet.name.replace(/^钻石联赛/, '钻石联赛\n'), caption: meet.startDate.slice(0, 4) + '  /  ' + meet.location,
      about: { '@type': 'SportsEvent', name: meet.name, startDate: meet.startDate, endDate: meet.endDate,
        location: { '@type': 'Place', name: meet.location } }
    })),
    ...FEATURES.map(row => ({
      href: row.href, title: row.title, intro: row.summary, ...photoInfo(row.photo), schema: 'Article',
      style: 'feature', primary: row.title, secondary: row.tag, caption: 'ORIGINALS'
    })),
    ...trackEntries(),
    ...[
      ['trace','trace','TRACE · 判读台','沿着证据与比赛分段，回到关键的一刻。','TRACE','每一刻，都有依据','HLGDW X   /   TRACE'],
      ['trace-paris','trace/paris','巴黎百米 · 从第八到冠军','拖动标尺，复盘巴黎奥运会男子百米决赛。','0.005','从第八到冠军','PARIS 2024   /   MEN’S 100 M'],
      ['trace-paris-40m','trace/paris?at=40m&view=share','巴黎百米 40 米 · 此时他还在第八','莱尔斯 4.76 秒通过 40 米。后面 60 米发生了什么？','40M','此时他还在第八','PARIS 2024   /   4.76 S'],
      ['trace-paris-90m','trace/paris?at=90m&view=share','巴黎百米 90 米 · 还差百分之一秒','90 米处，汤普森 8.92 秒，莱尔斯 8.93 秒。','90M','还差百分之一秒','PARIS 2024   /   8.92 VS 8.93'],
      ['trace-paris-100m','trace/paris?at=100m&view=share','巴黎百米终点 · 0.005 秒的胜负','9.784 与 9.789，两人公布的成绩都是 9.79。','0.005','终点的五毫秒','PARIS 2024   /   100 M'],
      ['trace-deepseek','trace/deepseek','DeepSeek · 557.6 万美元算了什么？','沿着 V3 技术报告与 R1 发布的时间线，核对训练成本的边界。','V3','训练的价格','DEEPSEEK   /   TRACE'],
      ['trace-deepseek-paper','trace/deepseek?at=paper&view=share','DeepSeek-V3 · 三个阶段的账单','278.8 万 H800 GPU 小时，每小时按 2 美元折算。','557.6','万美元如何估算','DEEPSEEK   /   TECHNICAL REPORT']
    ].map(([key,path,title,intro,primary,secondary,caption])=>({
      key, href:'#/'+path, title, intro, primary, secondary, caption, style:'volume'
    })),
    ...[
      ['v1', 'BEYOND THE FINISH.', 'HLGDW V1', '终点之外，世界才刚刚开始。沿五色丝带，从一场百米走进田径、世界、好物和期刊。'],
      ['arena','数字竞技场','ARENA','选择一组研究分段，输入个人百米用时，逐米回看差距。'],
      ['arena/race','百米回放','100 M','拖动时间轴，从三个视角读一场虚拟对决。'],
      ['arena/baton','接力挑战','RELAY','与朋友分享接力棒。开一条新的接力链，轮流完成挑战。'],
      ['lab','工程实验室','LAB','从信号到电路，试用六台虚拟仪器与十二个快捷计算工具。'],
      ['lab/tools','工程计算工具箱','TOOLS','从欧姆定律到串口波特率，修改输入参数，查阅推导和结果。'],
      ['lab/chrono','拆解计时链路','CHRONO','给计时链路做一次误差预算，看看影响读数的环节。'],
      ['lab/intelligence','双榜模型图鉴','INTELLIGENCE','在同一张表里查阅两份榜单，试算调用费用和本地显存。'],
      ['world','世界地图','WORLD','选择一座城市，沿着此刻的日照边界，查看时差和运动故事。'],
      ['world/cities','城市指南','CITIES','从合肥和阜阳出发，探索一座座城市的场馆与田径记忆。'],
      ['studio','工作室创作台','STUDIO','用照片、成绩与文字排一张海报，在浏览器中完成创作。'],
      ['studio/templates','创作模板库','PRESS','从四十套模板出发，切换画幅，编辑图层，导出本机作品。'],
      ['studio/collection','好物馆','COLLECTION','从品牌周边到运动随身物件，看看入选理由与设计细节。'],
      ['journal','终点之外 · 创刊号','JOURNAL','一场百米有多长？用秒表、相机与一张分段表，分别作答。']
    ].map(([path,title,primary,intro])=>({
      key:path==='v1'?'v1':'v1-'+path.replaceAll('/','-'),href:'#/'+path,title,primary,intro,secondary:title,
      caption:'HLGDW  /  V1',style:'volume'
    })),
    ...issue.map(i=>({
      key:'journal-'+i.slug,href:i.href,title:i.title,intro:i.lead,primary:i.mark,secondary:i.title,
      schema:'Article',style:'volume',caption:'JOURNAL  /  001     ·     0'+(i.index+1)
    })),
    { key: 'ai-real-test-v0-1', href: '#/ai/real-test', title: '工程 AI 实测 · v0.1 题库',
      intro: '从 Verilog 到田径计时，' + domains.length + ' 个领域共 ' + tasks.length + ' 道原创题。先独立作答，再核对推导与判分依据。',
      style: 'task', primary: 'v0.1', secondary: '工程 AI 实测', caption: 'REAL TEST' },
    ...tasks.map(task => ({
      key: 'ai-real-test-' + task.id, href: '#/ai/real-test/' + task.id,
      title: task.title + ' · ' + task.domain, intro: task.domain + ' 自测题。' +
        excerpt(task.prompt) + ' 作答格式为' + task.deliverable + '。',
      style: 'task', primary: task.id.split('-').at(-1), secondary: task.title.replace('，', '，\n'), caption: task.domain
    })),
    ...templates.map(t => ({
      key: 'template-' + t.id, href: '#/studio/' + t.id, title: t.name + ' · 创作台模板',
      intro: t.description + '。使用 HLGDW 创作台编辑文字与版式，预览并导出你的作品。',
      style: 'template', primary: t.masthead, secondary: t.name, caption: 'HLGDW STUDIO'
    }))
  ];
  const keys = new Set(), routes = new Set(), titles = new Set();
  return entries.map(({ href, title, intro, schema = 'WebPage', key = href.slice(2).replace('/', '-'), ...entry }) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(key) ||
        !/^#\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*|trace\/(?:paris\?at=(?:40|90|100)m|deepseek\?at=paper)&view=share|race-lab\?vs=(?:bolt|su))$/.test(href) ||
        !title?.trim() || !intro?.trim() || keys.has(key) || routes.has(href) || titles.has(title)) {
      throw Error('Invalid or duplicate public share: ' + key);
    }
    keys.add(key);
    routes.add(href);
    titles.add(title);
    return { ...entry, key, href, title, intro, schema, archived:!liveRecord({href,title}), cover: '/assets/share-' + key + '.jpg' };
  });
}
