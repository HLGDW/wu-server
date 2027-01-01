// 首页仅在精细指针和允许动效的桌面环境响应鼠标，无持续绘制。
const allowed = matchMedia('(min-width: 1025px) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
let active = false, target;

export function setMotionActive(value) {
  active = value;
  if (!active) release();
}
function release() {
  target?.style.removeProperty('translate');
  target = null;
}
export function initMotion(main) {
  document.addEventListener('visibilitychange', release);
  allowed.addEventListener('change', release);
  main.addEventListener('pointermove', event => {
    const btn = event.target.closest('.hero-center .btn.primary');
    if (target !== btn) release();
    if (!active || !btn || !allowed.matches || event.pointerType !== 'mouse') return;
    target = btn;
    const r = btn.getBoundingClientRect();
    const x = (event.clientX - r.x) / r.width - .5;
    const y = (event.clientY - r.y) / r.height - .5;
    btn.style.translate = (x * 7) + 'px ' + (y * 5) + 'px';
  });
  main.addEventListener('pointerout', release);
}
