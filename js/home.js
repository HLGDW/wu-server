import { NEWS, ARTICLES, newsHref } from './content.js';
import { esc, navigateTo, reducedMotion, activeLayer } from './utils.js';
import { mountProfile } from './profile.js';

const frames = [
  ['hero-finish', 1920, 960, '巴黎奥运会男子百米决赛冲线', '巴黎 · 百米冲线'],
  ['hero-start', 1763, 1175, '巴黎奥运会男子百米选手在起跑器上就位', '巴黎 · 起跑线'],
  ['hero-stadium', 1920, 1078, '夜幕中的国家体育场与灯光倒影', '北京 · 鸟巢'],
  ['hero-ai2', 1920, 1280, '蓝色灯光下的数据中心机柜', '数据中心'],
  ['hero-city', 1920, 1280, '黄浦江畔的陆家嘴天际线', '上海 · 陆家嘴'],
  ['city-nanjing', 1920, 1143, '秦淮河两岸的灯火与游船', '南京 · 秦淮河'],
  ['city-hangzhou', 1920, 800, '钱塘江沿岸的城市夜景', '杭州 · 钱塘江'],
];

const products = [
  ['handbook', 'AI 提示词与 Agent 效率手册', '限时免费'],
  ['tee', 'Run & Build 速干 Tee', '概念打样中'],
  ['wallpaper', '五色丝带 × 跑道 4K 壁纸', '免费申请'],
  ['badge', '金属徽章与贴纸套装', '意向登记'],
];

const twoDigits = value => String(value).padStart(2, '0');

function hero() {
  return `
    <section class="chapter" id="home" aria-labelledby="homeTitle">
      <div class="carousel" id="carousel" role="group" aria-roledescription="轮播图" aria-label="赛场、科技与城市摄影">
        ${frames.map(([name, w, h, alt], i) => `
          <div class="slide${i ? '' : ' on'}" aria-hidden="${i !== 0}">
            <img src="/${name}.jpg" alt="${alt}" width="${w}" height="${h}" decoding="async"
              loading="${i ? 'lazy' : 'eager'}" fetchpriority="${i ? 'low' : 'high'}">
          </div>`).join('')}
      </div>
      <div class="hero-center wrap">
        <p class="hero-logo">HLGDW 个人工作室</p>
        <h1 class="hero-tag" id="homeTitle">从跑道，<span>到科技。</span></h1>
        <p class="hero-motto">保持视野，持续向前。</p>
        <div class="cta-row">
          <a class="btn primary solid" href="#/weekly">看本周发布</a>
          <a class="btn ghost" href="#/join">加入我们</a>
        </div>
      </div>
      <div class="hero-controls wrap">
        <div class="dots" id="dots" role="group" aria-label="选择照片">
          ${frames.map((frame, i) => `
            <button type="button" aria-label="第${i + 1}张，${frame[4]}" aria-controls="carousel"
              aria-pressed="${i === 0}" class="${i ? '' : 'on'}"></button>`).join('')}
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

function store() {
  return `
    <section class="gal home-store wrap" aria-labelledby="storeTitle">
      <div class="home-heading">
        <h2 id="storeTitle">好物与实验室</h2>
        <a class="home-more" href="#/store">全部好物</a>
      </div>
      <div class="tiles">
        <div class="home-lab">
          <a class="tile tall" href="#/labs">
            <img src="/track-start.jpg" alt="短跑运动员蹬离起跑器" width="1600" height="937" loading="lazy" decoding="async">
            <div><b>未来实验室</b><span>探索工作室的实验项目</span></div>
          </a>
          <a class="home-more" href="#/track-lab">体验百米赛道模拟器</a>
        </div>
        <div class="tile-grid">
          ${products.map(([key, label, note]) => `
            <a class="tile" href="#/store/${key}">
              <img src="/assets/product-${key}.webp" width="1448" height="1086" loading="lazy" decoding="async" alt="${esc(label)}效果图">
              <div><b>${label}</b><span>${note}</span></div>
            </a>`).join('')}
        </div>
      </div>
    </section>`;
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
  const slides = root.querySelectorAll('.slide');
  const dots = root.querySelectorAll('.dots button');
  const toggle = root.querySelector('.hero-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let active = true;
  let visible = true;
  let paused = reducedMotion();
  let timer;

  function schedule() {
    clearTimeout(timer);
    if (!active || !visible || document.hidden || paused) return;
    timer = setTimeout(() => {
      if (activeLayer()) schedule();
      else show(current + 1);
    }, 4500);
  }

  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle('on', current === i);
      slide.setAttribute('aria-hidden', String(current !== i));
      dots[i].classList.toggle('on', current === i);
      dots[i].setAttribute('aria-pressed', String(current === i));
    });
    root.querySelector('.frame-counter').textContent = `${twoDigits(current + 1)} / ${twoDigits(slides.length)}`;
    root.querySelector('.frame-name').textContent = frames[current][4];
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
  return value => { active = value; schedule(); };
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
  main.innerHTML = hero() + features() + weekly() + store()
    + '<section class="gal home-profile wrap"><div class="matrix"></div></section>';
  activateHero = bindHero(main.querySelector('#home'));
  bindFeatures(main.querySelector('.home-features'));
  main.querySelectorAll('.home-weekly [data-to]').forEach(button => {
    button.addEventListener('click', () => navigateTo(button.dataset.to));
  });
  mountProfile(main.querySelector('.matrix'));
}

export function setHomeActive(active) {
  activateHero?.(active);
}
