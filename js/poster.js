import { syncLayers, toast } from './utils.js';

const SITE = 'https://hlgdw.pages.dev/';
const LEFT = 72, RIGHT = 1008, WIDTH = RIGHT - LEFT;
const WHITE = '#f5f5f7', SILVER = '#b9b9bf', GOLD = '#ffb300';
const RIBBON = ['#ff485e', '#ff842d', GOLD, '#20c8b6', '#469fff'];
let request = 0;
let trigger = null;

function shareLink(input) {
  // 预览站和本机生成的二维码也只指向主站，保留文章与比赛参数。
  let hash;
  try { hash = new URL(input || location.hash, SITE).hash; } catch { hash = ''; }
  if (!/^#\/[a-z\d_-]/i.test(hash) || hash.length > 400) hash = '#/home';
  const slug = hash.slice(2).replace(/[^a-z\d_-]+/gi, '-').slice(0, 80).replace(/-+$/, '');
  return { url: SITE + hash, filename: 'hlgdw-' + (slug || 'poster') + '.png' };
}

function font(ctx, size, weight = 400, color = WHITE) {
  ctx.font = weight + ' ' + size + 'px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = color;
}

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function ellipsis(ctx, text, width) {
  const chars = [...text.trimEnd()];
  while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
  return chars.join('') + '…';
}

// 中英文混排时把小数、英文词、引号和句末标点留在同一行。
function lines(ctx, value, width, limit) {
  const tokens = clean(value).match(/[（「『《【“‘]*(?:[a-z\d]+(?:[./+-][a-z\d]+)*|.)[，。！？；：、…）」』》】”’％%,.!?]*/giu) || [];
  const rows = [];
  let line = '';
  for (const token of tokens) {
    if (ctx.measureText(line + token).width <= width) {
      line = (line + token).trimStart();
    } else {
      if (rows.length + 1 === limit) return [...rows, ellipsis(ctx, line || token, width)];
      if (line.trim()) rows.push(line.trimEnd());
      line = token.trimStart();
    }
    if (ctx.measureText(line).width > width) return [...rows, ellipsis(ctx, line, width)];
  }
  if (line) rows.push(line.trimEnd());
  return rows;
}

function text(ctx, value, x, y, width = WIDTH, height = 0, limit = 1) {
  for (const line of lines(ctx, value, width, limit)) {
    ctx.fillText(line, x, y);
    y += height;
  }
}

function rule(ctx, y) {
  ctx.fillStyle = '#38383d';
  ctx.fillRect(LEFT, y, WIDTH, 2);
}

function article(ctx, { title, lead }) {
  font(ctx, 74, 800);
  let rows = lines(ctx, title, WIDTH, 3);
  // 优先按分句换行，标题没有合适的停顿时再均衡各行宽度。
  const phrases = clean(title).split(/(?<=[：，])/u).map(part => part.trim());
  if (phrases.length === rows.length && phrases.every(part => ctx.measureText(part).width <= WIDTH)) {
    rows = phrases;
  } else if (rows.length > 1 && !rows.at(-1).endsWith('…')) {
    for (let width = WIDTH - 28; width > WIDTH * .54; width -= 28) {
      const next = lines(ctx, title, width, rows.length);
      if (next.at(-1).endsWith('…')) break;
      rows = next;
    }
  }
  let y = 394;
  for (const row of rows) {
    ctx.fillText(row, LEFT, y);
    y += 104;
  }
  ctx.fillStyle = GOLD;
  ctx.fillRect(LEFT, y - 37, 80, 6);
  font(ctx, 42, 400, '#dddde1');
  text(ctx, lead, LEFT, y + 55, WIDTH, 66, 6);
}

function ranking(ctx, models) {
  models.forEach((model, i) => {
    const y = 485 + i * 132;
    const color = RIBBON[i];
    font(ctx, 44, 700, color);
    ctx.fillText(String(model.rank ?? i + 1).padStart(2, '0'), LEFT, y);
    font(ctx, 40, 700);
    text(ctx, model.name, 168, y, 660);
    font(ctx, 30, 400, SILVER);
    text(ctx, [model.provider, model.license].filter(Boolean).join(' · '), 168, y + 47, 666);
    font(ctx, 44, 700);
    ctx.textAlign = 'right';
    text(ctx, model.score, RIGHT, y, 160);
    ctx.textAlign = 'left';
    rule(ctx, y + 78);
    const fraction = model.score / models[0].score;
    if (Number.isFinite(fraction)) {
      ctx.fillStyle = color;
      ctx.fillRect(LEFT, y + 77, Math.round(WIDTH * Math.max(0, Math.min(1, fraction))), 4);
    }
  });
}

function notes(ctx, items) {
  const description = [];
  function group(verdict, count, y, color) {
    font(ctx, 36, 700, color);
    ctx.fillText(verdict, LEFT, y);
    const selected = items.filter(item => item.verdict === verdict).slice(0, count);
    description.push(verdict + ' ' + selected.map(item => item.name).join('、'));
    selected.forEach((item, i) => {
      const baseline = y + 60 + i * 92;
      font(ctx, 36, 700);
      text(ctx, item.name, LEFT, baseline);
      font(ctx, 30, 400, SILVER);
      text(ctx, item.verdictText, LEFT, baseline + 41);
    });
  }
  group('强烈推荐', 3, 463, '#46d795');
  rule(ctx, 795);
  group('直接劝退', 2, 858, '#ff6b72');
  font(ctx, 28, 400, SILVER);
  ctx.textAlign = 'right';
  text(ctx, '亲测 ' + items.length + ' 款工具', RIGHT, 461, 420);
  ctx.textAlign = 'left';
  return description.join('。');
}

function raceResult(ctx, race, lead, url) {
  const time = clean(race.time).replace(/\s*(?:秒|s)$/i, '');
  const split = new URLSearchParams(url.split('?')[1]).get('moment') === 'split';
  const label = split ? '60 米处差距' : '冲线差距';
  font(ctx, 212, 800, GOLD);
  ctx.fillText(time, LEFT - 8, 609, 754);
  const width = Math.min(754, ctx.measureText(time).width);
  font(ctx, 58, 700);
  ctx.fillText('秒', LEFT + width + 22, 602);
  rule(ctx, 684);
  font(ctx, 35, 500, SILVER);
  ctx.fillText(label, LEFT, 776);
  font(ctx, 52, 700);
  ctx.textAlign = 'right';
  text(ctx, race.gap, RIGHT, 777, 715);
  ctx.textAlign = 'left';
  font(ctx, 42, 600);
  text(ctx, race.summary, LEFT, 877, WIDTH, 58, 2);
  font(ctx, 32, 400, SILVER);
  text(ctx, lead, LEFT, 1012, WIDTH, 48, 2);
  return [time + ' 秒', label, race.gap, race.summary, lead].filter(Boolean).join(' ');
}

function drawQR(ctx, qrcode, url) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  // 每个码元占整数个像素，四边至少留出 4 个码元的白边。
  const n = qr.getModuleCount();
  const side = 224;
  const cell = Math.floor(side / (n + 8));
  const margin = Math.floor((side - n * cell) / 2);
  const x = RIGHT - side, y = 1168;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, side, side);
  ctx.fillStyle = '#080808';
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(x + margin + col * cell, y + margin + row * cell, cell, cell);
    }
  }
}

function compose(data, logo, qrcode, url) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (logo) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logo, LEFT - 3, 52, 280, 280 * logo.naturalHeight / logo.naturalWidth);
  } else {
    font(ctx, 58, 800);
    ctx.fillText('HLGDW', LEFT, 123);
  }
  font(ctx, 32, 500, SILVER);
  ctx.textAlign = 'right';
  text(ctx, data.date, RIGHT, 117, 560);
  ctx.textAlign = 'left';
  rule(ctx, 185);
  font(ctx, 34, 600, GOLD);
  text(ctx, data.tag || 'HLGDW', LEFT, 264);
  let action = '扫码阅读全文';
  let summary = data.lead;
  if (data.top5 || data.fieldNotes || data.race) {
    font(ctx, 65, 800);
    text(ctx, data.title, LEFT, 365);
    if (data.race) {
      summary = raceResult(ctx, data.race, data.lead, url);
      action = data.action || '扫码体验百米实验室';
    } else if (data.top5) {
      const models = data.top5.slice(0, 5);
      ranking(ctx, models);
      action = '扫码查看完整榜单';
      summary = models.map(model => model.name + ' ' + model.score).join('，');
    } else {
      summary = notes(ctx, data.fieldNotes);
      action = '扫码查看全部档案';
    }
  } else {
    article(ctx, data);
  }
  rule(ctx, 1126);
  font(ctx, 46, 700);
  ctx.fillText('从跑道，到科技。', LEFT, 1240);
  font(ctx, 30, 400, SILVER);
  ctx.fillText(action + '  ·  hlgdw.pages.dev', LEFT, 1305);
  RIBBON.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(LEFT + i * 58, 1365, 58, 5);
  });
  drawQR(ctx, qrcode, url);
  const alt = [data.title, summary, action].filter(Boolean).join('。').replace(/。{2,}/g, '。');
  return { src: canvas.toDataURL('image/png'), alt };
}

export async function makePoster(data) {
  const id = ++request;
  const source = document.activeElement;
  const modal = document.getElementById('posterModal');
  try {
    const logo = new Image();
    logo.src = '/assets/hlgdw-logo-transparent.png';
    const [brand, { default: qrcode }] = await Promise.all([
      logo.decode().then(() => logo, () => null),
      import('./qr.js'),
    ]);
    if (id !== request) return;
    const { url, filename } = shareLink(data.url);
    const poster = compose(data, brand, qrcode, url);
    const preview = new Image(1080, 1440);
    preview.id = 'posterImg';
    preview.alt = poster.alt;
    preview.loading = 'eager';
    preview.src = poster.src;
    await preview.decode();
    if (id !== request) return;

    const box = modal.querySelector('.poster-box');
    const download = modal.querySelector('#posterDl');
    box.querySelector('#posterImg')?.remove();
    box.prepend(preview);
    download.href = poster.src;
    download.download = filename;
    if (!modal.classList.contains('open')) trigger = source;
    modal.classList.add('open');
    syncLayers();
    modal.scrollTop = 0;
    download.focus({ preventScroll: true });
  } catch {
    if (id === request) toast('海报生成失败，请重试');
  }
}

export function closePoster() {
  ++request;
  const modal = document.getElementById('posterModal');
  if (!modal?.classList.contains('open')) return;
  modal.classList.remove('open');
  syncLayers();
  modal.querySelector('#posterImg')?.remove();
  modal.querySelector('#posterDl').removeAttribute('href');
  if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  trigger = null;
}

export function initPoster() {
  const modal = document.getElementById('posterModal');
  modal.querySelector('#posterClose').addEventListener('click', closePoster);
  modal.addEventListener('click', event => {
    if (event.target === modal) closePoster();
  });
}
