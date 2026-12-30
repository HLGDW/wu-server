import { NEWS, ARTICLES, newsHref } from './content.js';
import { esc, navigateTo, reducedMotion, activeLayer, storageGet } from './utils.js';
import { mountProfile } from './profile.js';
import { getResume, listSaved, localKey } from './library.js';
import { getCatalogue } from './catalogue.js';
import { CALENDAR_2027 } from './pages/track.js';
import { validateRanks } from './ranks.js';

// 每幅照片和对应的文案、站内入口一起维护，调整顺序时保持对应关系。
// 3.0 起首屏主标语固定为三行；其余帧也保持三行，切换时标题高度不跳。
const frames = [
  {
    photo: ['hero-finish', 1920, 960, '巴黎奥运会男子百米决赛冲线', '巴黎 · 百米冲线'],
    lines: ['HLGDW', '跑出速度，', '算出未来。'],
    motto: '从跑道，到科技。',
    action: '看本周发布',
    url: '#/weekly',
  },
  {
    photo: ['hero-start', 1763, 1175, '巴黎奥运会男子百米选手在起跑器上就位', '巴黎 · 起跑线'],
    lines: ['冲线时，', '差几米？', '回看瞬间。'],
    motto: '输入你的百米成绩，回看冲线瞬间。',
    action: '模拟一场比赛',
    url: '#/track-lab',
  },
  {
    photo: ['hero-stadium', 1920, 1078, '夜幕中的国家体育场与灯光倒影', '北京 · 鸟巢'],
    lines: ['下一站，', '北京。', '鸟巢见。'],
    motto: '把鸟巢的比赛日加入你的日历。',
    action: '查看田径赛历',
    url: '#/track?event=5',
  },
  {
    photo: ['hero-ai2', 1920, 1280, '蓝色灯光下的数据中心机柜', '数据中心'],
    lines: ['选模型，', '看用途。', '按任务挑。'],
    motto: '写代码、读论文，按你的任务找模型。',
    action: '挑选 AI 模型',
    url: '#/ai-assistant',
  },
  {
    photo: ['hero-city', 1920, 1280, '黄浦江畔的陆家嘴天际线', '上海 · 陆家嘴'],
    lines: ['你的城，', '你的号。', '印上跑道。'],
    motto: '把昵称和参赛城市印上纪念号码布。',
    action: '制作号码布',
    url: '#/bib',
  },
  {
    photo: ['city-nanjing', 1920, 1143, '秦淮河两岸的灯火与游船', '南京 · 秦淮河'],
    lines: ['入夜，', '开拍。', '下一支视频。'],
    motto: '从一份创作提纲，开始下一支视频。',
    action: '挑选工作流',
    url: '#/workflows',
  },
  {
    photo: ['city-hangzhou', 1920, 800, '钱塘江沿岸的城市夜景', '杭州 · 钱塘江'],
    lines: ['这一程，', '快多少？', '和过去比。'],
    motto: '选两次成绩，和过去的自己再跑一场。',
    action: '记录个人最佳',
    url: '#/pb',
  },
];
const duration = 7000;
const twoDigits = value => String(value).padStart(2, '0');
// 第一期的发布日期在内容、文章层、周刊页与 RSS 中长期一致；内容写了 pubDate 时优先取内容。
const FIRST_ISSUE_DATE = '2026-12-28';
const dotDate = value => value.replaceAll('-', '.');

function hero() {
  const first = frames[0];
  return `
    <section class="chapter" id="home" aria-labelledby="homeTitle">
      <div class="carousel" id="carousel" role="group" aria-roledescription="轮播图" aria-label="赛场、科技与城市摄影">
        ${frames.map(({ photo: [name, w, h, alt] }, i) => `
          <div class="slide${i ? '' : ' on'}" aria-hidden="${i !== 0}">
            <img src="/${name}.jpg" srcset="/assets/hero-${name.replace(/^hero-/, '')}-960.webp 960w, /${name}.jpg ${w}w" sizes="100vw" alt="${alt}" width="${w}" height="${h}" decoding="async"
              loading="${i ? 'lazy' : 'eager'}" fetchpriority="${i ? 'low' : 'high'}">
          </div>`).join('')}
      </div>
      <div class="hero-center wrap" aria-live="off" aria-atomic="true">
        <p class="hero-logo">HLGDW 个人工作室</p>
        <h1 class="hero-tag" id="homeTitle">${first.lines.map((line, index) => `<span${index === 0 ? ' class="is-brand"' : ''}>${esc(line)}</span>`).join('')}</h1>
        <p class="hero-motto">${esc(first.motto)}</p>
        <p class="hero-en" lang="en">Run the speed. Compute the future.</p>
        <div class="cta-row">
          <a class="btn primary solid" href="${esc(first.url)}">${esc(first.action)}</a>
          <a class="btn ghost" href="#/labs">进入实验室</a>
        </div>
      </div>
      <div class="hero-controls wrap">
        <div class="dots" id="dots" role="group" aria-label="选择照片">
          ${frames.map((frame, i) => `
            <button type="button" aria-label="第${i + 1}张，${frame.photo[4]}" aria-controls="carousel"
              aria-pressed="${i === 0}" class="${i ? '' : 'on'}"><span></span></button>`).join('')}
        </div>
        <button class="hero-toggle" type="button" aria-controls="carousel" aria-label="暂停轮播"></button>
        <p class="hero-caption">
          <span class="frame-counter" aria-hidden="true"></span>
          <span class="frame-name"></span>
        </p>
      </div>
    </section>`;
}

// 文章缩略图和长文共用一个内容源，只接受本站的图片路径。
function articlePhoto(article) {
  const src = /^\/(?:assets\/)?[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(article.img)
    ? article.img : '/og.jpg';
  return `<img src="${esc(src)}" width="960" height="540"
    alt="${esc(article.cap || article.title)}" loading="lazy" decoding="async">`;
}

function photoLabel(article) {
  const caption = article.cap || article.tag;
  return esc(/^\/hero-(start|finish)\.jpg$/.test(article.img) ? `配图为${caption}` : caption);
}

function features() {
  return `
    <section class="gal home-features" aria-labelledby="featuresTitle" aria-roledescription="轮播">
      <div class="home-heading wrap">
        <div>
          <p class="eyebrow2 home-kicker">持续输出 · 赛场观察</p>
          <h2 id="featuresTitle">赛场特写</h2>
        </div>
        <div class="car-nav">
          <span class="car-count" aria-hidden="true"></span>
          <button type="button" class="car-btn" id="carPrev" aria-controls="carTrack" aria-label="上一条推荐"></button>
          <button type="button" class="car-btn" id="carNext" aria-controls="carTrack" aria-label="下一条推荐"></button>
        </div>
      </div>
      <div class="car">
        <div class="car-track" id="carTrack">
          ${NEWS.slice(0, 5).map((item, i) => `
            <a class="car-card" href="${esc(newsHref(i))}" data-news="${i}">
              ${articlePhoto(item)}
              <div class="car-copy">
                <p aria-hidden="true">${photoLabel(item)}</p>
                <h3 class="car-cap">${esc(item.title)}</h3>
              </div>
            </a>`).join('')}
        </div>
      </div>
      <p class="sr-only car-status" role="status"></p>
    </section>`;
}

function pick(article, href) {
  return `<a href="${esc(href)}">
    ${articlePhoto(article)}
    <div><p aria-hidden="true">${photoLabel(article)}</p><h3>${esc(article.title)}</h3></div>
  </a>`;
}

function weekly() {
  return `
    <section class="gal home-weekly wrap" aria-labelledby="picksTitle">
      <div class="home-heading">
        <div>
          <p class="eyebrow2 home-kicker">持续输出 · 每周发布</p>
          <h2 id="picksTitle">本周精选与档案</h2>
        </div>
        <div class="issue-bar" role="group" aria-label="每周发布">
          <button type="button" class="on" data-to="#/weekly/w1">第一期 · 本期</button>
          <button type="button" id="issue2" data-to="#/poll">第二期 · 下期投票中</button>
          <button type="button" id="issueAll" data-to="#/weekly">往期全部</button>
        </div>
      </div>
      <div class="wgrid">
        ${pick(ARTICLES.w1, '#/weekly/w1')}
        <div class="mini">
          ${pick(ARTICLES.w2, '#/weekly/w2')}
          ${pick(ARTICLES.w3, '#/weekly/w3')}
          ${[2, 3].map(id => NEWS.findIndex(item => item.legacyIndex === id))
            .filter(i => i >= 0).map(i => pick(NEWS[i], newsHref(i))).join('')}
        </div>
      </div>
    </section>`;
}

// 本周正在发生：周刊来自内容数据，赛历来自 track.js，AI 读本机关注与快照，好物异步读目录。
function isoDate(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(date);
}

function articleDate(article) {
  return isoDate(article?.pubDate) || FIRST_ISSUE_DATE;
}

function latestWeekly() {
  const entries = Object.entries(ARTICLES).filter(([, article]) =>
    article && !article.hidden && !article.deleted && article.status !== 'hidden' && article.status !== 'deleted');
  let pick = null;
  for (const [key, article] of entries) {
    const date = articleDate(article);
    if (!pick || date > pick.date) pick = { key, article, date };
  }
  return pick || { key: 'w1', article: ARTICLES.w1 || { title: '每周发布', intro: '' }, date: FIRST_ISSUE_DATE };
}

function happening() {
  const issue = latestWeekly();
  const title = issue.article.title || '每周发布';
  const intro = issue.article.intro || '';
  return `
    <section class="gal home-now wrap" id="now" aria-labelledby="nowTitle">
      <header class="home-heading now-heading">
        <div>
          <p class="eyebrow2 home-kicker">此刻 · 合肥 Hefei</p>
          <h2 id="nowTitle">本周正在发生</h2>
        </div>
        <p class="home-sub">每周发布、2027 赛历、本机关注与最新好物，按此刻状态汇总。</p>
      </header>
      <div class="now-grid">
        <article class="now-card" data-now="weekly" aria-labelledby="nowWeeklyTitle">
          <p class="now-meta"><span>最新一期 · 每周发布</span><time datetime="${esc(issue.date)}">${esc(dotDate(issue.date))}</time></p>
          <h3 id="nowWeeklyTitle">${esc(title)}</h3>
          <p class="now-desc">${esc(intro)}</p>
          <a class="now-action" href="#/weekly/${esc(issue.key)}">阅读本期 <span aria-hidden="true">→</span></a>
        </article>
        <article class="now-card" data-now="meet" aria-labelledby="nowMeetTitle">
          <p class="now-meta"><span>下一场 · 2027 赛历</span><span data-meet-state>本机时间</span></p>
          <h3 id="nowMeetTitle" data-meet-name>读取赛历中…</h3>
          <p class="now-desc"><time data-meet-date></time><span class="now-sep" aria-hidden="true"> · </span><span data-meet-place></span></p>
          <p class="now-figure" data-meet-count>—</p>
          <p class="now-note">按本机本地时间估算 · 开赛时刻以官方赛程为准</p>
          <a class="now-action" data-meet-link href="#/track">看这场赛事 <span aria-hidden="true">→</span></a>
        </article>
        <article class="now-card" data-now="ai" aria-labelledby="nowAiTitle">
          <p class="now-meta"><span>模型关注 · 本机记录</span><span data-ai-tag>双榜对照</span></p>
          <h3 id="nowAiTitle">AI 模型关注变动</h3>
          <p class="now-desc" data-ai-desc>暂无对照 · 去看双榜</p>
          <a class="now-action" data-ai-link href="#/ai">去看双榜 <span aria-hidden="true">→</span></a>
        </article>
        <article class="now-card" data-now="goods" aria-labelledby="nowGoodsTitle">
          <p class="now-meta"><span>最新好物 · 灵感好物</span><span data-goods-tag>读取中</span></p>
          <h3 id="nowGoodsTitle" data-goods-title>正在读取好物目录</h3>
          <p class="now-desc" data-goods-desc>从目录里取最新上架的一件。</p>
          <div class="now-progress" data-goods-progress><div class="now-skeleton" role="status"><span class="sr-only">正在读取最新好物…</span></div></div>
          <a class="now-action" data-goods-link href="#/store">逛逛全部好物 <span aria-hidden="true">→</span></a>
        </article>
      </div>
    </section>`;
}

function localMidnight(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function meetWindow(meet) {
  const start = localMidnight(meet.startDate).getTime();
  const lastDay = localMidnight(meet.endDate);
  lastDay.setHours(23, 59, 59, 999);
  return { start, end: lastDay.getTime() };
}

function nextMeet(now = Date.now()) {
  for (let index = 0; index < CALENDAR_2027.length; index++) {
    const meet = CALENDAR_2027[index];
    const window = meetWindow(meet);
    if (now > window.end) continue;
    return { index, meet, ...window };
  }
  return null;
}

function formatMeetDate(meet) {
  const start = meet.startDate.replaceAll('-', '.');
  if (meet.endDate === meet.startDate) return start;
  return start + '–' + meet.endDate.slice(5).replace('-', '.');
}

function refreshMeet(card) {
  const node = card || document.querySelector('.home-now [data-now="meet"]');
  if (!node) return;
  const name = node.querySelector('[data-meet-name]');
  const date = node.querySelector('[data-meet-date]');
  const place = node.querySelector('[data-meet-place]');
  const count = node.querySelector('[data-meet-count]');
  const state = node.querySelector('[data-meet-state]');
  const link = node.querySelector('[data-meet-link]');
  const now = Date.now();
  const current = nextMeet(now);
  if (!current) {
    name.textContent = '2027 重点赛历已收官';
    date.textContent = '';
    place.textContent = '下一季赛历发布后更新';
    count.textContent = '—';
    state.textContent = '按本机时间';
    link.href = '#/track';
    link.innerHTML = '回看 2027 赛历 <span aria-hidden="true">→</span>';
    return;
  }
  const { index, meet, start } = current;
  if (name.textContent !== meet.name) name.textContent = meet.name;
  date.dateTime = meet.startDate;
  date.textContent = formatMeetDate(meet);
  place.textContent = meet.location;
  link.href = '#/track?event=' + index;
  if (now >= start) {
    state.textContent = '比赛日';
    count.textContent = meet.endDate === meet.startDate ? '今天开赛' : '比赛进行中';
    link.innerHTML = '看本站赛事档案 <span aria-hidden="true">→</span>';
    return;
  }
  const total = Math.max(0, start - now);
  const days = Math.floor(total / 86400000);
  const hours = Math.floor(total / 3600000) % 24;
  const minutes = Math.floor(total / 60000) % 60;
  state.textContent = '本机时间';
  count.textContent = days + ' 天 ' + twoDigits(hours) + ' 时 ' + twoDigits(minutes) + ' 分';
  link.innerHTML = '看这场赛事 <span aria-hidden="true">→</span>';
}

function followedModels() {
  try { return listSaved().filter(item => item && item.kind === '模型'); } catch { return []; }
}

function rankSnapshots() {
  try {
    const rows = JSON.parse(storageGet(localKey('ranks'), '[]'));
    return validateRanks(rows) ? rows : [];
  } catch { return []; }
}

function modelIdFromHref(href) {
  if (typeof href !== 'string' || !href.startsWith('#/ai') || !href.includes('?')) return '';
  try { return new URLSearchParams(href.slice(href.indexOf('?') + 1)).get('model') || ''; } catch { return ''; }
}

function refreshAi(card) {
  const node = card || document.querySelector('.home-now [data-now="ai"]');
  if (!node) return;
  const followed = followedModels();
  const rows = rankSnapshots();
  const desc = node.querySelector('[data-ai-desc]');
  const tag = node.querySelector('[data-ai-tag]');
  const action = node.querySelector('[data-ai-link]');
  let text = '暂无对照 · 去看双榜';
  let tagText = '双榜对照';
  let actionText = '去看双榜';
  let href = '#/ai';
  if (followed.length && rows.length >= 2) {
    const [before, now] = rows.slice(-2);
    let ranked = 0;
    let moved = 0;
    for (const item of followed) {
      const id = modelIdFromHref(item.href);
      if (!id) continue;
      const inBefore = ['aa', 'arena'].some(key => before[key].includes(id));
      const inNow = ['aa', 'arena'].some(key => now[key].includes(id));
      if (!inBefore && !inNow) continue;
      ranked++;
      if (['aa', 'arena'].some(key => before[key].indexOf(id) !== now[key].indexOf(id))) moved++;
    }
    tagText = '本机 ' + rows.length + ' 期快照';
    actionText = '去我的空间看关注';
    href = '#/space';
    if (ranked) {
      text = '已关注 ' + followed.length + ' 个模型 · 较 ' + dotDate(now.date) + ' ' + (moved ? '有 ' + moved + ' 个名次变化' : '名次暂无变化');
    } else {
      text = '已关注 ' + followed.length + ' 个模型 · 双榜前 20 暂无对照';
    }
  } else if (followed.length) {
    text = '已关注 ' + followed.length + ' 个模型 · 暂无对照 · 去看双榜';
    tagText = rows.length ? '本机 ' + rows.length + ' 期快照' : '本机关注';
    actionText = '去看双榜';
  } else if (rows.length) {
    text = '本机有 ' + rows.length + ' 期双榜快照 · 还没有关注模型';
    tagText = '本机 ' + rows.length + ' 期快照';
    actionText = '去看双榜并关注';
  }
  if (desc.textContent !== text) desc.textContent = text;
  if (tag.textContent !== tagText) tag.textContent = tagText;
  if (action.getAttribute('href') !== href) action.href = href;
  action.innerHTML = esc(actionText) + ' <span aria-hidden="true">→</span>';
}

function lanes() {
  return `
    <section class="gal home-lanes wrap" aria-labelledby="lanesTitle">
      <header class="home-heading">
        <div>
          <p class="eyebrow2 home-kicker">三条跑道 · 一张工作台</p>
          <h2 id="lanesTitle">三条跑道，一张工作台</h2>
        </div>
        <p class="home-sub">训练、选模型、做电路，都用同一套「记下来、再复查」的方法。</p>
      </header>
      <div class="lanes-grid">
        <article class="home-lane home-lane-track">
          <p class="home-lane-index" aria-hidden="true">01</p>
          <h3>田径</h3>
          <p>比赛规则、2027 重点赛历与官方入口，按赛事整理，信源和日期都写明。</p>
          <a class="home-lane-link" href="#/track-desk">进入田径资料台 <span aria-hidden="true">→</span></a>
        </article>
        <article class="home-lane home-lane-ai">
          <p class="home-lane-index" aria-hidden="true">02</p>
          <h3>AI</h3>
          <p>模型动态、双榜模型雷达与按任务组合的工作流，隔一阵回来对照一次。</p>
          <a class="home-lane-link" href="#/ai-desk">打开 AI 动态 <span aria-hidden="true">→</span></a>
        </article>
        <article class="home-lane home-lane-craft">
          <p class="home-lane-index" aria-hidden="true">03</p>
          <h3>电子创作</h3>
          <p>电路走线接上跑道弧线，制作手记与实验记录单留下每一步测量和复测。</p>
          <div class="home-lane-links">
            <a class="home-lane-link" href="#/notes">看制作手记 <span aria-hidden="true">→</span></a>
            <a class="home-lane-alt" href="#/store/mat">Circuit × Track 桌垫 <span aria-hidden="true">↗</span></a>
          </div>
        </article>
      </div>
    </section>`;
}

function flagship() {
  return `
    <section class="gal home-case" aria-labelledby="caseTitle">
      <div class="wrap">
        <header class="case-head">
          <p class="eyebrow2 home-kicker">旗舰案例 · 从一次训练到一个可复查的记录</p>
          <h2 id="caseTitle">一次 11.98 秒，<span class="case-keep">如何变成一张号码布</span>和<span class="case-keep">一份可复查的记录</span></h2>
          <p class="case-note"><span class="case-example">11.98 秒为示例</span>用来演示从训练记录到分享的完整路径，不代表真实成绩。</p>
        </header>
        <div class="case-body">
          <figure class="case-visual">
            <div class="case-stage">
              <div class="case-sheet" aria-hidden="true">
                <p class="case-sheet-title">训练记录表<span>示例</span></p>
                <dl>
                  <div><dt>项目</dt><dd>100 米</dd></div>
                  <div><dt>计时</dt><dd>手计时</dd></div>
                  <div><dt>成绩</dt><dd><strong>11.98</strong> 秒</dd></div>
                </dl>
                <p class="case-sheet-foot">训练表 → 个人 PB</p>
              </div>
              <div class="case-bib" aria-hidden="true">
                <span class="case-bib-top">HLGDW · 纪念号码布</span>
                <strong class="case-bib-number">1198</strong>
                <span class="case-bib-rule"></span>
                <span class="case-bib-meta">100 米 · PB 11.98</span>
                <span class="case-bib-tag">示例</span>
              </div>
            </div>
            <figcaption>示意图：训练记录表与纪念号码布；11.98 秒与 1198 号均为示例数据，号码布仅作纪念。</figcaption>
          </figure>
          <div class="case-story">
            <ol class="case-steps">
              <li><span class="case-step-no" aria-hidden="true">01</span><div><h3>训练记录表</h3><p>把每一趟 100 米记进同一张表，手计时和电计时分开统计。</p></div></li>
              <li><span class="case-step-no" aria-hidden="true">02</span><div><h3>个人 PB</h3><p>筛出个人最好成绩，连同日期、风速、场地和计时方式一起留档。</p></div></li>
              <li><span class="case-step-no" aria-hidden="true">03</span><div><h3>纪念号码布</h3><p>把成绩、昵称和城市印上号码布，导出 PNG 或手机壁纸。</p></div></li>
              <li><span class="case-step-no" aria-hidden="true">04</span><div><h3>分享海报</h3><p>从 PB 档案生成一张海报，把这次 11.98 秒分享出去。</p></div></li>
            </ol>
            <div class="case-cta">
              <a class="btn ghost" id="caseTraining" href="#/store/training-pro">下载训练表</a>
              <a class="case-link" href="#/pb">打开个人成绩 <span aria-hidden="true">→</span></a>
            </div>
          </div>
        </div>
      </div>
    </section>`;
}

function updates() {
  return `
    <aside class="home-updates wrap" aria-label="工作室动态">
      <a href="#/changelog"><span>最近更新</span><b>3.0 · 跑出速度，算出未来。</b></a>
      <a href="#/space" id="homeResume"><span>我的空间</span><b>查看收藏与阅读记录</b></a>
    </aside>`;
}

function refreshReading() {
  const item = getResume();
  const link = document.getElementById('homeResume');
  if (!link) return;
  link.href = item?.href || '#/space';
  link.querySelector('span').textContent = item ? `继续阅读 · ${item.percent}%` : '我的空间';
  link.querySelector('b').textContent = item?.title || '查看收藏与阅读记录';
}

function labs() {
  const tools = [
    ['pb', '个人成绩', '和过去的自己跑一场'],
    ['bib', '纪念号码布', '设计你的参赛纪念'],
    ['tools', '田径工具箱', '算配速、分段和接力'],
    ['ai-assistant', 'AI 选型助手', '按用途和预算挑模型'],
    ['workflows', '工作流库', '复制一份任务指令'],
  ];
  return `
    <section class="gal home-labs wrap" aria-labelledby="labsTitle">
      <div class="home-heading">
        <div>
          <p class="eyebrow2 home-kicker">持续输出 · 动手实验</p>
          <h2 id="labsTitle">互动实验室</h2>
        </div>
        <a class="home-more" href="#/labs">全部实验</a>
      </div>
      <div class="lab-bench">
        <a class="lab-sprint" href="#/track-lab">
          <img src="/track-start.jpg" alt="短跑运动员蹬离起跑器" width="1600" height="937" loading="lazy" decoding="async">
          <div><h3>百米赛道模拟器</h3><p>输入成绩，在同一条直道上追赶世界名将。</p></div>
        </a>
        <div class="lab-index">
          ${tools.map(([slug, title, subtitle]) => `
            <a href="#/${slug}"><b>${title}</b><span>${subtitle}</span></a>`).join('')}
        </div>
      </div>
    </section>`;
}

function store() {
  return `
    <section class="gal home-store wrap" aria-labelledby="storeTitle">
      <div class="home-heading">
        <div>
          <p class="eyebrow2 home-kicker">持续输出 · 灵感好物</p>
          <h2 id="storeTitle">灵感好物</h2>
        </div>
        <a class="home-more" href="#/store">全部好物</a>
      </div>
      <div class="home-shelf" aria-busy="true">
        <div class="skeleton"><span class="sr-only">正在读取好物…</span></div>
      </div>
    </section>`;
}

async function loadShelf(shelf) {
  shelf.setAttribute('aria-busy', 'true');
  try {
    const items = await getCatalogue();
    const picks = ['mat', 'slides', 'training', 'wallpaper-2']
      .map(id => items.find(item => item.id === id))
      .filter(item => item && /^\/assets\/product-[a-z0-9-]+\.webp$/.test(item.image));
    if (!picks.length) throw new Error();
    shelf.innerHTML = picks.map((item, index) => `
      <a class="home-product" href="#/store/${esc(item.id)}">
        <img src="${esc(item.image)}" width="1448" height="1086" loading="lazy" decoding="async" alt="${esc(item.name)}效果图">
        <div>
          <span>${esc(item.mode === 'interest' ? '概念周边' : item.cat)} · ${esc(item.price)}</span>
          <h3>${esc(item.name)}</h3>
          ${index ? '' : `<p>${esc(item.desc)}</p>`}
        </div>
      </a>`).join('');
  } catch {
    shelf.innerHTML = '<div class="shelf-retry"><p role="status">暂时读不到好物目录。</p><button type="button" class="btn ghost">重新加载</button></div>';
    shelf.querySelector('button').addEventListener('click', event => {
      event.currentTarget.disabled = true;
      loadShelf(shelf);
    }, { once: true });
  } finally {
    shelf.setAttribute('aria-busy', 'false');
  }
}

let goodsBusy = false;
let goodsFocus = false;

function setGoodsLoading(card) {
  card.querySelector('[data-goods-tag]').textContent = '读取中';
  card.querySelector('[data-goods-title]').textContent = '正在读取好物目录';
  card.querySelector('[data-goods-desc]').textContent = '从目录里取最新上架的一件。';
  const progress = card.querySelector('[data-goods-progress]');
  progress.hidden = false;
  progress.innerHTML = '<div class="now-skeleton" role="status"><span class="sr-only">正在读取最新好物…</span></div>';
  const link = card.querySelector('[data-goods-link]');
  link.hidden = false;
  link.href = '#/store';
  link.innerHTML = '逛逛全部好物 <span aria-hidden="true">→</span>';
}

// 目录按编辑顺序排列；有 updatedAt 时取日期最新的一批里第一件新品，否则退回首件 isNew。
function latestProduct(items) {
  const dated = items.filter(item => item && typeof item.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.updatedAt));
  if (dated.length) {
    const newestDate = dated.reduce((max, item) => item.updatedAt > max ? item.updatedAt : max, '');
    const newest = dated.filter(item => item.updatedAt === newestDate);
    return newest.find(item => item.isNew) || newest[0];
  }
  return items.find(item => item && item.isNew) || items[0];
}

function paintGoods(card, items) {
  const latest = latestProduct(items);
  if (!latest) throw new Error('empty');
  const name = latest.short || latest.name || '好物';
  const desc = latest.desc || latest.story || '在好物页查看规格与获取方式。';
  const href = /^#\/store\/[a-z0-9-]+$/.test(latest.href || '') ? latest.href : '#/store';
  card.querySelector('[data-goods-tag]').textContent = latest.price || '最新上架';
  const title = card.querySelector('[data-goods-title]');
  if (title.textContent !== name) title.textContent = name;
  card.querySelector('[data-goods-desc]').textContent = desc;
  card.querySelector('[data-goods-progress]').hidden = true;
  const link = card.querySelector('[data-goods-link]');
  link.hidden = false;
  if (link.getAttribute('href') !== href) link.href = href;
  link.innerHTML = '查看详情 <span aria-hidden="true">→</span>';
}

function paintGoodsError(card) {
  card.querySelector('[data-goods-tag]').textContent = '读取失败';
  card.querySelector('[data-goods-title]').textContent = '暂时读不到好物目录';
  card.querySelector('[data-goods-desc]').textContent = '好物目录没有返回，可以重新读取，或先逛逛全部好物。';
  const progress = card.querySelector('[data-goods-progress]');
  progress.hidden = false;
  progress.innerHTML = '<button type="button" class="now-retry" data-goods-retry>重新读取好物</button>';
  const link = card.querySelector('[data-goods-link]');
  link.hidden = false;
  link.href = '#/store';
  link.innerHTML = '全部好物 <span aria-hidden="true">→</span>';
}

function applyTrainingLink(items) {
  const link = document.getElementById('caseTraining');
  if (!link) return;
  const target = items.find(item => item && item.id === 'training-pro') || items.find(item => item && item.id === 'training');
  if (target && /^#\/store\/[a-z0-9-]+$/.test(target.href || '')) link.href = target.href;
}

async function loadGoods(root) {
  const card = root.querySelector('.home-now [data-now="goods"]');
  if (!card || goodsBusy) return;
  goodsBusy = true;
  setGoodsLoading(card);
  let ok = false;
  try {
    const items = await getCatalogue();
    if (!Array.isArray(items) || !items.length) throw new Error('empty');
    if (!root.isConnected) return;
    applyTrainingLink(items);
    paintGoods(card, items);
    ok = true;
  } catch {
    if (root.isConnected) paintGoodsError(card);
  } finally {
    goodsBusy = false;
    if (goodsFocus && root.isConnected) {
      const target = ok ? card.querySelector('[data-goods-link]') : card.querySelector('[data-goods-retry]');
      target?.focus({ preventScroll: true });
    }
    goodsFocus = false;
  }
}

function onSwipe(node, move) {
  let start;
  node.addEventListener('touchstart', event => {
    start = event.touches.length === 1 && !event.target.closest('button, .cta-row')
      ? event.touches[0] : null;
  }, { passive: true });
  node.addEventListener('touchcancel', () => { start = null; }, { passive: true });
  node.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(44, Math.abs(dy) * 1.4)) move(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function bindHero(root) {
  root.style.setProperty('--frame-duration', duration + 'ms');
  const slides = root.querySelectorAll('.slide');
  const dots = root.querySelectorAll('.dots button');
  const toggle = root.querySelector('.hero-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let active = true;
  let visible = true;
  let paused = reducedMotion();
  let hovering = false;
  let pressing = false;
  let timer, started, remaining = duration;
  const copy = root.querySelector('.hero-center');
  const lines = copy.querySelectorAll('h1 > span');
  const mainLink = copy.querySelector('.primary');

  function schedule() {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
      remaining = Math.max(0, remaining - (performance.now() - started));
    }
    const playing = active && visible && !document.hidden && !paused && !hovering && !pressing && !activeLayer();
    root.classList.toggle('playing', playing);
    copy.setAttribute('aria-live', paused ? 'polite' : 'off');
    if (!playing) return;
    started = performance.now();
    timer = setTimeout(() => show(current + 1), remaining);
  }

  function show(index) {
    const next = (index + slides.length) % slides.length;
    if (current !== next) {
      clearTimeout(timer);
      timer = undefined;
      remaining = duration;
    }
    current = next;
    const frame = frames[current];
    lines.forEach((line, i) => {
      line.textContent = frame.lines[i] || '';
      line.classList.toggle('is-brand', current === 0 && i === 0);
    });
    copy.querySelector('.hero-motto').textContent = frame.motto;
    mainLink.href = frame.url;
    mainLink.textContent = frame.action;
    slides.forEach((slide, i) => {
      slide.classList.toggle('on', current === i);
      slide.setAttribute('aria-hidden', String(current !== i));
      dots[i].classList.toggle('on', current === i);
      dots[i].setAttribute('aria-pressed', String(current === i));
    });
    root.querySelector('.frame-counter').textContent = `${twoDigits(current + 1)} / ${twoDigits(slides.length)}`;
    root.querySelector('.frame-name').textContent = frames[current].photo[4];
    schedule();
  }

  function pause(value) {
    paused = value;
    toggle.classList.toggle('paused', paused);
    const label = paused ? '播放轮播' : '暂停轮播';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    schedule();
  }

  dots.forEach((button, index) => {
    button.addEventListener('click', () => show(index));
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: slides.length - 1 };
      show(target[event.key]);
      dots[current].focus({ preventScroll: true });
    });
  });
  toggle.addEventListener('click', () => pause(!paused));
  root.addEventListener('focusin', event => {
    if (event.target !== toggle && event.target.matches(':focus-visible')) pause(true);
  });
  motion.addEventListener('change', () => pause(motion.matches));
  document.addEventListener('visibilitychange', schedule);
  // 阅读器和搜索层会把底页置为 inert，关闭后从原来的进度恢复。
  new MutationObserver(schedule).observe(root.closest('main'), { attributes: true, attributeFilter: ['inert'] });
  // 长按主入口时锁定当前故事，避免轮播在指尖落下与松开之间改变链接。
  mainLink.addEventListener('pointerdown', () => { pressing = true; schedule(); });
  const endPress = () => {
    if (!pressing) return;
    pressing = false;
    schedule();
  };
  mainLink.addEventListener('pointerup', endPress);
  mainLink.addEventListener('pointercancel', endPress);
  mainLink.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') { hovering = true; schedule(); }
  });
  mainLink.addEventListener('pointerleave', () => { hovering = pressing = false; schedule(); });
  onSwipe(root, delta => show(current + delta));
  if ('IntersectionObserver' in globalThis) {
    const observer = new IntersectionObserver(entries => {
      visible = entries.at(-1).isIntersecting;
      schedule();
    });
    observer.observe(root);
  }
  pause(paused);
  show(0);
  return value => {
    active = value;
    if (!active) hovering = pressing = false;
    schedule();
  };
}

function bindFeatures(root) {
  const track = root.querySelector('#carTrack');
  const cards = track.querySelectorAll('[data-news]');
  const count = cards.length;
  const half = Math.floor(count / 2);
  let current = 0;
  if (!count) { root.hidden = true; return; }
  if (count === 1) root.querySelector('.car-nav').hidden = true;

  function move(step) {
    current = (current + step + count) % count;
    cards.forEach((card, i) => {
      // 相对位次让首尾相接，避免克隆文章链接或测量隐藏页面。
      const position = (i - current + count + half) % count - half;
      card.dataset.position = String(position);
      card.tabIndex = position ? -1 : 0;
    });
    root.querySelector('.car-count').textContent = `${twoDigits(current + 1)} / ${twoDigits(count)}`;
    if (step) root.querySelector('.car-status').textContent = NEWS[current].title;
  }

  root.querySelector('#carPrev').addEventListener('click', () => move(-1));
  root.querySelector('#carNext').addEventListener('click', () => move(1));
  track.addEventListener('keydown', event => {
    if (event.key === ' ') {
      event.preventDefault();
      event.target.closest('a')?.click();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
      cards[current].focus({ preventScroll: true });
    }
  });
  onSwipe(track.parentElement, move);
  move(0);
}

let activateHero;
export function initHome(main) {
  if (activateHero) return;
  main.innerHTML = hero() + happening() + updates() + lanes() + flagship() + features() + weekly() + labs() + store()
    + '<section class="gal home-profile wrap"><p class="eyebrow2 home-kicker profile-kicker">持续输出 · 五姓故事</p><div class="matrix"></div><a class="home-more" href="#/join">加入共创</a></section>';
  const now = main.querySelector('.home-now');
  const meetCard = now.querySelector('[data-now="meet"]');
  const aiCard = now.querySelector('[data-now="ai"]');
  const goodsCard = now.querySelector('[data-now="goods"]');
  const refreshAiCard = () => refreshAi(aiCard);
  window.addEventListener('hlgdw:reading', refreshReading);
  window.addEventListener('hlgdw:saves', refreshAiCard);
  window.addEventListener('hlgdw:ranks', refreshAiCard);
  loadShelf(main.querySelector('.home-shelf'));
  refreshMeet(meetCard);
  refreshAi(aiCard);
  goodsCard.addEventListener('click', event => {
    if (!event.target.closest('[data-goods-retry]')) return;
    goodsFocus = true;
    loadGoods(main);
  });
  // 只在首页可见且标签页在前台时更新倒计时，避免在其他页面空转写 DOM。
  const tickMeet = () => { if (!document.hidden && !main.hidden) refreshMeet(meetCard); };
  setInterval(tickMeet, 30000);
  document.addEventListener('visibilitychange', tickMeet);
  loadGoods(main);
  activateHero = bindHero(main.querySelector('#home'));
  bindFeatures(main.querySelector('.home-features'));
  main.querySelectorAll('.home-weekly [data-to]').forEach(button => {
    button.addEventListener('click', () => navigateTo(button.dataset.to));
  });
  mountProfile(main.querySelector('.matrix'));
}

export function setHomeActive(active) {
  activateHero?.(active);
  if (active) {
    refreshReading();
    refreshAi();
    refreshMeet();
  }
}
