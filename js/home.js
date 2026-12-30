import { NEWS, ARTICLES, newsHref } from './content.js';
import { esc, navigateTo, reducedMotion, activeLayer } from './utils.js';
import { mountProfile } from './profile.js';
import { getResume } from './library.js';
import { getCatalogue } from './catalogue.js';

// 每幅照片和对应的文案、站内入口一起维护，调整顺序时保持对应关系。
const frames = [
  {
    photo: ['hero-finish', 1920, 960, '巴黎奥运会男子百米决赛冲线', '巴黎 · 百米冲线'],
    story: ['从跑道，', '到科技。', '保持视野，持续向前。', '看本周发布', '#/weekly'],
  },
  {
    photo: ['hero-start', 1763, 1175, '巴黎奥运会男子百米选手在起跑器上就位', '巴黎 · 起跑线'],
    story: ['冲线时，', '差几米？', '输入你的百米成绩，回看冲线瞬间。', '模拟一场比赛', '#/track-lab'],
  },
  {
    photo: ['hero-stadium', 1920, 1078, '夜幕中的国家体育场与灯光倒影', '北京 · 鸟巢'],
    story: ['下一站，', '北京。', '把鸟巢的比赛日加入你的日历。', '查看田径赛历', '#/track?event=5'],
  },
  {
    photo: ['hero-ai2', 1920, 1280, '蓝色灯光下的数据中心机柜', '数据中心'],
    story: ['选模型，', '看用途。', '写代码、读论文，按你的任务找模型。', '挑选 AI 模型', '#/ai-assistant'],
  },
  {
    photo: ['hero-city', 1920, 1280, '黄浦江畔的陆家嘴天际线', '上海 · 陆家嘴'],
    story: ['你的城，', '你的号。', '把昵称和参赛城市印上纪念号码布。', '制作号码布', '#/bib'],
  },
  {
    photo: ['city-nanjing', 1920, 1143, '秦淮河两岸的灯火与游船', '南京 · 秦淮河'],
    story: ['入夜，', '开拍。', '从一份创作提纲，开始下一支视频。', '挑选工作流', '#/workflows'],
  },
  {
    photo: ['city-hangzhou', 1920, 800, '钱塘江沿岸的城市夜景', '杭州 · 钱塘江'],
    story: ['这一程，', '快多少？', '选两次成绩，和过去的自己再跑一场。', '记录个人最佳', '#/pb'],
  },
];
const duration = 7000;
const twoDigits = value => String(value).padStart(2, '0');

function hero() {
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
        <h1 class="hero-tag" id="homeTitle"><span></span><span></span></h1>
        <p class="hero-motto"></p>
        <div class="cta-row">
          <a class="btn primary solid" href="#/weekly"></a>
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
        <h2 id="featuresTitle">赛场特写</h2>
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
        <h2 id="picksTitle">本周精选与档案</h2>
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

function updates() {
  return `
    <aside class="home-updates wrap" aria-label="工作室动态">
      <a href="#/changelog"><span>最近更新</span><b>2.5 · 个人成绩、号码布与灵感好物</b></a>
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
        <h2 id="labsTitle">互动实验室</h2>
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
        <h2 id="storeTitle">灵感好物</h2>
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
  const lines = copy.querySelectorAll('h1 span');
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
    const [first, second, motto, action, url] = frames[current].story;
    lines[0].textContent = first;
    lines[1].textContent = second;
    copy.querySelector('.hero-motto').textContent = motto;
    mainLink.href = url;
    mainLink.textContent = action;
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
  main.innerHTML = hero() + updates() + features() + weekly() + labs() + store()
    + '<section class="gal home-profile wrap"><div class="matrix"></div><a class="home-more" href="#/join">加入共创</a></section>';
  window.addEventListener('hlgdw:reading', refreshReading);
  loadShelf(main.querySelector('.home-shelf'));
  activateHero = bindHero(main.querySelector('#home'));
  bindFeatures(main.querySelector('.home-features'));
  main.querySelectorAll('.home-weekly [data-to]').forEach(button => {
    button.addEventListener('click', () => navigateTo(button.dataset.to));
  });
  mountProfile(main.querySelector('.matrix'));
}

export function setHomeActive(active) {
  activateHero?.(active);
  if (active) refreshReading();
}
