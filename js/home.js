import { bindReaction, reactionPanel } from './reaction.js';
import { ARTICLES } from './content.js';
import { esc, reducedMotion, activeLayer, storageGet, revealPhotos } from './utils.js';
import { mountProfile } from './profile.js';
import { getResume, listSaved, localKey } from './library.js';
const getCatalogue = async options => (await import('./catalogue.js')).getCatalogue(options);
import { CALENDAR_2027 } from './data/calendar.js';
import { validateRanks } from './ranks.js';

// 主标固定，照片、说明和行动入口同步切换。
const frames = [
  {
    photo: ['hero-relay', 1920, 1280, '蓝色跑道上，运动员张开双臂迎接终点', '跑道 · 冲线'],
    action: '探索 V1',
    url: '#/v1',
  },
  {
    photo: ['hero-start', 1763, 1175, '巴黎奥运会男子百米选手在起跑器上就位', '巴黎 · 起跑线'],
    action: '看运动员档案',
    url: '#/track?tab=athletes',
  },
  {
    photo: ['hero-stadium', 1920, 1078, '夜幕中的国家体育场与灯光倒影', '北京 · 鸟巢'],
    action: '查看田径赛历',
    url: '#/track?event=5',
  },
  {
    photo: ['hero-ai2', 1920, 1280, '蓝色灯光下的数据中心机柜', '数据中心'],
    action: '挑战工程题库',
    url: '#/ai/real-test',
  },
  {
    photo: ['hero-city', 1920, 1280, '黄浦江畔的陆家嘴天际线', '上海 · 陆家嘴'],
    action: '探索城市',
    url: '#/region',
  },
];
const disciplines = ['V1   /   FINISH LINE', '100 M   /   START', 'ATHLETICS   /   STADIUM', 'AI   /   COMPUTING', 'CITY   /   SHANGHAI'];
const duration = 9000;
function frameImage(index) {
  const [name, w, h, alt] = frames[index].photo;
  if (!index) return `<picture><source media="(max-width: 1360px)" srcset="/assets/hero-lane-relay.webp">
    <img src="/hero-relay.jpg" width="1920" height="1280" alt="${esc(alt)}" fetchpriority="high" decoding="async"></picture>`;
  const preview = '/assets/hero-' + name.replace(/^hero-/, '') + '-960.webp';
  const markup = `<img src="/${name}.jpg" srcset="${preview} 960w, /${name}.jpg ${w}w"
    sizes="(max-width: 600px) 960px, 100vw" width="${w}" height="${h}" alt="${esc(alt)}"
    decoding="async" fetchpriority="${index ? 'low' : 'high'}">`;
  return `<picture><source media="(max-width:600px)" srcset="${preview}">${markup}</picture>`;
}

const twoDigits = value => String(value).padStart(2, '0');
// 第一期的发布日期在内容、文章层、周刊页与 RSS 中长期一致；内容写了 pubDate 时优先取内容。
const FIRST_ISSUE_DATE = '2026-12-28';
const dotDate = value => value.replaceAll('-', '.');

function hero() {
  const first = frames[0];
  return `
    <section class="chapter" id="home" aria-labelledby="homeTitle">
      <div class="carousel" id="carousel" role="group" aria-roledescription="轮播图" aria-label="赛场、科技与城市摄影">
        ${frames.map((_, i) => `
          <div class="slide${i ? '' : ' on'}" aria-hidden="${i !== 0}">${i ? '' : frameImage(0)}</div>`).join('')}
      </div>
      <div class="hero-center wrap" aria-live="off" aria-atomic="true">
        <p class="frame-discipline" lang="en">${disciplines[0]}</p>
        <h1 class="hero-tag" id="homeTitle" lang="en"><span>BEYOND</span> <span>THE FINISH<i>.</i></span></h1>
        <p class="home-credo">终点之外，世界才刚刚开始。</p>
        <div class="cta-row">
          <a class="btn primary" href="#/arena">进入竞技场 <span aria-hidden="true">↗</span></a>
          <a class="frame-action" href="${esc(first.url)}">${esc(first.action)}</a>
        </div>
      </div>
      <div class="finish-rule" aria-hidden="true"><span>HLGDW &nbsp; / &nbsp; V1</span></div>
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
          <p class="home-kicker" lang="en">THIS WEEK</p>
          <h2 id="nowTitle">本周精选</h2>
        </div>
        <a class="home-more" href="#/weekly">全部周刊 ↗</a>
      </header>
      <div class="now-grid">
        <article class="now-card" data-now="weekly" aria-labelledby="nowWeeklyTitle">
          <p class="now-meta"><span>每周发布</span><time datetime="${esc(issue.date)}">${esc(dotDate(issue.date))}</time></p>
          <h3 id="nowWeeklyTitle">${esc(title)}</h3>
          <p class="now-desc">${esc(intro)}</p>
          <a class="now-action" href="#/weekly/${esc(issue.key)}">阅读本期 <span aria-hidden="true">→</span></a>
        </article>
        <article class="now-card" data-now="meet" aria-labelledby="nowMeetTitle">
          <p class="now-meta"><span>下一场赛事</span><span data-meet-state>本机时间</span></p>
          <h3 id="nowMeetTitle" data-meet-name>读取赛历中…</h3>
          <p class="now-desc"><time data-meet-date></time><span class="now-sep" aria-hidden="true"> · </span><span data-meet-place></span></p>
          <p class="now-figure" data-meet-count>—</p>
          <p class="now-note">按本机本地时间估算 · 开赛时刻以官方赛程为准</p>
          <a class="now-action" data-meet-link href="#/track">看这场赛事 <span aria-hidden="true">→</span></a>
        </article>
        <article class="now-card" data-now="ai" aria-labelledby="nowAiTitle">
          <p class="now-meta"><span>模型雷达</span><span data-ai-tag>双榜对照</span></p>
          <h3 id="nowAiTitle">模型排名变化</h3>
          <p class="now-desc" data-ai-desc>关注模型，追踪名次变化。</p>
          <a class="now-action" data-ai-link href="#/ai">去看双榜 <span aria-hidden="true">→</span></a>
        </article>
        <article class="now-card" data-now="goods" aria-labelledby="nowGoodsTitle">
          <p class="now-meta"><span>好物上新</span><span data-goods-tag>读取中</span></p>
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
  let text = '关注模型，追踪名次变化。';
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
    text = '已关注 ' + followed.length + ' 个模型 · 关注模型，追踪名次变化。';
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

function startingLine() {
  return `<section id="laneNine" class="wrap" aria-labelledby="laneNineTitle">
    <div class="lane-nine-copy">
      <p lang="en">THE NINTH LANE</p>
      <h2 id="laneNineTitle">冠军冲线时，<br>你在哪？</h2>
      <div class="duel-actions">
        <a href="#/journal/features/bolt-958">读懂 9.58 秒 ↗</a>
        <a href="#/race-lab">经典第九道 ↗</a>
        <a href="#/reaction">测起跑反应 ↘</a>
      </div>
    </div>
    <form id="lanePreview" novalidate>
      <label for="homeTime">你的百米成绩</label>
      <div class="preview-input">
        <input id="homeTime" inputmode="decimal" autocomplete="off" maxlength="5" value="12.00" aria-describedby="homeEstimate"><span>秒</span>
        <button class="btn primary" type="submit">看回放 ↗</button>
      </div>
      <div class="preview-track" aria-hidden="true">
        <div><span>博尔特</span><b>9.58 s</b></div>
        <div class="my-distance"><span>你</span><b id="homeMeters"></b></div>
      </div>
      <output id="homeEstimate" for="homeTime" aria-live="polite">示例成绩 12.00 秒。输入你的用时，查看模拟身位。</output>
    </form>
  </section>`;
}

function bindPreview(main) {
  const panel = main.querySelector('#lanePreview');
  const field = panel.querySelector('input');
  const output = panel.querySelector('output');
  let model, next;
  const update = async event => {
    if (event?.type === 'submit') event.preventDefault();
    const entry = field.value;
    const turn = next = {};
    const row = panel.querySelector('.my-distance');
    try {
      model ??= await import('./race/compare.js');
      if (turn !== next) return;
      const data = model.compare(new URLSearchParams({ time: entry, vs: 'bolt' }));
      field.removeAttribute('aria-invalid');
      row.style.setProperty('--distance', data.you.positionAt(9.58) + '%');
      row.querySelector('b').textContent = data.delta > 0 ? '领先 ' + data.delta.toFixed(2) + ' s' : data.distance.toFixed(1) + ' m';
      output.textContent = (event ? '' : '示例 · ') + data.summary + '。' + data.card.note;
      if (event?.type === 'submit') location.hash = '#/arena/race?time=' + encodeURIComponent(entry.trim());
    } catch (error) {
      if (turn !== next) return;
      row.style.setProperty('--distance', '0%');
      row.querySelector('b').textContent = '—';
      field.setAttribute('aria-invalid', 'true');
      output.textContent = model ? error.message : '暂时无法读取赛道，按「看回放」重试。';
      if (event?.type === 'submit') field.focus();
    }
  };
  panel.addEventListener('submit', update);
  field.addEventListener('focus', () => field.select());
  field.addEventListener('input', update);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(row => row.isIntersecting)) {
        observer.disconnect();
        if (!model) update();
      }
    });
    observer.observe(panel);
  } else update();
}

function citySpread() {
  return `<section class="city-spread wrap" aria-labelledby="citySpreadTitle">
    <div><h2 id="citySpreadTitle">城市与跑道</h2><a class="home-more" href="#/region">探索全部城市 ↗</a></div>
    <div class="city-scenes">
      <a href="#/region/hefei"><img src="/assets/cities/hefei-md.webp" width="960" height="640" loading="lazy" alt=""><strong>HEFEI</strong><span>合肥</span></a>
      <a href="#/region/berlin"><img src="/assets/cities/berlin-md.webp" width="960" height="640" loading="lazy" alt=""><strong>BERLIN</strong><span>柏林</span></a>
      <a href="#/region/tokyo"><img src="/assets/cities/tokyo-md.webp" width="960" height="640" loading="lazy" alt=""><strong>TOKYO</strong><span>东京</span></a>
    </div>
    <div class="duel-actions"><a href="#/studio/city">制作城市海报 ↗</a><a href="#/space?tab=passport">打开我的护照 ↗</a></div>
  </section>`;
}

function lanes() {
  const sections = [
    ['ARENA', '竞技场', 'arena', 'lane-start', [['训练日', 'training'], ['赛历', 'track?tab=calendar'], ['田径频道', 'track']]],
    ['LAB', '实验室', 'lab', 'lane-ai', [['模型图鉴', 'lab/intelligence'], ['双榜', 'ai'], ['计时链路', 'lab/chrono']]],
    ['WORLD', '世界', 'world', 'city-960', [['城市指南', 'world/cities'], ['合肥', 'world?city=hefei'], ['城市护照', 'my?tab=passport']]],
    ['STUDIO', '创作', 'studio', 'lane-studio', [['海报模板', 'studio/templates'], ['好物', 'studio/collection'], ['我的作品', 'studio/works']]],
    ['JOURNAL', '期刊', 'journal', 'finish-960', [['每周发布', 'weekly'], ['专题', 'features'], ['制作手记', 'notes']]],
  ];
  return `<section class="gal home-lanes wrap" tabindex="-1" aria-label="探索工作室">
    <div class="home-heading"><h2>探索工作室</h2><a class="home-more" href="#/my">我的空间 ↗</a></div>
    <div class="lanes-grid">
      ${sections.map(([title, name, route, image, links], index) => `
        <article class="home-lane">
          <a class="lane-photo" href="#/${route}">
            <template data-photo><img src="/assets/hero-${image}.webp" alt="" decoding="async" width="800" height="640"></template>
            <h2><span lang="en">${title}</span>${name}</h2>
            <span aria-hidden="true">0${index+1} ↗</span>
          </a>
          <div class="home-lane-links">${links.map(([label, link]) => `<a href="#/${link}">${label}</a>`).join('')}</div>
        </article>`).join('')}
    </div>
  </section>`;
}

function flagship() {
  return `<section class="gal home-case wrap" aria-labelledby="caseTitle">
    <div class="case-visual">
      <img src="/assets/hero-lane-relay.webp" alt="运动员张开双臂冲过终点" loading="lazy" width="1200" height="800">
      <img src="/assets/hlgdw-logo.svg" alt="HLGDW" width="1521" height="534" loading="lazy">
    </div>
    <div class="case-story">
      <p class="home-kicker" lang="en">PERSONAL BEST</p>
      <h2 id="caseTitle">把这一次，<br>留给下一次。</h2>
      <p>记下成绩，和上一次的自己同场起跑。<br>为你的个人最好成绩做一张纪念号码布。</p>
      <div><a class="btn primary" href="#/pb">记录成绩</a><a class="home-more" href="#/bib">制作号码布 ↗</a></div>
      <a class="home-more" id="caseTraining" href="#/store/training">下载训练记录表 ↓</a>
    </div>
  </section>`;
}

function updates() {
  return `
    <aside class="home-updates wrap" aria-label="工作室动态">
      <a href="#/changelog"><span>最近更新</span><b>5.0 · 第九道</b></a>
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

function store() {
  return `
    <section class="gal home-store wrap" aria-labelledby="storeTitle">
      <div class="home-heading">
        <div>
          <p class="home-kicker" lang="en">COLLECTION</p>
          <h2 id="storeTitle">灵感好物</h2>
        </div>
        <a class="home-more" href="#/store">全部好物 ↗</a>
      </div>
      <div class="home-shelf" aria-busy="true">
        <div class="skeleton"><span class="sr-only">正在读取好物…</span></div>
      </div>
    </section>`;
}

async function loadShelf(shelf) {
  shelf.setAttribute('aria-busy', 'true');
  try {
    const items = await getCatalogue({ includeCities: false });
    const picks = ['mark-8k', 'training-pro', 'pcb-ruler', 'bib-pocket']
      .map(id => items.find(item => item.id === id))
      .filter(item => item && /^\/assets\/product-[a-z0-9-]+\.webp$/.test(item.image));
    if (!picks.length) throw new Error();
    shelf.innerHTML = picks.map(item => `
      <a class="home-product" href="#/store/${esc(item.id)}">
        <img src="${esc(item.image)}" width="1448" height="1086" loading="lazy" decoding="async" alt="${esc(item.name)}效果图">
        <div>
          <span>${esc(item.mode === 'interest' ? '概念周边' : item.cat)} · ${esc(item.price)}</span>
          <h3>${esc(item.name)}</h3>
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
    const items = await getCatalogue({ includeCities: false });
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
  let requested = 0;
  let active = true;
  let visible = true;
  let paused = reducedMotion();
  let hovering = false;
  let pressing = false;
  let timer, started, remaining = duration;
  const copy = root.querySelector('.hero-center');
  const mainLink = copy.querySelector('.frame-action');
  let preloadTimer, request = 0;
  function hydrate(i) {
    const slide = slides[i];
    if (!slide.firstElementChild) slide.innerHTML = frameImage(i);
    return slide.querySelector('img');
  }

  function schedule() {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
      remaining = Math.max(0, remaining - (performance.now() - started));
    }
    clearTimeout(preloadTimer);
    const playing = active && visible && navigator.onLine && !document.hidden && !paused && !hovering && !pressing && !activeLayer();
    root.classList.toggle('playing', playing);
    copy.setAttribute('aria-live', paused ? 'polite' : 'off');
    if (!playing || requested !== current) return;
    started = performance.now();
    // Hidden slides overlap the viewport, so loading=lazy alone fetches the entire set.
    if (!navigator.connection?.saveData) {
      preloadTimer = setTimeout(() => hydrate((current + 1) % slides.length), Math.max(0, remaining - 3000));
    }
    timer = setTimeout(() => show(current + 1), remaining);
  }

  async function show(index) {
    const next = (index + slides.length) % slides.length;
    requested = next;
    const ticket = ++request;
    if (!navigator.onLine && !slides[next].querySelector('img')) {
      const [name] = frames[next].photo;
      const small = matchMedia('(max-width:600px)').matches || innerWidth * devicePixelRatio <= 960;
      const path = small ? '/assets/' + name + '-960.webp' : '/' + name + '.jpg';
      let saved;
      try { saved = await window.caches?.match(path); } catch { /* Empty or disabled cache. */ }
      if (ticket !== request) return;
      if (!saved && !navigator.onLine) {
        requested = current;
        return;
      }
    }
    const img = hydrate(next);
    if (current !== next) {
      remaining = duration;
      clearTimeout(preloadTimer);
      clearTimeout(timer);
      timer = undefined;
      if (!img.complete) {
        try { await img.decode(); } catch { /* The global error handler supplies a fallback. */ }
        if (ticket !== request) return;
      }
      // Keep the last visible photograph on network loss or a failed decode.
      if (!img.naturalWidth) {
        slides[next].replaceChildren();
        requested = current;
        schedule();
        return;
      }
    }
    current = next;
    const frame = frames[current];
    root.querySelector('.frame-discipline').textContent = disciplines[current];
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
      dots[(target[event.key] + slides.length) % slides.length].focus({ preventScroll: true });
    });
  });
  toggle.addEventListener('click', () => pause(!paused));
  root.addEventListener('focusin', event => {
    if (event.target !== toggle && event.target.matches(':focus-visible')) pause(true);
  });
  motion.addEventListener('change', () => pause(motion.matches));
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('offline', schedule);
  window.addEventListener('online', schedule);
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
  onSwipe(root, delta => show(requested + delta));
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
    if (!active) {
      hovering = pressing = false;
      requested = current;
      request++;
    }
    schedule();
  };
}

// 首次直达首页展示一次。分享链接、历史返回和减少动态效果直接进入内容。
function showIdentity(landingPage) {
  if (!landingPage || reducedMotion() || performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
  try {
    if (sessionStorage.getItem('hlgdw25:intro:v1')) return;
    sessionStorage.setItem('hlgdw25:intro:v1', '1');
  } catch { /* 禁用存储时，每次加载最多挂载一次首页。 */ }
  const intro = document.createElement('div');
  intro.className = 'studio-intro';
  intro.setAttribute('aria-hidden', 'true');
  intro.innerHTML = '<img src="/assets/hlgdw-logo.svg" width="1521" height="534" alt="">';
  const controller = new AbortController();
  const close = () => {
    controller.abort();
    intro.remove();
  };
  for (const type of ['keydown', 'pointerdown', 'wheel', 'hashchange', 'pagehide']) {
    window.addEventListener(type, close, { signal: controller.signal, passive: true });
  }
  intro.addEventListener('animationend', event => { if (event.target === intro) close(); });
  document.body.append(intro);
  setTimeout(close, 1500);
}

let activateHero;
export function initHome(main, landingPage) {
  if (activateHero) return;
  showIdentity(landingPage);
  main.innerHTML = hero() + startingLine() + lanes() + happening() + citySpread() + reactionPanel() + flagship() + store() + updates()
    + '<section class="gal home-profile wrap"><div class="matrix"></div><a class="home-more" href="#/join">加入共创 ↗</a></section>';
  revealPhotos(main);
  bindPreview(main);
  bindReaction(main.querySelector('#reaction'));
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
