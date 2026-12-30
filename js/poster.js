import { resolveArticle } from './content.js';
import { copyText, syncLayers, toast } from './utils.js';

const SITE = 'https://hlgdw.pages.dev/';
const LEFT = 60, RIGHT = 1020, WIDTH = RIGHT - LEFT;
const WHITE = '#f5f5f7', SILVER = '#b9b9bf', GOLD = '#ffcd6c';
const BLACK = '#070708';
let share = null;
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
  ctx.fillStyle = '#3b3b3e';
  ctx.fillRect(LEFT, y, WIDTH, 2);
}

// 照片只从站内已发布素材取。文章沿用原稿封面，专题榜单和成绩使用独立场景。
function cover(data, url) {
  if (data.race) return url.includes('#/pb?') ? '/track-start.jpg' : '/hero-finish.jpg';
  if (data.top5) return url.endsWith('/arena') ? '/ai-chip.jpg' : '/hero-ai2.jpg';
  if (data.fieldNotes) return '/studio-desk.jpg';
  const article = resolveArticle(new URL(url).hash)?.article;
  return article?.img || '/hero-stadium.jpg';
}

async function loadPhoto(src) {
  const image = new Image();
  image.src = src;
  let timer;
  try {
    return await Promise.race([
      image.decode().then(() => image),
      new Promise(resolve => { timer = setTimeout(() => resolve(null), 4500); }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function masthead(ctx, logo, photo, height, date) {
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, 1080, 1440);
  ctx.imageSmoothingQuality = 'high';
  if (photo) {
    const focus = {
      '/chen-yujie.jpg': .16, '/yan-ziyi.jpg': .36, '/hero-start.jpg': .95,
      '/ai-time.jpg': .5, '/studio-desk.jpg': .78, '/hero-ai2.jpg': .66,
    }[new URL(photo.src).pathname] ?? .5;
    const scale = Math.max(1080 / photo.naturalWidth, height / photo.naturalHeight);
    const w = 1080 / scale, h = height / scale;
    ctx.drawImage(photo, (photo.naturalWidth - w) / 2, (photo.naturalHeight - h) * focus, w, h, 0, 0, 1080, height);
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(0,0,0,.82)');
    shade.addColorStop(.32, 'rgba(0,0,0,.03)');
    shade.addColorStop(.56, 'rgba(0,0,0,0)');
    shade.addColorStop(.82, 'rgba(7,7,8,.62)');
    shade.addColorStop(1, BLACK);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1080, height);
  } else {
    // 离线且未缓存照片时，改用黑底大号品牌字。
    ctx.font = 'italic 900 130px "Arial Black", Arial, sans-serif';
    ctx.fillStyle = WHITE;
    ctx.fillText('SET THE PACE.', LEFT - 5, height * .54, WIDTH);
  }
  if (logo) {
    ctx.save();
    ctx.filter = 'grayscale(1) brightness(4) contrast(1.2)';
    ctx.drawImage(logo, LEFT - 4, 43, 222, 222 * logo.naturalHeight / logo.naturalWidth);
    ctx.restore();
  } else {
    font(ctx, 54, 800);
    ctx.fillText('HLGDW', LEFT, 106);
  }
  font(ctx, 30, 600);
  ctx.textAlign = 'right';
  text(ctx, date, RIGHT, 95, 540);
  ctx.textAlign = 'left';
}

function article(ctx, { title, tag, lead }) {
  font(ctx, 31, 600);
  text(ctx, tag, LEFT, 662);
  font(ctx, 74, 800);
  // 短标题收齐，长标题优先在语义停顿处换行。
  const phrase = clean(title).split(/(?<=[：，])/u).map(part => part.trim());
  let rows = lines(ctx, title, WIDTH, 3);
  if (phrase.length >= rows.length && phrase.length <= 3 &&
      phrase.every(part => ctx.measureText(part).width <= WIDTH && part.length > 4)) {
    rows = phrase;
  } else if (rows.length > 1 && !rows.at(-1).endsWith('…')) {
    for (let width = WIDTH - 24; width > WIDTH * .54; width -= 24) {
      const next = lines(ctx, title, width, rows.length);
      if (next.at(-1).endsWith('…')) break;
      rows = next;
    }
  }
  rows.forEach((row, i) => ctx.fillText(row, LEFT - 2, 766 + i * 94));
  const y = 758 + rows.length * 94;
  font(ctx, 34, 400, SILVER);
  text(ctx, lead, LEFT, y, WIDTH, 52, Math.min(5, 6 - rows.length));
}

function ranking(ctx, models) {
  models.forEach((model, i) => {
    const y = 577 + i * 128;
    const color = i === 0 ? GOLD : WHITE;
    font(ctx, 46, 700, color);
    ctx.fillText(String(model.rank ?? i + 1).padStart(2, '0'), LEFT, y);
    font(ctx, 42, 700, color);
    text(ctx, model.name, LEFT + 96, y, 664);
    font(ctx, 29, 400, SILVER);
    text(ctx, [model.provider, model.license].filter(Boolean).join(' · '), LEFT + 96, y + 45, 680);
    font(ctx, 45, 700, color);
    ctx.textAlign = 'right';
    text(ctx, model.score, RIGHT, y, 160);
    ctx.textAlign = 'left';
    if (i < models.length - 1) rule(ctx, y + 78);
  });
}

function notes(ctx, items) {
  const description = [];
  function group(verdict, count, y, color) {
    font(ctx, 34, 700, color);
    ctx.fillText(verdict, LEFT, y);
    const selected = items.filter(item => item.verdict === verdict).slice(0, count);
    description.push(verdict + ' ' + selected.map(item => item.name).join('、'));
    selected.forEach((item, i) => {
      const baseline = y + 58 + i * 95;
      font(ctx, 39, 700);
      text(ctx, item.name, LEFT, baseline);
      font(ctx, 29, 400, SILVER);
      text(ctx, item.verdictText, LEFT, baseline + 39);
    });
  }
  group('强烈推荐', 3, 538, GOLD);
  rule(ctx, 863);
  group('直接劝退', 2, 922, '#ff826c');
  font(ctx, 28, 400, SILVER);
  ctx.textAlign = 'right';
  text(ctx, '亲测 ' + items.length + ' 款工具', RIGHT, 538, 420);
  ctx.textAlign = 'left';
  return description.join('。');
}

function raceResult(ctx, { race, lead, title, tag }, url) {
  const time = clean(race.time).replace(/\s*(?:秒|s)$/i, '');
  const split = new URLSearchParams(url.split('?')[1]).get('moment') === 'split';
  const label = split ? '60 米处差距' : '冲线差距';
  font(ctx, 32, 600);
  text(ctx, tag, LEFT, 567);
  ctx.font = 'italic 900 222px "Arial Black", Arial, sans-serif';
  const width = Math.min(796, ctx.measureText(time).width);
  ctx.fillText(time, LEFT - 10, 773, width);
  font(ctx, 56, 700);
  ctx.fillText('秒', LEFT + width + 25, 770);
  font(ctx, 59, 800, GOLD);
  text(ctx, title, LEFT, 883);
  rule(ctx, 935);
  font(ctx, 35, 500, SILVER);
  ctx.fillText(label, LEFT, 1001);
  font(ctx, 48, 700);
  ctx.textAlign = 'right';
  text(ctx, race.gap, RIGHT, 1001, 704);
  ctx.textAlign = 'left';
  font(ctx, 36, 600);
  text(ctx, race.summary, LEFT, 1062);
  font(ctx, 29, 400, SILVER);
  text(ctx, lead, LEFT, 1119, WIDTH, 43, 2);
  return [time + ' 秒', label, race.gap, race.summary, lead].filter(Boolean).join(' ');
}

function drawQR(ctx, qrcode, url) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  // 整数像素、四个码元留白。链接和海报下方的复制动作共用同一地址。
  const n = qr.getModuleCount(), side = 200;
  const cell = Math.floor(side / (n + 8));
  const margin = Math.floor((side - n * cell) / 2);
  const x = RIGHT - side, y = 1203;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, side, side);
  ctx.fillStyle = '#080808';
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(x + margin + col * cell, y + margin + row * cell, cell, cell);
    }
  }
}

function compose(data, logo, photo, qrcode, url) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  const list = data.top5 || data.fieldNotes;
  masthead(ctx, logo, photo, list ? 484 : data.race ? 699 : 778, data.date);
  let action = '扫码阅读全文';
  let summary = data.lead;
  if (list) {
    font(ctx, 30, 600, WHITE);
    text(ctx, data.tag, LEFT, 345);
    font(ctx, 74, 800);
    text(ctx, data.title, LEFT, 449);
    if (data.top5) {
      const models = data.top5.slice(0, 5);
      ranking(ctx, models);
      action = '扫码查看完整榜单';
      summary = models.map(model => model.name + ' ' + model.score).join('，');
    } else {
      summary = notes(ctx, data.fieldNotes);
      action = '扫码查看全部档案';
    }
  } else if (data.race) {
    summary = raceResult(ctx, data, url);
    action = data.action || '扫码体验百米实验室';
  } else {
    article(ctx, data);
  }
  rule(ctx, 1184);
  ctx.fillStyle = WHITE;
  ctx.font = 'italic 900 69px "Arial Black", Arial, sans-serif';
  ctx.fillText(photo ? 'SET THE PACE.' : 'HLGDW', LEFT - 2, 1296, WIDTH - 240);
  font(ctx, 29, 500, SILVER);
  text(ctx, action + '  ·  hlgdw.pages.dev', LEFT, 1362, WIDTH - 240);
  drawQR(ctx, qrcode, url);
  const alt = [data.title, summary, action].filter(Boolean).join('。').replace(/。{2,}/g, '。');
  return { src: canvas.toDataURL('image/png'), alt };
}

// 在用户点击前准备好文件，移动浏览器的分享权限只在手势同步回调中有效。
function sharingOptions(src, filename) {
  if (!navigator.canShare && !(window.ClipboardItem && navigator.clipboard?.write)) return {};
  try {
    const bytes = Uint8Array.from(atob(src.split(',')[1]), c => c.charCodeAt(0));
    const file = new File([bytes], filename, { type: 'image/png' });
    if (navigator.share && navigator.canShare?.({ files: [file] })) return { file, mode: 'share' };
    if (window.ClipboardItem && navigator.clipboard?.write) return { file, mode: 'copy' };
  } catch { /* 普通下载与复制链接始终可用。 */ }
  return {};
}

export async function makePoster(data) {
  const id = ++request;
  const source = document.activeElement;
  const modal = document.getElementById('posterModal');
  try {
    const { url, filename } = shareLink(data.url);
    const [brand, photo, { default: qrcode }] = await Promise.all([
      loadPhoto('/assets/hlgdw-logo-transparent.png'),
      loadPhoto(cover(data, url)),
      import('./qr.js'),
    ]);
    if (id !== request) return;
    const poster = compose(data, brand, photo, qrcode, url);
    const preview = new Image(1080, 1440);
    preview.id = 'posterImg';
    preview.alt = poster.alt;
    preview.loading = 'eager';
    preview.src = poster.src;
    await preview.decode();
    if (id !== request) return;

    const box = modal.querySelector('.poster-box');
    const download = modal.querySelector('#posterDl');
    const send = modal.querySelector('#posterSend');
    box.querySelector('#posterImg')?.remove();
    box.prepend(preview);
    download.href = poster.src;
    download.download = filename;
    const { file, mode } = sharingOptions(poster.src, filename);
    share = { url, mode, file, title: clean(data.title) };
    send.hidden = !mode;
    send.textContent = mode === 'share' ? '分享图片' : '复制图片';
    modal.querySelector('#posterTitle').textContent = share.title;
    modal.querySelector('#posterLink').textContent = '复制链接';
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
  share = null;
  if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  trigger = null;
}

async function sendPoster() {
  if (!share?.mode) return;
  const { file, mode, title } = share;
  try {
    if (mode === 'share') {
      await navigator.share({ title, files: [file] });
    } else {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
      if (share?.file === file) toast('图片已复制');
    }
  } catch (error) {
    if (error.name !== 'AbortError' && share?.file === file) toast('当前设备无法直接分享，可先保存图片');
  }
}

export function initPoster() {
  const modal = document.getElementById('posterModal');
  const download = modal.querySelector('#posterDl');
  const close = modal.querySelector('#posterClose');
  const hint = modal.querySelector('.hint');
  const controls = download.parentElement;
  const box = modal.querySelector('.poster-box');
  const section = document.createElement('section');
  section.className = 'poster-tools';
  const heading = document.createElement('h2');
  heading.id = 'posterTitle';
  const details = document.createElement('p');
  details.className = 'poster-meta';
  details.textContent = 'PNG   /   1080 × 1440';
  const send = document.createElement('button');
  send.id = 'posterSend';
  send.className = 'btn ghost';
  send.type = 'button';
  const link = document.createElement('button');
  link.id = 'posterLink';
  link.className = 'btn ghost';
  link.type = 'button';
  controls.className = 'poster-actions';
  controls.append(send, link);
  download.textContent = '保存图片';
  close.type = 'button';
  close.className = 'poster-close';
  close.setAttribute('aria-label', '关闭海报');
  hint.textContent = '也可长按海报保存';
  section.append(heading, details, controls, hint);
  box.append(section, close);
  send.addEventListener('click', sendPoster);
  link.addEventListener('click', () => { if (share) copyText(share.url, link); });
  close.addEventListener('click', closePoster);
  modal.addEventListener('click', event => {
    if (event.target === modal) closePoster();
  });
}
