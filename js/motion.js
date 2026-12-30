// The accent follows the edge of the photograph. Pause when the hero leaves the viewport.
const colors = ['#ff2e4d','#ff7a1a','#ffb300','#00b8a9','#1e90ff'];
const allowed = matchMedia('(min-width: 1025px) and (prefers-reduced-motion: no-preference)');
let active = false, visible = false, playing = false, canvas, frame, last = 0, target;

function draw(now) {
  frame = requestAnimationFrame(draw);
  if (now - last < 50) return;
  last = now;
  const ctx = canvas.getContext('2d');
  if (!ctx) { cancelAnimationFrame(frame); return; }
  const w = canvas.width, h = canvas.height;
  const phase = now / 5400;
  ctx.clearRect(0, 0, w, h);
  colors.forEach((color, i) => {
    const gradient = ctx.createLinearGradient(w * .45, 0, w, 0);
    gradient.addColorStop(0, color + '00');
    gradient.addColorStop(.6, color + '88');
    gradient.addColorStop(1, color);
    ctx.beginPath();
    ctx.moveTo(.4 * w, h * (1.02 + i * .018));
    ctx.bezierCurveTo(.72*w, h*(.62 + i*.052 + .065*Math.sin(phase)),
      .8*w, h*(.96 - i*.032 + .04*Math.cos(phase)), 1.04*w, h*(.55 + i*.06));
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });
}

function schedule() {
  cancelAnimationFrame(frame);
  if (active && visible && playing && allowed.matches && !document.hidden) {
    frame = requestAnimationFrame(draw);
  } else {
    release();
  }
}
export function setMotionActive(value) {
  active = value;
  schedule();
}
function release() {
  target?.style.removeProperty('translate');
  target = null;
}
export function initMotion(main) {
  const hero = main.querySelector('#home');
  if (!hero) return;
  canvas = document.createElement('canvas');
  canvas.id = 'ribbonMotion';
  canvas.setAttribute('aria-hidden','true');
  hero.append(canvas);
  // 和照片共用暂停状态。手动暂停、导航开合或离开首页都会停止绘制。
  const trackPlayback = () => {
    playing = hero.classList.contains('playing');
    schedule();
  };
  new MutationObserver(trackPlayback).observe(hero, { attributeFilter: ['class'] });
  trackPlayback();
  new ResizeObserver(() => {
    canvas.width = Math.min(1920, hero.clientWidth);
    canvas.height = Math.min(1200, hero.clientHeight);
  }).observe(hero);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(hero);
  document.addEventListener('visibilitychange', schedule);
  allowed.addEventListener('change', () => { release(); schedule(); });
  main.addEventListener('pointermove', event => {
    const btn = event.target.closest('.hero-center .btn.primary');
    if (target !== btn) release();
    if (!btn || !allowed.matches || event.pointerType !== 'mouse') return;
    target = btn;
    const r = btn.getBoundingClientRect();
    const x = (event.clientX - r.x) / r.width - .5;
    const y = (event.clientY - r.y) / r.height - .5;
    btn.style.translate = (x * 7) + 'px ' + (y * 5) + 'px';
  });
  main.addEventListener('pointerout', release);
}
