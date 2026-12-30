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

// 预览与下载共用原尺寸版心，只在原作底图上排印当前输入的信息。
// 数字较长时收窄字面，保留号码的高度。姓名与城市按各自的实测宽度缩放。
function typeset(canvas, data, images) {
  const night = data.format === 'night';
  const height = night ? 1920 : 1440;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  const ink = inks.get(data.ink)[1];
  const light = '#f5f5f7';
  const silver = '#c4c7cf';
  const edge = 88;
  const middle = canvas.width / 2;
  const top = night ? 345 : 0;
  ctx.fillStyle = night ? '#050d1d' : '#0a0a0a';
  ctx.fillRect(0, 0, canvas.width, height);
  ctx.imageSmoothingQuality = 'high';
  if (images[data.format]) ctx.drawImage(images[data.format], 0, 0, canvas.width, height);

  function line(value, y, size, color, width = 900, weight = 700, align = 'center', race = false) {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    const x = align === 'left' ? edge : align === 'right' ? canvas.width - edge : middle;
    const face = race ? 'Impact, "Arial Black", sans-serif' : '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.font = weight + ' ' + size + 'px ' + face;
    const measured = ctx.measureText(value).width;
    if (!race && measured > width) ctx.font = weight + ' ' + Math.floor(size * width / measured) + 'px ' + face;
    ctx.fillText(value, x, top + y, width);
  }

  if (images.logo) {
    const logo = images.logo;
    ctx.drawImage(logo, edge, top + 95, 258, 258 * logo.naturalHeight / logo.naturalWidth);
  } else line('HLGDW', 163, 60, light, 258, 900, 'left');
  line('Run & Build', 160, 42, light, 340, 650, 'right');
  line(data.event + ' m', 337, 75, light);
  // Impact 本身就是粗黑体，额外合成粗体会让相邻号码在缩图上粘连。
  ctx.font = '80px Impact, monospace';
  const digitWidth = ctx.measureText('0000').width;
  ctx.font = '80px monospace';
  const impact = digitWidth !== ctx.measureText('0000').width;
  line(data.number || '–', 747, data.number.length > 4 ? 420 : 448, ink, 904, impact ? 400 : 900, 'center', true);
  line(data.name || '选手', 936, 114, light);
  if (data.city) line(data.city, 1035, 50, silver, 814, 500);
  const result = data.pb && validPB(data.pb) ? 'PB  ' + Number(data.pb).toFixed(2) + ' s' : '下一次，跑过自己。';
  line(result, 1180, data.pb ? 70 : 48, ink, 860, 650);
  line('个人纪念号码布    /    hlgdw.pages.dev', night ? 1260 : 1340, 30, silver, 725, 500, night ? 'center' : 'right');
  canvas.setAttribute('aria-label', [night ? '手机壁纸' : '纪念号码布', data.name, data.number + ' 号',
    data.event + ' 米', data.city, result].filter(Boolean).join('，'));
}

function saveImage(canvas, data, signal) {
  canvas.toBlob(blob => {
    if (signal.aborted) return;
    if (!blob) return toast('图片未能导出，请重试');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'HLGDW-' + (data.format === 'night' ? 'wallpaper' : 'bib') + '-' + data.number + '.png';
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
        <div class="bib-preview">
          <canvas id="bibPreview" role="img" width="1080" height="1440">纪念号码布预览</canvas>
          <span class="bib-sample-badge" id="bibSampleBadge" hidden>示例预览</span>
        </div>
        <figcaption><span id="bibSize"></span><span>个人纪念设计</span></figcaption>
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
            <input id="bibPB" name="pb" maxlength="16" inputmode="decimal" placeholder="例如 12.34，留空显示寄语">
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
          <button type="button" id="bibShare">复制分享链接</button>
          <button type="button" id="bibReset">恢复示例</button>
        </div>
        <p class="bib-note">图片在本机生成。分享链接会包含填写的内容，请留意个人隐私。号码布仅供纪念，不能用于参赛。</p>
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
  let images = {};
  let loaded = false;
  let linkWarning = invalid ? '分享链接中有无效内容，相关字段已恢复示例。' : '';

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
    const issueText = Object.values(issues).filter(Boolean).join('；');
    const pbHint = mode === 'pb' && imported ? importedMessage(data) : '';
    const failed = loaded && images[format] === null ? '背景载入失败，将使用纯色底。' : '';
    const sampleHint = stillSample(data) && mode !== 'pb' && !issueText
      ? '示例预览：昵称、号码为示例内容，下载前请替换为你的信息。' : '';
    notice.textContent = pbHint || issueText || linkWarning || failed || sampleHint;
    notice.dataset.mode = mode;
    badge.hidden = !stillSample(data);
    for (const button of view.querySelectorAll('[data-format]')) {
      button.setAttribute('aria-pressed', String(button.dataset.format === format));
    }
    get('#bibSize').textContent = 'PNG  /  1080 × ' + (format === 'night' ? '1920' : '1440');
    typeset(preview, { ...data, number: issues.number ? '' : data.number, pb: issues.pb ? '' : data.pb }, images);
    const ready = loaded && !Object.values(issues).some(Boolean);
    for (const selector of ['#bibExport', '#bibWallpaper']) get(selector).disabled = !ready;
  }

  apply(values);
  refresh();
  form.addEventListener('input', () => { linkWarning = ''; refresh(); }, { signal });
  form.addEventListener('submit', event => event.preventDefault(), { signal });
  for (const button of view.querySelectorAll('[data-format]')) {
    button.addEventListener('click', () => { format = button.dataset.format; refresh(); }, { signal });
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
  const [track, night, logo] = await Promise.all(['bib-track.webp', 'bib-night.webp', 'hlgdw-logo-transparent.png']
    .map(file => loadImage('/assets/' + file, signal)));
  if (signal.aborted) return;
  images = { track, night, logo };
  loaded = true;
  refresh();
  for (const [selector, selected] of [['#bibExport', 'track'], ['#bibWallpaper', 'night']]) {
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
      if (stillSample(data) && !window.confirm('当前昵称或号码仍是示例内容（' + sample.name + ' / ' + sample.number + '），确定要导出示例号码布吗？')) return;
      format = selected;
      refresh();
      saveImage(preview, current(), signal);
    }, { signal });
  }
}
