import { copyText, toast } from '../utils.js';

const events = ['60', '100', '200', '400', '800', '1500', '3000', '5000', '10000'];
const inks = new Map([
  ['white', ['雪白', '#f5f5f7']],
  ['gold', ['金黄', '#ffbf31']],
  ['teal', ['青绿', '#50e3d2']],
  ['red', ['珊瑚红', '#ff726f']],
]);
const sample = { name: '追风者', number: '1209', city: '合肥', event: '100', pb: '', ink: 'white', format: 'track' };
const validNumber = value => /^\d{1,6}$/.test(value);
const validPB = value => value === '' || (/^\d{1,4}(?:\.\d{1,2})?$/.test(value) && Number(value) > 0);
const clean = value => value.replace(/[\u0000-\u001f\u007f\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();

export function readLink(params) {
  const known = ['name', 'number', 'city', 'event', 'pb', 'ink', 'format'];
  const hasKnown = known.some(key => params.has(key));
  const fromPB = params.get('from') === 'pb';
  const pbIntent = fromPB || ((params.has('event') || params.has('pb')) && !params.has('name') && !params.has('number'));
  // No meaningful parameters: show the sample, but mark it so export asks first.
  if (!hasKnown && !fromPB) return { values: { ...sample }, invalid: false, mode: 'sample', isSample: true, imported: null };
  // Links from a PB record carry only the event, the mark and an optional format.
  if (pbIntent) {
    const event = params.has('event') ? clean(params.get('event')) : sample.event;
    const pb = params.has('pb') ? clean(params.get('pb')) : '';
    const format = params.has('format') ? clean(params.get('format')) : sample.format;
    if (!events.includes(event) || !validPB(pb) || !['track', 'night'].includes(format)) {
      return { values: { ...sample }, invalid: true, mode: 'sample', isSample: true, imported: null };
    }
    return {
      values: { ...sample, name: '', number: '', city: '', event, pb, ink: 'white', format },
      invalid: false,
      mode: 'pb',
      isSample: false,
      imported: { event, pb }
    };
  }
  // Existing share links stay compatible; invalid fields fall back to the sample.
  const values = { ...sample };
  const rules = {
    name: value => Boolean(value) && value.length <= 18,
    number: validNumber,
    city: value => value.length <= 16,
    event: value => events.includes(value),
    pb: validPB,
    ink: value => inks.has(value),
    format: value => ['track', 'night'].includes(value)
  };
  let invalid = false;
  for (const [key, validate] of Object.entries(rules)) {
    if (!params.has(key)) continue;
    const value = clean(params.get(key));
    if (validate(value)) values[key] = value;
    else invalid = true;
  }
  return { values, invalid, mode: invalid ? 'sample' : 'share', isSample: invalid, imported: null };
}

function loadImage(path, signal) {
  const image = new Image();
  image.src = path;
  const cancel = () => image.removeAttribute('src');
  signal.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, 9000);
  return image.decode().then(() => image, () => null).finally(() => {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  });
}

// 保留原标的透明轮廓。号码布取实拍照片的出发区，锁屏版保留看台上方的暗部给系统时钟。
function typeset(canvas, data, images) {
  const night = data.format === 'night';
  const height = night ? 1920 : 1440;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  const ink = inks.get(data.ink)[1];
  const light = '#fafafa';
  const muted = '#c4c5c8';
  const pad = 64;
  const width = canvas.width;
  const inner = width - 2 * pad;
  const chinese = '"PingFang SC", "Microsoft YaHei", sans-serif';
  const condensed = 'Impact, "Arial Narrow", "Arial Black", sans-serif';
  ctx.fillStyle = '#070707';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 用真实字面宽度限制左右两栏。数字不转整数，保留用户输入的前导零。
  function line(value, x, y, size, max, font, color = light, right = false) {
    ctx.font = font(size);
    const fitted = Math.min(1, max / ctx.measureText(value).width);
    if (fitted < 1) ctx.font = font(Math.floor(size * fitted));
    ctx.fillStyle = color;
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(value, x, y, max);
  }
  const strong = size => 'bold ' + size + 'px ' + chinese;
  const plain = size => size + 'px ' + chinese;
  const sport = size => 'italic 900 ' + size + 'px Arial, sans-serif';
  if (images.photo) {
    const photo = images.photo;
    const shown = night ? 776 : 368;
    const sourceWidth = Math.min(photo.naturalWidth, photo.naturalHeight * width / shown);
    const sourceHeight = shown * sourceWidth / width;
    ctx.drawImage(photo, (photo.naturalWidth - sourceWidth) / 2, photo.naturalHeight - sourceHeight, sourceWidth, sourceHeight,
      0, night ? 0 : 674, width, shown);
    if (night) {
      const shade = ctx.createLinearGradient(0, 0, 0, shown * .76);
      shade.addColorStop(0, 'rgba(0,0,0,.55)');
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, width, shown * .76);
    }
  }
  // 缺图时把号码移到留白中心，保留锁屏上方的时钟空间。
  const { top, center, row } = night
    ? { top: images.photo ? 832 : 540, center: images.photo ? 1183 : 1040, row: 1543 }
    : { top: 55, center: images.photo ? 405 : 600, row: images.photo ? 1206 : 1090 };
  if (images.logo) {
    const logo = images.logo;
    ctx.drawImage(logo, pad, top, 254, 254 * logo.naturalHeight / logo.naturalWidth);
  } else line('HLGDW', pad, top + 69, 66, 305, sport);
  line('SET THE PACE.', width - pad, top + 60, 46, 493, sport, light, true);

  // 以实际墨迹对齐，避免手机缺少 Impact 时号码偏低、粘边或被切掉。
  const number = data.number || '–';
  const size = number.length > 4 ? 378 : 432;
  ctx.font = '400 100px Impact, monospace';
  const digitWidth = ctx.measureText('0000').width;
  ctx.font = '400 100px monospace';
  const weight = ctx.measureText('0000').width === digitWidth ? 900 : 400;
  ctx.font = weight + ' 500px ' + condensed;
  ctx.textAlign = 'left';
  const metrics = ctx.measureText(number);
  const ascent = metrics.actualBoundingBoxAscent ?? 362;
  const descent = metrics.actualBoundingBoxDescent ?? 0;
  const left = metrics.actualBoundingBoxLeft ?? 0;
  const right = metrics.actualBoundingBoxRight ?? metrics.width;
  const visibleWidth = right + left;
  const sy = size / (ascent + descent);
  const sx = Math.min(inner / visibleWidth, sy * 1.12);
  ctx.save();
  ctx.translate(width / 2, center);
  ctx.scale(sx, sy);
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.fillText(number, (left - right) / 2, (ascent - descent) / 2);
  ctx.restore();

  const event = data.event + ' m';
  const mark = data.pb && validPB(data.pb) ? 'PB  ' + Number(data.pb).toFixed(2) + ' s' : '';
  line(data.name || '选手', pad, row, 94, 595, strong);
  line(event, width - pad, row, 87, 315, strong, light, true);
  if (data.city) line(data.city, pad, row + 95, 54, mark ? 525 : inner, plain, muted);
  if (mark) line(mark, width - pad, row + 95, 55, 390, strong, ink, true);
  if (!night) line('hlgdw.pages.dev', pad, 1390, 30, 425, plain, muted);
  canvas.setAttribute('aria-label', [night ? '手机壁纸' : '纪念号码布', data.name,
    data.number && data.number + ' 号', data.event + ' 米', data.city, mark].filter(Boolean).join('，'));
}

function imageName(data) {
  return 'HLGDW-' + (data.format === 'night' ? 'wallpaper' : 'bib') + '-' + data.number + '.png';
}

// 放大时复用预览画布内容。手机支持长按保存，Esc 或点击幕布返回原控件。
function enlarge(canvas, trigger, signal) {
  const dialog = document.createElement('dialog');
  dialog.className = 'bib-enlarged';
  dialog.setAttribute('aria-label', '查看大图');
  const img = new Image();
  img.alt = canvas.getAttribute('aria-label');
  img.src = canvas.toDataURL('image/png');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '关闭预览';
  close.autofocus = true;
  dialog.append(img, close);
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target === close) dialog.close();
  });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  const dismiss = () => dialog.close();
  signal.addEventListener('abort', dismiss, { once: true });
  dialog.addEventListener('close', () => {
    signal.removeEventListener('abort', dismiss);
    dialog.remove();
    if (!signal.aborted) trigger.focus({ preventScroll: true });
  }, { once: true });
  trigger.closest('.bib-studio').append(dialog);
  dialog.showModal();
}

function saveImage(canvas, data, signal) {
  canvas.toBlob(blob => {
    if (signal.aborted) return;
    if (!blob) return toast('图片未能导出，请重试');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = imageName(data);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }, 'image/png');
}

export default async function bib(view, { params, signal }) {
  view.innerHTML = `
    <div class="bib-head">
      <h1>纪念号码布</h1>
      <button type="button" class="save-item" data-save="#/bib" data-kind="工具" data-title="纪念号码布">收藏</button>
    </div>
    <div class="bib-studio">
      <figure class="bib-proof">
        <div class="bib-switch" role="group" aria-label="预览格式">
          <button type="button" data-format="track" aria-pressed="true">号码布</button>
          <button type="button" data-format="night" aria-pressed="false">手机壁纸</button>
        </div>
        <button type="button" class="bib-preview" data-bib-zoom aria-label="放大预览" aria-haspopup="dialog" disabled>
          <canvas id="bibPreview" role="img" width="1080" height="1440">纪念号码布预览</canvas>
        </button>
        <figcaption>
          <span id="bibSize"></span>
          <span class="bib-sample-badge" id="bibSampleBadge" hidden>示例预览</span>
          <button type="button" data-bib-zoom aria-haspopup="dialog" disabled>查看大图</button>
        </figcaption>
      </figure>
      <form class="bib-editor" autocomplete="off" novalidate>
        <p id="bibNotice" role="status" aria-live="polite"></p>
        <div class="bib-fields">
          <label>昵称<input id="bibName" name="name" maxlength="18" required placeholder="你的昵称"></label>
          <label>号码<input id="bibNumber" name="number" maxlength="16" inputmode="numeric" required pattern="[0-9]{1,6}" placeholder="1 至 6 位数字"></label>
          <label>项目<select id="bibEvent" name="event">
            ${events.map(m => '<option value="' + m + '">' + m + ' 米</option>').join('')}
          </select></label>
          <label>城市<span>选填</span><input id="bibCity" name="city" maxlength="16" placeholder="所在城市"></label>
          <label class="bib-wide">个人最好成绩<span>选填，单位为秒</span>
            <input id="bibPB" name="pb" maxlength="16" inputmode="decimal" placeholder="例如 12.34">
          </label>
        </div>
        <fieldset class="bib-inks"><legend>号码配色</legend>
          ${[...inks].map(([key, [name, color]]) => `<label>
            <input type="radio" name="ink" value="${key}"><span><i style="background-color:${color}"></i>${name}</span>
          </label>`).join('')}
        </fieldset>
        <div class="bib-downloads">
          <button type="button" class="btn primary" id="bibExport" disabled>下载号码布</button>
          <button type="button" class="btn ghost" id="bibWallpaper" disabled>下载手机壁纸</button>
        </div>
        <div class="bib-secondary">
          <button type="button" id="bibShareImage" hidden disabled>分享图片</button>
          <button type="button" id="bibShare" aria-describedby="bibPrivacy">复制分享链接</button>
          <button type="button" id="bibReset">恢复示例</button>
        </div>
        <p class="bib-note" id="bibPrivacy">仅供纪念，不能用于参赛。图片在本机生成，分享链接包含填写的内容。<a href="#/privacy">隐私说明</a></p>
      </form>
    </div>`;
  const get = selector => view.querySelector(selector);
  const form = get('.bib-editor');
  const fields = form.elements;
  const preview = get('#bibPreview');
  const notice = get('#bibNotice');
  const badge = get('#bibSampleBadge');
  const { values, invalid, mode: initialMode, imported: initialImported } = readLink(params);
  let mode = initialMode;
  let imported = initialImported;
  let format = values.format;
  const images = {};
  let original, preparing = false;
  let loaded = false;
  let linkWarning = invalid ? '分享链接中有无效内容，相关字段已恢复示例。' : '';

  const imageShare = get('#bibShareImage');
  const supportsFiles = typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function';
  let shareFile, shareTimer, revision = 0;
  signal.addEventListener('abort', () => clearTimeout(shareTimer), { once: true });

  // 部分手机要求 share() 在用户点击时同步触发。停笔后准备好当前格式的 PNG。
  function prepareShare(data, ready) {
    if (!supportsFiles) return;
    const token = ++revision;
    clearTimeout(shareTimer);
    shareFile = null;
    imageShare.disabled = true;
    if (!ready) return;
    shareTimer = setTimeout(() => preview.toBlob(blob => {
      if (!blob || token !== revision || signal.aborted) return;
      try {
        const file = new File([blob], imageName(data), { type: 'image/png' });
        imageShare.hidden = !navigator.canShare({ files: [file] });
        if (!imageShare.hidden) {
          shareFile = file;
          imageShare.disabled = false;
        }
      } catch {
        imageShare.hidden = true;
      }
    }, 'image/png'), 160);
  }
  imageShare.addEventListener('click', async () => {
    if (!shareFile || !confirmSample(current())) return;
    try {
      await navigator.share({ files: [shareFile] });
    } catch (error) {
      if (error.name !== 'AbortError' && !signal.aborted) toast('无法直接分享，请先下载图片');
    }
  }, { signal });
  // 编辑、放大和下载共用一次原片请求。弱网下仍可用已解码的预览图。
  function requestOriginal() {
    return original ??= loadImage('/hero-start.jpg', signal).then(photo => {
      if (!signal.aborted && photo) {
        images.photo = photo;
        if (loaded && !preparing) refresh();
      }
    });
  }
  async function fullSize(action) {
    if (preparing) return;
    preparing = true;
    refresh();
    await requestOriginal();
    if (signal.aborted) return;
    preparing = false;
    refresh();
    action();
  }
  for (const button of view.querySelectorAll('[data-bib-zoom]')) {
    button.addEventListener('click', () => fullSize(() => enlarge(preview, button, signal)), { signal });
  }

  function apply(data) {
    for (const key of ['name', 'number', 'event', 'city', 'pb', 'ink']) fields.namedItem(key).value = data[key];
    format = data.format;
  }
  function current() {
    const data = { format };
    for (const key of ['name', 'number', 'event', 'city', 'pb', 'ink']) data[key] = clean(fields.namedItem(key).value);
    return data;
  }
  const stillSample = data => data.name === sample.name || data.number === sample.number;
  const confirmSample = data => !stillSample(data) || window.confirm(
    '当前昵称或号码仍是示例内容（' + sample.name + ' / ' + sample.number + '），确定要使用示例导出吗？');
  function issuesOf(data) {
    return {
      name: !data.name && '请填写昵称',
      number: !validNumber(data.number) && '号码需为 1 至 6 位数字',
      pb: !validPB(data.pb) && '成绩请填 0.01 到 9999.99 秒，最多两位小数'
    };
  }
  function importedMessage(data) {
    const lead = '已带入 ' + imported.event + ' 米' + (imported.pb ? ' PB ' + Number(imported.pb).toFixed(2) + ' 秒' : '项目');
    const missing = [];
    if (!data.name) missing.push('昵称');
    if (!validNumber(data.number)) missing.push(data.number ? '号码（1 至 6 位数字）' : '号码');
    if (!validPB(data.pb)) missing.push('个人最好成绩（0.01 到 9999.99 秒）');
    if (!missing.length) return lead + '，信息已填写完整，可下载纪念号码布。';
    return lead + '，请填写' + missing.join('与');
  }
  function refresh() {
    const data = current();
    const issues = issuesOf(data);
    for (const [key, message] of Object.entries(issues)) {
      const input = fields.namedItem(key);
      input.setCustomValidity(message || '');
      input.setAttribute('aria-invalid', String(Boolean(message)));
    }
    const issueText = Object.values(issues).filter(Boolean).join('，');
    const pbHint = mode === 'pb' && imported ? importedMessage(data) : '';
    const failed = loaded && !images.photo ? '照片载入失败，已切换为纯色背景。' : '';
    const sampleHint = stillSample(data) && mode !== 'pb' && !issueText
      ? '替换示例昵称和号码，预览会同步更新。' : '';
    notice.textContent = preparing ? '正在准备高清图片…' : [pbHint || issueText || linkWarning || sampleHint, failed].filter(Boolean).join(' ');
    notice.dataset.mode = mode;
    badge.hidden = !stillSample(data);
    for (const button of view.querySelectorAll('[data-format]')) {
      button.setAttribute('aria-pressed', String(button.dataset.format === format));
    }
    get('#bibSize').textContent = 'PNG  /  1080 × ' + (format === 'night' ? '1920' : '1440');
    typeset(preview, { ...data, number: issues.number ? '' : data.number, pb: issues.pb ? '' : data.pb }, images);
    const ready = loaded && !Object.values(issues).some(Boolean);
    for (const [selector, selected] of downloads) {
      const button = get(selector);
      button.disabled = !ready || preparing;
      button.classList.toggle('primary', format === selected);
      button.classList.toggle('ghost', format !== selected);
    }
    get('#bibShare').disabled = !ready;
    for (const button of view.querySelectorAll('[data-bib-zoom]')) button.disabled = !loaded || preparing;
    prepareShare(data, ready && !preparing);
  }

  const downloads = [['#bibExport', 'track'], ['#bibWallpaper', 'night']];
  apply(values);
  refresh();
  form.addEventListener('input', () => { linkWarning = ''; refresh(); requestOriginal(); }, { signal });
  form.addEventListener('submit', event => event.preventDefault(), { signal });
  for (const button of view.querySelectorAll('[data-format]')) {
    button.addEventListener('click', () => { format = button.dataset.format; refresh(); requestOriginal(); }, { signal });
  }
  get('#bibReset').addEventListener('click', () => {
    apply(sample);
    mode = 'sample';
    imported = null;
    linkWarning = '';
    refresh();
  }, { signal });
  get('#bibShare').addEventListener('click', event => {
    if (!form.reportValidity()) return;
    copyText('https://hlgdw.pages.dev/#/bib?' + new URLSearchParams(current()), event.currentTarget);
  }, { signal });
  const [photo, logo] = await Promise.all(['/assets/hero-start-960.webp', '/assets/hlgdw-logo.svg']
    .map(file => loadImage(file, signal)));
  if (signal.aborted) return;
  images.photo ??= photo;
  images.logo = logo;
  loaded = true;
  refresh();
  for (const [selector, selected] of downloads) {
    const button = get(selector);
    button.addEventListener('click', () => {
      const data = current();
      const issues = issuesOf(data);
      const missing = ['name', 'number', 'pb'].filter(key => issues[key]);
      if (missing.length) {
        refresh();
        fields.namedItem(missing[0]).focus();
        return;
      }
      if (!confirmSample(data)) return;
      format = selected;
      data.format = selected;
      fullSize(() => {
        // 仅在等待原图时又编辑过字段的情况下，单独还原点击瞬间的内容。
        const latest = current();
        if (Object.keys(data).every(key => data[key] === latest[key])) return saveImage(preview, data, signal);
        const output = document.createElement('canvas');
        output.width = preview.width;
        typeset(output, data, images);
        saveImage(output, data, signal);
      });
    }, { signal });
  }
}
