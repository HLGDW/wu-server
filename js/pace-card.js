// 画布与 JSON 共享同一份已勾选内容。不要将原始本地记录传给绘图或分享接口。
export const themes = {
  track: { title: '训练', src: '/track-start.jpg', focus: .39 },
  studio: { title: '创作', src: '/ai-desk.jpg', focus: .57 },
  city: { title: '夜色', src: '/hero-city.jpg', focus: .66 },
  black: { title: '纯黑', src: null },
  local: { title: '我的', src: null },
};
export const sizes = { portrait: [1080, 1440], wide: [1200, 630] };

export function paceChoices(records, training, saved, event) {
  const best = new Map();
  for (const { distance, cs, timing } of records) {
    if (!best.has(distance) || best.get(distance).cs > cs) best.set(distance, { distance, cs, timing });
  }
  const latest = training.reduce((last, row) => !last || row.date > last.date ? row : last, null);
  const models = saved.filter(item => item.kind === '模型').length;
  const items = { saved: saved.length - models, models };
  if (latest) {
    const { distance, sets, cs, timing } = latest;
    items.training = { distance, sets, cs, timing };
  }
  if (event) {
    const { name, startDate, endDate } = event;
    items.event = { name, startDate, endDate };
  }
  return { best, items };
}

export function paceContent({ theme, format, quote, include }, available) {
  const items = {};
  for (const key of ['pb', 'training', 'saved', 'models', 'event']) {
    if (include.includes(key) && available[key]) items[key] = available[key];
  }
  const clean = quote.replace(/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  return { theme, format, quote: Array.from(clean).slice(0, 24).join(''), items };
}

export function describeItem(key, value) {
  const seconds = () => (value.cs / 100).toFixed(2);
  const timing = value.timing === 'auto' ? '电子计时' : '手计时';
  switch (key) {
    case 'pb': return [value.distance + ' 米 PB · ' + timing, seconds(), '秒'];
    case 'training': return [value.distance + ' 米 × ' + value.sets + ' 组 · 代表用时 · ' + timing, seconds(), '秒'];
    case 'saved': return ['收藏', String(value), '项'];
    case 'models': return ['关注模型', String(value), '个'];
    case 'event': {
      const { name, startDate, endDate } = value;
      const end = startDate === endDate ? '' : '–' + endDate.slice(8);
      return [name, startDate.replaceAll('-', '.') + end, ''];
    }
  }
}

const display = 'Anton, Impact, "Arial Narrow", sans-serif';
const system = '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

export function paintPace(canvas, card, logo, photo, crop = .5) {
  const [width, height] = sizes[card.format];
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  const wide = card.format === 'wide';
  const pad = wide ? 44 : 62;
  const left = wide ? 560 : pad;
  const room = width - left - pad;
  const [main, ...rest] = Object.entries(card.items).map(([key, value]) => describeItem(key, value));
  const quoteSpace = card.quote ? (wide ? 69 : 116) : 0;
  const step = wide ? 54 : 96;
  const baseline = height - (wide ? 68 : 102) - quoteSpace - rest.length * step;
  const headline = wide ? 166 : 278;

  // 在画幅内按实测字宽缩小字号，不水平压扁文字。
  function line(value, x, y, size, max, large = false, right = false, color = '#f5f5f7') {
    const type = px => large ? '400 ' + px + 'px ' + display : '600 ' + px + 'px ' + system;
    ctx.font = type(size);
    const measured = ctx.measureText(value).width;
    if (measured > max) ctx.font = type(Math.floor(size * max / measured));
    ctx.fillStyle = color;
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(value, x, y, max);
    return ctx.measureText(value).width;
  }

  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = card.theme === 'black' ? '#000' : '#080808';
  ctx.fillRect(0, 0, width, height);
  if (photo) {
    // 横幅左侧保留动作主体，竖幅按已选行数给数字腾出空间。
    const pw = wide ? 660 : width;
    const ph = wide ? height : main ? baseline - 65 : height;
    const iw = photo.naturalWidth || photo.width, ih = photo.naturalHeight || photo.height;
    const factor = Math.max(pw / iw, ph / ih);
    const sw = pw / factor, sh = ph / factor;
    // A cover crop trims only one axis, so a single control can reframe either orientation.
    const x = card.theme === 'local' ? crop : themes[card.theme].focus;
    const y = card.theme === 'local' ? crop : .48;
    ctx.drawImage(photo, (iw - sw) * x, (ih - sh) * y,
      sw, sh, 0, 0, pw, ph);
    const shade = ctx.createLinearGradient(0, 0, 0, ph);
    shade.addColorStop(0, 'rgba(0,0,0,.82)');
    shade.addColorStop(.31, 'rgba(0,0,0,0)');
    shade.addColorStop(wide ? .7 : .42, 'rgba(0,0,0,0)');
    shade.addColorStop(.84, wide ? 'rgba(0,0,0,.32)' : 'rgba(8,8,8,.80)');
    shade.addColorStop(1, '#080808');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, pw, ph);
    if (wide) {
      const fade = ctx.createLinearGradient(390, 0, pw, 0);
      fade.addColorStop(0, 'rgba(8,8,8,0)');
      fade.addColorStop(1, '#080808');
      ctx.fillStyle = fade;
      ctx.fillRect(390, 0, pw - 390, ph);
    }
  }
  const logoWidth = wide ? 180 : 240;
  if (logo) ctx.drawImage(logo, pad, pad, logoWidth, logoWidth * logo.naturalHeight / logo.naturalWidth);
  else line('HLGDW', pad, 2 * pad, pad, logoWidth, true);

  if (!main) {
    const size = wide ? 214 : 314;
    const y = baseline - (wide ? 28 : 0);
    line('SET THE', left, y - size * .96, size, room, true);
    line('PACE.', left, y, size, room, true);
  } else {
    if (wide) line('SET THE PACE.', pad, height - pad, 48, 410, true);
    else line('SET THE PACE.', width - pad, pad + 61, 48, 570, true, true);
    const [label, number, unit] = main;
    const unitSpace = unit ? (wide ? 59 : 94) : 0;
    const start = left - 3;
    const length = line(number, start, baseline, headline, room - unitSpace, true);
    const ink = ctx.measureText(number).actualBoundingBoxAscent || headline * .85;
    line(label, left, baseline - ink - (wide ? 28 : 42), wide ? 29 : 45, room);
    if (unit) line(unit, left + length + (wide ? 14 : 22), baseline, wide ? 37 : 60, unitSpace);
    rest.forEach(([caption, stat, suffix], i) => {
      const y = baseline + (i + 1) * step;
      const width = line(stat + (suffix ? ' ' + suffix : ''), left + room, y,
        wide ? 28 : 48, room * .47, false, true);
      line(caption, left, y, wide ? 25 : 42, room - width - 24, false, false, '#c6c6cb');
    });
  }
  if (card.quote) line(card.quote, left, height - (wide ? 53 : 77), wide ? 37 : 56, room);
  canvas.setAttribute('aria-label', ['HLGDW', 'SET THE PACE.', ...[main, ...rest].filter(Boolean)
    .map(row => row.join(' ')), card.quote].filter(Boolean).join('，'));
}
