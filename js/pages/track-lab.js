// 各点均为发令后累计秒数。出处与测量方法见下方来源区，终点统一用公布成绩。
const SU_60 = 6.279;
const SU_END = 9.83;
const BOLT_END = 9.58;
const DEFAULT_TIME = 12;

export function parseRaceTime(value) {
  const raw = String(value ?? '').trim().replace(',', '.');
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(raw)) return null;
  const time = Number(raw);
  return time >= 5 && time <= 60 ? time : null;
}

// 分段单调三次 Hermite 插值。中间点斜率取相邻区间斜率的加权调和平均。
// 反应结束前静止，起步处速度为 0。终点采用末段平均速度，越线后固定为 100 米。
function makeCurve(times, spacing) {
  const h = times.slice(1).map((t, i) => t - times[i]);
  const s = h.map(dt => spacing / dt);
  const v = times.map((_, i) => {
    if (i === 0) return 0;
    if (i === h.length) return s[i - 1];
    const left = 2 * h[i] + h[i - 1];
    const right = 2 * h[i - 1] + h[i];
    return (left + right) / (left / s[i - 1] + right / s[i]);
  });
  return t => {
    if (t <= times[0]) return 0;
    if (t >= times[times.length - 1]) return 100;
    const i = times.findIndex(end => end > t) - 1;
    const u = (t - times[i]) / h[i];
    return spacing * (i + u * u * (3 - 2 * u))
      + h[i] * u * (1 - u) * ((1 - u) * v[i] - u * v[i + 1]);
  };
}

export const suDistance = makeCurve(
  [0.142, 1.652, 2.738, 3.674, 4.554, 5.416, SU_60, 7.153, 8.047, 8.955, SU_END], 10
);
export const boltDistance = makeCurve([0.146, 2.88, 4.64, 6.31, 7.92, BOLT_END], 20);

export function createRace(time) {
  const finish = parseRaceTime(time);
  if (finish == null) throw new RangeError('请输入 5.00 至 60.00 秒的百米用时。');
  const personal = t => t >= finish ? 100 : suDistance(t / finish * SU_END);
  const compare = (at, other) => {
    const t = Math.min(at, finish);
    return { t, gap: personal(t) - other(t) };
  };
  return {
    finish, duration: Math.max(finish, SU_END), personal,
    at60: personal(SU_60) - 60,
    vsBolt: compare(BOLT_END, boltDistance),
    vsSu: compare(SU_END, suDistance)
  };
}

function gapText(gap) {
  if (Math.abs(gap) < 1e-8) return '并肩';
  const magnitude = Math.abs(gap) < 0.05 ? '不到 0.1' : '约 ' + Math.abs(gap).toFixed(1);
  return (gap > 0 ? '领先' : '落后') + magnitude + ' 米';
}

function comparison(name, gap) {
  if (Math.abs(gap) < 1e-8) return '我与' + name + '同时冲线';
  return (gap > 0 ? '我冲线时，' + name : name + '冲线时，我') + gapText(-Math.abs(gap));
}

export function raceShare(race, moment) {
  const time = race.finish.toFixed(2);
  const split = moment === 'split';
  const againstSu = moment === 'su';
  const gap = split ? race.at60 : againstSu ? race.vsSu.gap : race.vsBolt.gap;
  const summary = split
    ? '苏炳添到 60 米时，我已跑约 ' + (60 + gap).toFixed(1) + ' 米。'
    : comparison(againstSu ? '苏炳添' : '博尔特', gap) + '。';
  const key = split ? 'split' : againstSu ? 'su' : 'bolt';
  const path = '#/track-lab?time=' + time + '&moment=' + key;
  return {
    url: 'https://hlgdw.pages.dev/' + path,
    tag: '百米实验室', title: race.finish < BOLT_END ? '我的百米假设' : '我的百米模拟',
    lead: '跨场次模拟，个人分段按苏炳添的百米节奏等比估算。',
    race: { time, gap: gap === 0 && !split ? '同时冲线' : gapText(gap), summary }
  };
}

function lane(id, name, time) {
  return `<div class="race-lane race-${id}">
    <div class="race-name"><strong>${name}</strong><span>${time}</span></div>
    <div class="race-track" aria-hidden="true"><div class="race-fill"></div></div>
    <div class="race-distance"></div>
  </div>`;
}

const references = `<details class="race-notes">
  <summary>数据来源与模拟方法</summary>
  <p>从发令开始计时，含起跑反应。两场比赛均为顺风 0.9 米/秒，场地和分段测量方法不同。60 米用时来自研究分段，不能当作独立 60 米比赛的官方成绩。</p>
  <p><strong>苏炳添</strong>　2021 年 8 月 1 日，东京奥运会男子百米半决赛第 3 组。反应 0.142 秒，终点 9.83 秒。10 至 90 米每 10 米采用刘嘉伟等《体育科学》2022 年第 2 期表 3 的视频拟合值，其中 30 米为 3.674 秒，60 米为 6.279 秒。终点取公布成绩，舍去论文拟合值 9.826 秒。</p>
  <div><a href="https://worldathletics.org/download/competition?filename=AT-100-M-sf----.RS6.pdf&amp;path=%5Cpdf%5C7132391%5C&amp;updatedOn=08%2F01%2F2021+10%3A42%3A02&amp;urlslug=100-metres-Official+Results#page=1" rel="noopener noreferrer" target="_blank">东京官方成绩单</a>
  <a href="https://tykx.xml-journal.net/cn/article/pdf/preview/10.16469/j.css.202202007.pdf#page=4" rel="noopener noreferrer" target="_blank">《东京奥运会苏炳添 100 m 跑的研究和启示》</a></div>
  <p><strong>博尔特</strong>　2009 年 8 月 16 日，柏林世锦赛男子百米决赛。反应 0.146 秒，终点 9.58 秒。20、40、60、80 米采用世界田联收录的生物力学研究表 4 的视频分析值，依次为 2.88、4.64、6.31、7.92 秒。该研究表 A 的激光测量值为 60 米 6.29 秒，模拟统一使用表 4 的视频分段。</p>
  <div><a href="https://worldathletics.org/download/competition?filename=AT-100-M-F--1--.RS1.pdf&amp;path=%5Cpdf%5C3658%5C&amp;updatedOn=11%2F09%2F2012+12%3A59%3A40&amp;urlslug=100-metres-Official+Results#page=1" rel="noopener noreferrer" target="_blank">柏林官方成绩单</a>
  <a href="https://worldathletics.org/download/downloadnsa?filename=31514203-6724-455e-906c-ef931384c656.pdf&amp;urlslug=biomechanical-analysis-of-the-sprint-and-hurd#page=5" rel="noopener noreferrer" target="_blank">柏林世锦赛生物力学研究 · 表 4</a></div>
  <p><strong>你的模拟</strong>　用单调三次插值连接各计时点。你的各段时间按输入成绩与 9.83 秒的比值等比缩放，含起跑反应。仅凭总成绩无法还原个人加速过程，距离只作估算。终点差距取两人中较快一方冲线时的距离差。</p>
</details>`;

const view = `<section class="race-lab" aria-labelledby="race-title">
  <header class="race-header">
    <div>
      <div class="race-heading">
        <h1 id="race-title">百米实验室</h1>
        <button class="save-item" type="button" data-save="#/track-lab" data-kind="工具" data-title="百米实验室">收藏</button>
      </div>
      <p>输入百米用时，和苏炳添、博尔特同场起跑。</p><a class="btn ghost" href="#/race-lab">去第九道，加入反应时与分段 ↗</a>
    </div>
    <form class="race-form" novalidate>
      <label for="raceTime">我的百米用时</label>
      <div class="race-entry">
        <div><input id="raceTime" type="text" inputmode="decimal" autocomplete="off" aria-describedby="race-help" required><span>秒</span></div>
        <button class="btn primary" type="submit">开始对比</button>
      </div>
      <p id="race-help" role="status"></p>
    </form>
  </header>

  <section class="race-stage" aria-label="百米模拟计时">
    <div class="race-top">
      <div class="race-clock"><span id="raceClock">0.000</span><span>秒</span></div>
      <div class="race-caption"><strong></strong><span>个人分段按苏炳添的节奏估算</span></div>
    </div>
    <div class="race-grid">
      <div class="race-ruler" aria-hidden="true"><div><span>0</span><span>20</span><span>40</span><span>60</span><span>80</span><span>100 m</span></div></div>
      ${lane('me', '我的模拟', '')}
      ${lane('su', '苏炳添', '东京 · 9.83 秒')}
      ${lane('bolt', '博尔特', '柏林 · 9.58 秒')}
    </div>
    <div class="race-seek">
      <input id="raceSeek" type="range" min="0" step="0.001" aria-label="调整模拟时间，单位秒">
      <span></span>
    </div>
    <div class="race-controls">
      <button type="button" class="race-play">播放</button>
      <button type="button" class="race-replay">回放</button>
      <div role="group" aria-label="播放速度" class="race-speeds">
        <button type="button" data-speed="0.25" aria-pressed="false">0.25×</button>
        <button type="button" data-speed="0.5" aria-pressed="false">0.5×</button>
        <button type="button" data-speed="1" aria-pressed="true">1×</button>
      </div>
    </div>
    <span class="sr-only race-state" role="status"></span>
  </section>

  <section class="race-results" aria-labelledby="race-key-title">
    <h2 id="race-key-title">关键时刻</h2>
    <p class="race-highlight">把两场比赛的发令时刻对齐，苏炳添跑到 60 米时，估算领先博尔特 <strong>约 ${(60 - boltDistance(SU_60)).toFixed(1)} 米</strong>。</p>
    <div class="race-moments" role="group" aria-label="查看并选择分享时刻">
      <button type="button" data-moment="split"><span>苏炳添到 60 米</span><strong></strong></button>
      <button type="button" data-moment="bolt"><span>与博尔特比终点</span><strong></strong></button>
      <button type="button" data-moment="su"><span>与苏炳添比终点</span><strong></strong></button>
    </div>
    <div class="race-share">
      <p role="status"></p>
      <div>
        <button class="btn ghost" type="button" id="raceCopy">复制链接</button>
        <button class="btn ghost" type="button" id="racePoster">生成海报</button>
      </div>
    </div>
  </section>
  <nav class="race-next" aria-label="更多田径应用">
    <a href="#/pb">对比个人成绩</a><a href="#/bib">制作号码布</a><a href="#/tools?tool=gap">计算冲线差距</a>
  </nav>
  ${references}
</section>`;

export default function render(page, { params = new URLSearchParams(), signal }) {
  page.innerHTML = view;
  const $ = selector => page.querySelector(selector);
  const input = $('#raceTime');
  const hint = $('#race-help');
  const form = $('.race-form');
  const seek = $('#raceSeek');
  const play = $('.race-play');
  const replay = $('.race-replay');
  const status = $('.race-state');
  const clock = $('#raceClock');
  const caption = $('.race-caption strong');
  const moments = [...page.querySelectorAll('[data-moment]')];
  const speeds = [...page.querySelectorAll('[data-speed]')];
  const lanes = [...page.querySelectorAll('.race-lane')].map(el => ({
    fill: el.querySelector('.race-fill'),
    distance: el.querySelector('.race-distance')
  }));
  const share = $('.race-share p');
  const copy = $('#raceCopy');
  const poster = $('#racePoster');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const requested = parseRaceTime(params.get('time'));
  const setMotionLabel = () => {
    form.querySelector('button').textContent = motion.matches ? '查看对比' : '开始对比';
  };
  setMotionLabel();
  let race = createRace(requested ?? DEFAULT_TIME);
  let moment = ['su', 'bolt', 'split'].includes(params.get('moment')) ? params.get('moment') : 'split';
  let elapsed = 0;
  let speed = 1;
  let frame = null;
  let then = 0;

  function paint(t) {
    elapsed = Math.min(race.duration, Math.max(0, t));
    clock.textContent = elapsed.toFixed(3);
    seek.value = clock.textContent;
    seek.setAttribute('aria-valuetext', clock.textContent + ' 秒');
    const positions = [race.personal(elapsed), suDistance(elapsed), boltDistance(elapsed)];
    lanes.forEach(({ fill, distance }, i) => {
      const meters = positions[i];
      fill.style.width = meters + '%';
      distance.textContent = meters === 100 ? '100.0 m' : Math.min(99.9, meters).toFixed(1) + ' m';
    });
  }

  function pause(text) {
    cancelAnimationFrame(frame);
    frame = null;
    play.textContent = (text || elapsed === 0 || elapsed === race.duration) ? '播放' : '继续';
    caption.textContent = text || (elapsed === race.duration ? '全部冲线' : '已暂停');
    status.textContent = caption.textContent + '，' + elapsed.toFixed(3) + ' 秒';
  }

  function tick(now) {
    if (signal?.aborted) return;
    const t = elapsed + Math.max(0, now - then) * speed / 1000;
    then = now;
    paint(t);
    if (elapsed >= race.duration) pause();
    else frame = requestAnimationFrame(tick);
  }

  function start(fromZero) {
    cancelAnimationFrame(frame);
    if (fromZero || elapsed === race.duration) paint(0);
    play.textContent = '暂停';
    caption.textContent = '模拟中';
    status.textContent = '开始播放，速度 ' + speed + ' 倍';
    then = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function selectMoment(key) {
    moment = key;
    moments.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.moment === key)));
    const at = key === 'split' ? SU_60 : key === 'bolt' ? race.vsBolt.t : race.vsSu.t;
    paint(at);
    pause(key === 'split' ? '苏炳添到达 60 米' : key === 'bolt' ? '与博尔特比终点' : '与苏炳添比终点');
    share.textContent = raceShare(race, key).race.summary;
  }

  function updateTime() {
    const value = parseRaceTime(input.value);
    const invalid = value === null;
    input.setAttribute('aria-invalid', String(invalid));
    for (const btn of [play, replay, copy, poster, seek, ...moments]) btn.disabled = invalid;
    if (invalid) {
      hint.textContent = '请输入 5.00–60.00 秒，最多两位小数。';
      return false;
    }
    hint.textContent = value < BOLT_END ? '快于 9.58 秒，仅作假设模拟。' : '可输入 5.00–60.00 秒，最多两位小数。';
    race = createRace(value);
    seek.max = race.duration;
    $('.race-seek span').textContent = race.duration.toFixed(2) + ' 秒';
    $('.race-me strong').textContent = value < BOLT_END ? '我的假设' : '我的模拟';
    $('.race-me .race-name span').textContent = value.toFixed(2) + ' 秒';
    for (const btn of moments) {
      btn.querySelector('strong').textContent = raceShare(race, btn.dataset.moment).race.gap;
    }
    selectMoment(moment);
    return true;
  }

  function scrub(t) {
    paint(t);
    pause(elapsed === 0 ? '发令' : undefined);
  }

  input.value = race.finish.toFixed(2);
  updateTime();
  if (params.has('time') && requested == null) hint.textContent = '链接中的成绩无效，已显示 12.00 秒示例。';
  input.addEventListener('input', () => {
    pause();
    updateTime();
  }, { signal });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!updateTime()) return input.focus();
    input.value = race.finish.toFixed(2);
    if (!motion.matches) start(true);
    else status.textContent = '减弱动态效果已启用，已显示所选关键时刻。按播放可观看过程。';
  }, { signal });

  play.addEventListener('click', () => frame === null ? start(false) : pause(), { signal });
  replay.addEventListener('click', () => start(true), { signal });
  speeds.forEach(btn => btn.addEventListener('click', () => {
    speed = Number(btn.dataset.speed);
    speeds.forEach(b => b.setAttribute('aria-pressed', String(btn === b)));
  }, { signal }));
  moments.forEach(btn => btn.addEventListener('click', () => selectMoment(btn.dataset.moment), { signal }));
  seek.addEventListener('input', () => scrub(seek.valueAsNumber), { signal });
  seek.addEventListener('pointerdown', () => pause(), { signal });
  seek.addEventListener('keydown', e => {
    const n = e.shiftKey ? 0.01 : 0.1;
    const steps = { ArrowLeft: -n, ArrowRight: n, ArrowUp: n, ArrowDown: -n, PageUp: 1, PageDown: -1 };
    if (!Object.hasOwn(steps, e.key)) return;
    e.preventDefault();
    scrub(Math.round((elapsed + steps[e.key]) * 1000) / 1000);
  }, { signal });

  async function shareResult(button) {
    if (frame !== null) pause();
    const data = raceShare(race, moment);
    try {
      if (button === copy) {
        const { copyText } = await import('../utils.js');
        if (!signal?.aborted) await copyText(data.url, button);
      } else {
        const { makePoster } = await import('../poster.js');
        if (!signal?.aborted) await makePoster({ ...data, date: new Date().toISOString().slice(0, 10) });
      }
    } catch {
      if (!signal?.aborted) share.textContent = button === copy ? '链接复制失败，请重试。' : '海报生成失败，请重试。';
    }
  }

  copy.addEventListener('click', () => shareResult(copy), { signal });
  poster.addEventListener('click', () => shareResult(poster), { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && frame !== null) pause();
  }, { signal });
  motion.addEventListener('change', () => {
    setMotionLabel();
    if (motion.matches && frame !== null) pause();
  }, { signal });
  signal?.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true });
}
