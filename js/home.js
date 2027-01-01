import { reducedMotion, revealPhotos } from './utils.js';

const worlds = [
  ['arena', '竞技场', '跑一场自己的百米'],
  ['lab', '实验室', '做工程实验，比较 AI 模型'],
  ['world', '世界', '循着日光走过 60 座城'],
  ['studio', '创作', '制作海报，探索好物'],
  ['journal', '期刊', '读跑道上的故事'],
];

function hero() {
  return `<section id="home" aria-labelledby="homeTitle">
    <picture>
      <source media="(max-width: 1360px)" srcset="/assets/hero-lane-relay.webp">
      <img src="/hero-relay.jpg" width="1920" height="1280" alt="蓝色跑道上，运动员张开双臂迎接终点" fetchpriority="high" decoding="async">
    </picture>
    <div class="hero-center wrap">
      <p class="frame-discipline" lang="en">V1   /   FINISH LINE</p>
      <h1 class="hero-tag" id="homeTitle" lang="en"><span>BEYOND</span> <span>THE FINISH<i>.</i></span></h1>
      <p class="home-credo">终点之外，世界才刚刚开始。</p>
      <div class="cta-row">
        <a class="btn primary" href="#/arena">进入竞技场 <span aria-hidden="true">↗</span></a>
        <a class="frame-action" href="#/v1">探索 V1 <span aria-hidden="true">↗</span></a>
      </div>
    </div>
    <div class="finish-rule" aria-hidden="true"><span>HLGDW &nbsp; / &nbsp; V1</span></div>
  </section>`;
}

function directory() {
  return `<section class="home-lanes wrap" aria-labelledby="worldsTitle">
    <h2 id="worldsTitle" class="sr-only">探索五个世界</h2>
    <div class="lanes-grid">
      ${worlds.map(([route, name, description]) => `
        <a href="#/${route}" class="home-lane">
          <strong lang="en">${route.toUpperCase()}</strong>
          <b>${name}</b>
          <span>${description}</span>
          <i aria-hidden="true">↗</i>
        </a>`).join('')}
    </div>
  </section>`;
}

function issue() {
  return `<section class="home-now wrap" id="now" aria-labelledby="nowTitle">
    <div class="now-photo">
      <template data-photo><img src="/assets/hero-finish-960.webp" width="960" height="480" decoding="async" alt="百米决赛中，选手们几乎并肩冲过终点线"></template>
    </div>
    <div class="now-copy">
      <p>本期 <span lang="en">JOURNAL &nbsp; / &nbsp; 001</span></p>
      <h2 id="nowTitle">终点之外</h2>
      <p>同样是 10.01 秒，如何判定先后？</p>
      <div>
        <a href="#/journal/issues/001">翻开创刊号 <span aria-hidden="true">↗</span></a>
        <a href="#/journal">全部期刊 <span aria-hidden="true">→</span></a>
      </div>
    </div>
  </section>`;
}

// 仅在首次直达首页时进场，用户操作或切页立即收起。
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
    clearTimeout(fallback);
    controller.abort();
    intro.remove();
  };
  const fallback = setTimeout(close, 1500);
  for (const type of ['keydown', 'pointerdown', 'wheel', 'hashchange', 'pagehide']) {
    window.addEventListener(type, close, { signal: controller.signal, passive: true });
  }
  intro.addEventListener('animationend', event => { if (event.target === intro) close(); });
  document.body.append(intro);
}

export function initHome(main, landingPage) {
  if (main.childElementCount) return;
  showIdentity(landingPage);
  main.innerHTML = hero() + directory() + issue();
  revealPhotos(main);
}
