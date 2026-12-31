import { activeLayer, reducedMotion } from '../utils.js';
import { readStore, saveView } from './storage.js';

const lanes = [5, 4, 6], inks = ['#f2c230', '#f6f7fb', '#49caba'];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function draw(ctx, w, h, view, metres) {
  // A timing diagram, not a reconstruction of the athlete's body or camera footage.
  // The same metre coordinates feed all three projections.
  const first = view === 'first', side = view === 'photo';
  const front = Math.max(...metres), back = Math.min(...metres);
  const near = Math.max(0, back - 3);
  const left = Math.max(0, Math.min(back - 6, front - 28));
  function point(m, lane) {
    const z = lane - 4.9;
    if (side) return [w * (.07 + .84 * (m - left) / Math.max(28, front - left)), h * (.51 + z * .213)];
    if (first) {
      const depth = (m - near) / (104 - near);
      const scale = 1 / (1 + depth * 3.8);
      return [w * (.5 + (lane - 5) * .235 * scale), h * (.08 + .81 * scale)];
    }
    const u = m / 100, k = 1 / (1.5 - .5 * u);
    return [w * (.085 + .731 * u * k - z * .056 * k),
      h * (.34 + .23 * u * k + z * .172 * k)];
  }
  function path(points, color, width) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    if (width) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
    else { ctx.closePath(); ctx.fillStyle = color; ctx.fill(); }
  }
  function field(a, b, c, d, color) {
    path([point(a, c), point(b, c), point(b, d), point(a, d)], color);
  }
  const start = first ? near - (104 - near) * .06 : -80;
  ctx.clearRect(0, 0, w, h);
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#0b0b0d');
  gradient.addColorStop(.56, '#1c1c21');
  gradient.addColorStop(1, '#09090a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  field(start, 148, 4.5, 5.5, '#f2c23016');
  for (let l = .5; l <= 9.5; l++) {
    const active = l === 4.5 || l === 5.5;
    path([point(start, l), point(148, l)], active ? '#f2c230b5' : '#ffffff45', active ? 1.6 : 1);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 ' + (w < 480 ? 10 : 12) + 'px ui-monospace, monospace';
  const limit = first ? Math.max(0, Math.ceil(start)) : side ? Math.floor(left) : 0;
  let last = [-100, -100];
  for (let m = limit; m <= 100; m++) {
    if (m % 10 === 0 || (side && m % 5 === 0)) {
      path([point(m, .5), point(m, 9.5)], m === 100 ? '#fff' : '#ffffff27', m === 100 ? 3 : 1);
      const [x, y] = point(m, first ? 3.05 : 3.18);
      const label = first ? m < 100 && Math.hypot(x - last[0], y - last[1]) > 34
        : side ? Math.hypot(x - last[0], y - last[1]) > 32 : w >= 580 || m % 20 === 0;
      if (label) {
        ctx.fillStyle = '#c9c9d1';
        ctx.fillText(m === 100 ? '100 M' : String(m), m === 100 && !side ? x - 12 : x, m === 100 && !side ? y - 8 : y);
        last = [x, y];
      }
    } else if (!first) {
      path([point(m, 3.5), point(m, 3.5 - (m % 5 === 0 ? .18 : .08))], '#ffffff60', 1);
    }
  }
  if (first) {
    ctx.fillStyle = '#fff';
    ctx.fillText('100 M', w * .5, Math.max(14, point(100, 5)[1] - 16));
  }
  // Lane bands are proportional to distance. The narrow stripe is the current split.
  metres.forEach((d, i) => {
    const l = lanes[i], ink = inks[i], p = point(d, l);
    const t = Math.max(first ? start : 0, d - 22);
    const trail = ctx.createLinearGradient(...point(t, l), ...p);
    trail.addColorStop(0, ink + '00');
    trail.addColorStop(1, ink + '91');
    field(t, d, l - .39, l + .39, trail);
    path([point(d, l - .46), point(d, l + .46)], ink, 4);
    if (first) return;
    const padding = w > 475 ? 28 : 19;
    const x = clamp(p[0] + (side ? padding : padding * .94), 16, w - 16), y = p[1] + (side ? 0 : 3);
    ctx.fillStyle = ink;
    ctx.font = (w > 475 ? '24px' : '18px') + ' Anton, sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111114';
    ctx.strokeText('0' + l, x, y);
    ctx.fillText('0' + l, x, y);
  });
}

export function mountTrack(root, race, signal) {
  const $ = selector => root.querySelector(selector);
  const canvas = $('canvas'), context = canvas.getContext('2d');
  const slider = $('.ar-scrub'), play = $('.ar-play'), speed = $('.ar-speed');
  const people = [race.you, race.opponent, race.extra].filter(Boolean);
  const outputs = [...root.querySelectorAll('.ar-pos')];
  const bars = [...root.querySelectorAll('.ar-distance i')];
  const views = [...root.querySelectorAll('[data-angle]')];
  const stamp = $('.ar-clock'), gap = $('.ar-gap');
  let view = readStore('settings')?.view ?? 'broadcast';
  let t = race.freeze, frame = 0, last = 0, width = 0, height = 0;
  let light = reducedMotion(), frames = 0, total = 0;
  slider.max = race.duration.toFixed(3);
  function paint() {
    const metres = people.map(p => p.positionAt(t));
    if (context && width && height) draw(context, width, height, view, metres);
    for (const [i, m] of metres.entries()) {
      outputs[i].textContent = m.toFixed(1) + ' m';
      bars[i].style.transform = 'scaleX(' + m / 100 + ')';
    }
    const gapM = metres[0] - metres[1];
    gap.textContent = Math.abs(gapM) < .05 ? '并肩' : (gapM > 0 ? '领先 ' : '落后 ') + Math.abs(gapM).toFixed(1) + ' m';
    stamp.textContent = t.toFixed(3);
    slider.value = t.toFixed(3);
    slider.setAttribute('aria-valuetext', t.toFixed(3) + ' 秒');
  }
  function layout() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (context && width && height) {
      const ratio = Math.min(devicePixelRatio || 1, light ? 1.25 : 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    paint();
  }
  function pause() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = t >= race.duration ? '重播' : '播放';
  }
  function seek(time) {
    t = clamp(time, 0, race.duration);
    pause();
    paint();
  }
  function tick(now) {
    if (signal.aborted || document.hidden) return pause();
    const dt = Math.max(0, now - last);
    last = now;
    t = Math.min(race.duration, t + dt / 1000 * +speed.value);
    if (!light && ++frames <= 30) {
      total += dt;
      if (frames === 30 && total / frames > 28) {
        light = true;
        layout();
        $('.ar-light').hidden = false;
      }
    }
    paint();
    if (t >= race.duration) pause();
    else frame = requestAnimationFrame(tick);
  }
  function start(replay = false) {
    if (frame && !replay) return pause();
    pause();
    if (replay || t >= race.duration) t = 0;
    play.textContent = '暂停';
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function select(angle) {
    view = angle;
    views.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.angle === angle)));
    paint();
  }
  if (!context) {
    canvas.hidden = true;
    $('.ar-angles').hidden = true;
  }
  select(view);
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(canvas);
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal });
  listen(document, 'visibilitychange', () => { if (document.hidden) pause(); });
  listen(matchMedia('(prefers-reduced-motion: reduce)'), 'change', event => {
    if (event.matches) { pause(); light = true; layout(); }
  });
  listen(slider, 'input', () => seek(+slider.value));
  listen(slider, 'keydown', event => {
    if (activeLayer() || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    seek(t + (event.shiftKey ? .01 : .05) * (event.key === 'ArrowLeft' ? -1 : 1));
  });
  listen(play, 'click', () => start());
  listen($('.ar-replay'), 'click', () => start(true));
  listen($('.ar-freeze'), 'click', () => seek(race.freeze));
  views.forEach(button => listen(button, 'click', () => {
    select(button.dataset.angle);
    saveView(view);
  }));
  signal.addEventListener('abort', () => { pause(); observer.disconnect(); }, { once: true });
  if (document.fonts) document.fonts.ready.then(() => { if (!signal.aborted) paint(); });
  return { seek, replay: () => start(true) };
}
