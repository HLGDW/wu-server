import { nodes } from './nodes.js';
import { land } from './land.js';

const rad = Math.PI / 180;
const tau = 2 * Math.PI;
const clamp = (n, max) => Math.min(max, Math.max(-max, n));
function vector(lat, lon) {
  const k = Math.cos(lat * rad);
  return [k * Math.sin(lon * rad), Math.sin(lat * rad), k * Math.cos(lon * rad), lon / 180, lat / 90];
}

const dots = [];
for (const [lat, n, ...spans] of land) {
  for (let i = 0; i < spans.length; i += 2) {
    for (let j = spans[i]; j < spans[i + 1]; j++) dots.push(vector(lat, (j + .5) * 360 / n - 180));
  }
}
const cities = nodes.map(city => ({ city, v: vector(city.lat, city.lon) }));
const lines = [];
for (let lat = -75; lat <= 75; lat += 15) {
  lines.push(Array.from({ length: 121 }, (_, i) => vector(lat, i * 3 - 180)));
}
for (let lon = -180; lon < 180; lon += 15) {
  lines.push(Array.from({ length: 61 }, (_, i) => vector(i * 3 - 90, lon)));
}

// Orthographic projection. The third component is depth, positive on the near side.
export function projection(lat, lon, flat = false) {
  const a = Math.sin(lat * rad), b = Math.cos(lat * rad);
  const c = Math.sin(lon * rad), d = Math.cos(lon * rad);
  if (flat) return v => [v[3], -v[4] / 2, 1];
  return v => {
    const z = c * v[0] + d * v[2];
    return [d * v[0] - c * v[2], a * z - b * v[1], a * v[1] + b * z];
  };
}

export function mountAtlas(root, current, flat, select, signal) {
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) throw new Error('Canvas unavailable');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const play = root.querySelector('[data-spin]');
  let lon = current.lon, lat = current.lat, frame = 0, playing = false;
  let pins = [], visible = true, drag, previous = 0, tween;
  const on = (el, event, fn) => el.addEventListener(event, fn, { signal });

  function draw() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, width <= 520 ? 1.5 : 2);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const r = Math.min(width, flat ? 2 * height : height) * .47;
    const project = projection(lat, lon, flat);
    ctx.setTransform(ratio, 0, 0, ratio, w / 2, h / 2);
    ctx.clearRect(-width / 2, -height / 2, width, height);
    ctx.beginPath();
    if (flat) ctx.rect(-r, -r / 2, r * 2, r);
    else ctx.arc(0, 0, r, 0, tau);
    const tint = ctx.createRadialGradient(r * .2, -r * .15, 0, 0, 0, r);
    tint.addColorStop(0, '#10253d');
    tint.addColorStop(.75, '#07111f');
    tint.addColorStop(.97, '#0a1d34');
    tint.addColorStop(1, '#16395e');
    ctx.fillStyle = tint;
    ctx.fill();
    ctx.strokeStyle = '#4272a2';
    ctx.lineWidth = .9;
    ctx.stroke();
    ctx.beginPath();
    for (const line of lines) {
      let pen = false;
      for (const v of line) {
        const [x, y, depth] = project(v);
        if (depth >= 0) {
          if (pen) ctx.lineTo(x * r, y * r);
          else ctx.moveTo(x * r, y * r);
        }
        pen = depth >= 0;
      }
    }
    ctx.strokeStyle = '#6083a64a';
    ctx.lineWidth = .65;
    ctx.stroke();

    // Small cells share one paint style. No tiles, network requests or bitmaps.
    const size = Math.max(.9, r * (flat ? .0046 : .0105));
    ctx.fillStyle = '#508bcc';
    for (const point of dots) {
      const [x, y, z] = project(point);
      if (z <= 0) continue;
      const s = size * (.6 + .4 * z);
      ctx.fillRect(x * r - s / 2, y * r - s / 2, s, s);
    }
    pins = [];
    for (const { city, v } of cities) {
      const [a, b, z] = project(v);
      if (z < 0) continue;
      const x = a * r, y = b * r;
      pins.push({ city, x: x + width / 2, y: y + height / 2 });
      ctx.beginPath();
      ctx.arc(x, y, city.guide ? 3 : 1.9, 0, tau);
      ctx.fillStyle = city.guide ? '#fff' : '#c4ddff';
      ctx.fill();
      ctx.strokeStyle = '#061529';
      ctx.stroke();
    }
    const pin = pins.find(p => p.city === current);
    if (!pin) return;
    const x = pin.x - width / 2, y = pin.y - height / 2;
    const dir = x > width * .05 ? -1 : 1;
    const rise = y > -height * .22 ? -1 : 1;
    const lx = x + dir * (width < 550 ? 37 : 62), ly = y + rise * (width < 550 ? 35 : 56);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(lx, ly);
    ctx.lineTo(lx + 12 * dir, ly);
    ctx.moveTo(x + 12, y);
    ctx.arc(x, y, 12, 0, tau);
    ctx.strokeStyle = '#d8ecff';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, tau);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = dir < 0 ? 'right' : 'left';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#07111f';
    ctx.strokeText(current.name, lx + 16 * dir, ly);
    ctx.fillText(current.name, lx + 16 * dir, ly);
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden || signal.aborted) return;
    if (tween) {
      const t = Math.min(1, Math.max(0, (now - tween.time) / 480));
      const k = 1 - (1 - t) ** 3;
      lat = tween.lat + k * tween.dy;
      lon = tween.lon + k * tween.dx;
      if (t === 1) tween = null;
    } else if (playing && previous) {
      lon += Math.min(60, now - previous) * .005;
    }
    previous = now;
    draw();
    if (playing || tween) schedule();
  }
  function schedule() {
    if (!frame && !signal.aborted && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function spin(value) {
    playing = value && !flat && !motion.matches;
    tween = null;
    previous = 0;
    play.hidden = flat || motion.matches;
    play.setAttribute('aria-pressed', String(playing));
    play.textContent = playing ? '暂停' : '自转';
    schedule();
  }
  function center(city) {
    current = city;
    spin(false);
    const dx = ((city.lon - lon) % 360 + 540) % 360 - 180;
    if (!flat && !motion.matches && visible && !document.hidden) {
      tween = { time: performance.now(), lon, lat, dx, dy: city.lat - lat };
    } else { lat = city.lat; lon = city.lon; }
    schedule();
  }
  on(play, 'click', () => spin(!playing));
  on(motion, 'change', () => center(current));
  on(document, 'visibilitychange', schedule);
  on(root, 'click', event => {
    const nudge = event.target.closest('[data-turn]');
    if (!nudge) return;
    spin(false);
    const offset = Number(nudge.dataset.turn);
    if (!offset) center(current);
    else lon += offset;
  });
  on(canvas, 'pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    spin(false);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lon, lat };
    canvas.setPointerCapture(e.pointerId);
  });
  on(canvas, 'pointercancel', () => { drag = null; });
  on(canvas, 'pointermove', e => {
    if (e.pointerId !== drag?.id || flat) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) < 5) return;
    lon = drag.lon - dx * 140 / canvas.clientWidth;
    lat = clamp(drag.lat + dy * 140 / canvas.clientWidth, 80);
    schedule();
  });
  on(canvas, 'pointerup', e => {
    if (e.pointerId !== drag?.id) return;
    const click = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5;
    drag = null;
    if (!click) return;
    const box = canvas.getBoundingClientRect();
    let nearest, best = 16;
    for (const pin of pins) {
      const dist = Math.hypot(pin.x - e.clientX + box.left, pin.y - e.clientY + box.top);
      if (dist < best) { nearest = pin.city; best = dist; }
    }
    if (nearest) select(nearest);
  });
  const resize = new ResizeObserver(schedule);
  resize.observe(canvas);
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    schedule();
  });
  observer.observe(canvas);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
  }, { once: true });
  spin(false);
  return center;
}
