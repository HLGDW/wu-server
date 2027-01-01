import { activeLayer } from './utils.js';

export function reactionPanel() {
  return `<section id="reaction" aria-labelledby="reactionTitle">
    <div class="start-copy">
      <p class="home-kicker" lang="en">STARTING BLOCKS</p>
      <h1 id="reactionTitle">你的起跑反应<br>有多快？</h1>
      <p>点一次准备。看到 <strong lang="en">GO</strong>，立刻再点一次。<br>也可以选中计时区，按空格或回车。</p>
      <a class="home-more" href="#/track-lab">去百米实验室跑一场 ↗</a>
    </div>
    <div class="start-console">
      <button id="reactionPad" type="button" data-state="idle" aria-describedby="reactionNote">
        <span id="reactionLight" aria-hidden="true">READY</span>
        <span class="start-display" aria-live="polite" aria-atomic="true">
          <span id="reactionTime">–––</span> <small>ms</small>
          <span id="reactionPrompt">点按准备</span>
        </span>
        <span class="start-scale" aria-hidden="true"></span>
      </button>
      <div class="start-stats">
        <span>有效 <b id="reactionCount">0</b></span>
        <span>最佳 <b id="reactionBest">—</b></span>
        <span>中位数 <b id="reactionMedian">—</b></span>
        <button id="reactionReset" type="button">重置</button>
      </div>
      <p id="reactionNote">屏幕测试含设备延迟，仅供体验。统计最近 10 次有效反应，离开页面或刷新即清空。</p>
    </div>
  </section>`;
}

export function reactionStats(rounds) {
  const sorted = rounds.slice(-10).sort((a, b) => a - b);
  const n = sorted.length;
  const median = n ? Math.round((sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2) : null;
  return { count: n, best: sorted[0] ?? null, median };
}

export function bindReaction(section, lifetime) {
  const find = name => section.querySelector('#reaction' + name);
  const pad = find('Pad');
  const rounds = [];
  let timer, frame, shownAt;
  const running = () => ['waiting', 'go'].includes(pad.dataset.state);
  function display(state, light, message, value = '–––') {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    pad.dataset.state = state;
    find('Light').textContent = light;
    find('Time').textContent = value;
    find('Prompt').textContent = message;
  }
  function updateStats() {
    const { count, best, median } = reactionStats(rounds);
    find('Count').textContent = count;
    find('Best').textContent = best === null ? '—' : best + ' ms';
    find('Median').textContent = median === null ? '—' : median + ' ms';
  }
  function cancel() {
    if (running()) display('idle', 'READY', '已暂停，点按重新准备');
  }
  function available() {
    const box = pad.getBoundingClientRect();
    return !document.hidden && !activeLayer() && box.bottom > 64 && box.top < innerHeight;
  }
  function signal() {
    if (!available()) return cancel();
    display('go', 'GO', '现在点！', 'GO');
    shownAt = performance.now();
    timer = setTimeout(cancel, 5000);
  }
  function press(time) {
    if (!available()) return cancel();
    if (pad.dataset.state === 'waiting' || (pad.dataset.state === 'go' && time < shownAt)) {
      display('early', 'FALSE START', '抢跑了，点按再试一次');
    } else if (pad.dataset.state === 'go') {
      const ms = Math.round(time - shownAt);
      if (ms >= 5000) return cancel();
      if (rounds.length === 10) rounds.shift();
      rounds.push(ms);
      display('result', 'FINISH', '点按再测一次', ms);
      updateStats();
    } else {
      display('waiting', 'SET', '等待 GO 信号…');
      timer = setTimeout(() => { frame = requestAnimationFrame(signal); }, 1400 + Math.random() * 2100);
    }
  }
  // Down events measure the press itself. Screen readers may send only a click.
  const timestamp = e => e.timeStamp > 0 && e.timeStamp <= performance.now() ? e.timeStamp : performance.now();
  pad.addEventListener('pointerdown', event => {
    if (event.button === 0 && event.isPrimary) press(timestamp(event));
  });
  pad.addEventListener('pointercancel', cancel);
  pad.addEventListener('keydown', event => {
    if (![' ', 'Enter'].includes(event.key) || event.isComposing) return;
    event.preventDefault();
    if (!event.repeat) press(timestamp(event));
  });
  pad.addEventListener('click', event => { if (!event.detail) press(timestamp(event)); });
  pad.addEventListener('blur', cancel);
  find('Reset').addEventListener('click', () => {
    rounds.length = 0;
    display('idle', 'READY', '点按准备');
    updateStats();
  });
  const options = { signal: lifetime };
  window.addEventListener('blur', cancel, options);
  window.addEventListener('pagehide', cancel, options);
  document.addEventListener('visibilitychange', cancel, options);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') cancel(); }, options);
  const layer = new MutationObserver(() => {
    if (running() && !available()) cancel();
  });
  layer.observe(section.closest('#page'), { attributeFilter: ['inert', 'hidden'] });
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < 0.3) cancel();
  }, { threshold: [0, 0.3] }) : null;
  observer?.observe(pad);
  lifetime.addEventListener('abort', () => {
    cancel();
    layer.disconnect();
    observer?.disconnect();
  }, { once: true });
}

export default function render(page, { signal }) {
  page.innerHTML = reactionPanel();
  bindReaction(page.querySelector('#reaction'), signal);
}
