import { listSaved, localKey } from '../library.js';
import { storageGet, toast } from '../utils.js';
import { getTraining } from '../training-log.js';
import { CALENDAR_2027, meetStatus } from './track.js';
import { describeItem, paceChoices, paceContent, paintPace, sizes, themes } from '../pace-card.js';

async function localChoices() {
  let records;
  try { records = JSON.parse(storageGet(localKey('pb'), '[]')); } catch { /* 损坏的原始记录留在本机。 */ }
  const valid = Array.isArray(records) && records.length && (await import('./pb.js')).validatePB(records);
  const meet = meetStatus();
  const choices = paceChoices(valid ? records : [], getTraining(), listSaved(), CALENDAR_2027[meet.index]);
  return { ...choices, racing: meet.text === '比赛日' };
}

function loadImage(path, signal) {
  const image = new Image();
  image.src = path;
  const cancel = () => image.removeAttribute('src');
  const timer = setTimeout(cancel, 7000);
  signal.addEventListener('abort', cancel, { once: true });
  return image.decode().then(() => image, () => null).finally(() => {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  });
}

// Local Python and Render only allow self: and data: images. Decode the file
// directly without exposing a URL or changing the site's security policy.
async function localImage(source, signal) {
  try {
    if (typeof createImageBitmap === 'function') return await createImageBitmap(source);
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(source);
    });
    return signal.aborted ? null : await loadImage(data, signal);
  } catch { return null; }
}

function download(blob, name) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default async function pace(view, { signal }) {
  const { best, items, racing } = await localChoices();
  if (signal.aborted) return;
  const options = [
    ['pb', '个人最佳', '#/pb', '记录成绩'],
    ['training', '最近训练', '#/training', '记一次训练'],
    ['saved', '收藏数', '#/space', '查看收藏'],
    ['models', '关注模型数', '#/ai', '浏览模型'],
    ['event', racing ? '比赛日' : '赛历下一场', '#/track', '查看赛历'],
  ];
  view.innerHTML = `
    <section class="pace-studio" aria-labelledby="paceTitle">
      <header class="pace-head">
        <h1 id="paceTitle">节奏卡</h1>
        <fieldset class="pace-switch">
          <legend class="sr-only">图片比例</legend>
          <label><input type="radio" name="paceFormat" value="portrait" checked><span>竖版</span></label>
          <label><input type="radio" name="paceFormat" value="wide"><span>横版</span></label>
        </fieldset>
      </header>
      <figure class="pace-proof">
        <button type="button" id="paceZoom" aria-label="放大高清预览" aria-haspopup="dialog" disabled>
          <canvas role="img" id="pacePreview" width="1080" height="1440">节奏卡预览</canvas>
        </button>
        <figcaption><span id="paceSize"></span><button type="button" id="paceLoad">载入高清原图</button>
          <span id="paceZoomHint" hidden>点击放大</span></figcaption>
      </figure>
      <div class="pace-editor">
        <fieldset class="pace-switch pace-themes">
          <legend class="sr-only">选择照片主题</legend>
          ${Object.entries(themes).map(([key, { title }]) => `
            <label ${key === 'local' ? 'id="paceLocal" hidden' : ''}><input autocomplete="off" type="radio" name="paceTheme" value="${key}" ${key === 'track' ? 'checked' : ''}>
              <span>${title}</span></label>`).join('')}
        </fieldset>
        <div class="pace-file">
          <input id="pacePhoto" type="file" accept="image/jpeg,image/png,image/webp" hidden>
          <button type="button" id="pacePick">＋ 使用自己的照片</button>
          <span id="paceHint">仅在本机处理</span>
          <button type="button" id="paceForget" hidden>移除照片</button>
        </div>
        <p id="paceFileStatus" role="status"></p>
        <label id="paceReframe" hidden>调整取景<input type="range" id="paceCrop" min="0" max="100" value="50"></label>
        <label class="pace-caption" for="paceQuote">个人短句<small>选填，最多 24 字</small></label>
        <input id="paceQuote" type="text" autocomplete="off" maxlength="24" placeholder="写下此刻的想法" aria-describedby="pacePrivacy">
        <fieldset class="pace-fields">
          <legend class="sr-only">勾选要放上卡片的内容</legend>
          ${options.map(([key, label, href, action]) => `
            <div class="pace-row">
              <input type="checkbox" name="paceInclude" id="pace-${key}" value="${key}" autocomplete="off" aria-describedby="paceValue-${key}">
              <label for="pace-${key}">${label}</label>
              <span id="paceValue-${key}"></span>
              ${key === 'pb' ? '<select id="paceDistance" aria-label="选择个人最佳项目" hidden></select>' : ''}
              <a href="${href}" hidden>${action}</a>
            </div>`).join('')}
        </fieldset>
        <p id="pacePrivacy">照片只用于本页制图，离开后清除。JSON 仅含主题、比例、短句和已勾选数据。收藏与关注只显示数量，分享前请核对画面。</p>
        <div class="pace-actions">
          <button type="button" class="btn primary" id="paceDownload" disabled>下载原图</button>
          <button type="button" class="btn ghost" id="paceShare" hidden disabled>分享图片</button>
          <button type="button" id="paceJSON">下载 JSON</button>
        </div>
        <p id="paceStatus" role="status">正在准备预览…</p>
      </div>
      <dialog class="pace-enlarged" aria-label="放大预览">
        <button class="btn ghost" type="button" autofocus>关闭预览</button>
      </dialog>
    </section>`;

  const get = selector => view.querySelector(selector);
  const root = get('.pace-studio');
  const preview = get('#pacePreview'), zoom = get('#paceZoom');
  const save = get('#paceDownload'), share = get('#paceShare'), status = get('#paceStatus');
  const distance = get('#paceDistance');
  const dialog = get('dialog'), large = new Image();
  const checks = [...view.querySelectorAll('[name="paceInclude"]')];
  for (const d of [...best.keys()].sort((a, b) => a - b)) {
    distance.add(new Option(d + ' 米', String(d)));
  }
  if (best.has(100)) distance.value = '100';
  distance.hidden = best.size < 2;
  items.pb = best.get(+distance.value);
  function showPB() {
    items.pb = best.get(+distance.value);
    const [label, value, unit] = describeItem('pb', items.pb);
    get('#paceValue-pb').textContent = [distance.hidden ? label : label.split(' · ')[1], value + ' ' + unit].join(' · ');
  }
  for (const check of checks) {
    const key = check.value;
    const value = items[key];
    check.checked = false;
    check.disabled = !value;
    check.parentElement.querySelector('a').hidden = !!value;
    const text = get('#paceValue-' + key);
    if (!value) text.textContent = key === 'event' ? '暂无后续赛事' : '暂无记录';
    else if (key === 'pb') showPB();
    else {
      const [title, stat, unit] = describeItem(key, value);
      text.textContent = (key === 'training' || key === 'event' ? title + ' · ' : '') + stat + ' ' + unit;
    }
  }

  let card, assets, file, revision = 0, timer;
  const photos = new Map();
  const picker = get('#pacePhoto'), pick = get('#pacePick'), forget = get('#paceForget');
  const crop = get('#paceCrop'), note = get('#paceFileStatus');
  let photoRequest = 0;
  // 同一张训练照和同一取景。仅在放大或输出时获取原图与高清标志。
  const trainingPreview = loadImage('/assets/store/labs-start.webp', signal);
  const load = get('#paceLoad');
  const mark = document.querySelector('#gnav .brand img[src="/assets/hlgdw-logo.svg"]');
  const logo = mark ? mark.decode().then(() => mark, () => null) : loadImage('/assets/hlgdw-logo.svg', signal);
  let full = false, exportLogo;
  const font = document.fonts.load('400 100px Anton', 'SET THE PACE. 0123456789').catch(() => []);
  const canShare = typeof navigator.share === 'function' && typeof navigator.canShare === 'function'
    && typeof File === 'function';
  share.hidden = !canShare;

  // 只缓存当前画面供系统分享。编辑、切换主题时立即丢弃旧文件。
  function prepareFile(token) {
    if (!canShare) return;
    timer = setTimeout(() => preview.toBlob(blob => {
      if (token !== revision || signal.aborted || !blob) return;
      try {
        file = new File([blob], filename(), { type: 'image/png' });
        share.hidden = !navigator.canShare({ files: [file] });
        share.disabled = share.hidden;
      } catch {
        share.hidden = true;
      }
    }, 'image/png'), 130);
  }
  const filename = () => 'HLGDW-pace-' + sizes[card.format].join('x') + '.png';
  async function refresh() {
    clearTimeout(timer);
    const token = ++revision;
    file = null;
    share.disabled = true;
    const theme = get('[name="paceTheme"]:checked').value;
    const format = get('[name="paceFormat"]:checked').value;
    const include = checks.filter(c => c.checked && !c.disabled).map(c => c.value);
    card = paceContent({ theme, format, include, quote: get('#paceQuote').value }, items);
    root.dataset.format = format;
    get('#paceReframe').hidden = theme !== 'local';
    get('#paceSize').textContent = 'PNG  /  ' + sizes[format].join(' × ');
    if (assets?.theme !== theme || assets.full !== full) {
      load.disabled = zoom.disabled = save.disabled = true;
      status.textContent = full ? '正在载入原图…' : '正在准备预览…';
      if (full) {
        exportLogo ??= loadImage('/assets/hlgdw-logo.png', signal).then(image => image || logo);
        if (themes[theme].src && !photos.has(theme)) photos.set(theme, loadImage(themes[theme].src, signal));
      }
      const [brand, photo] = await Promise.all([full ? exportLogo : logo, full ? photos.get(theme) : trainingPreview, font]);
      if (signal.aborted || token !== revision) return false;
      assets = { theme, full, brand, photo };
    }
    paintPace(preview, card, assets.brand, assets.photo, crop.valueAsNumber / 100);
    load.hidden = full;
    get('#paceZoomHint').hidden = !full;
    zoom.setAttribute('aria-label', full ? '放大预览' : '放大高清预览');
    status.textContent = !assets.photo && theme !== 'black' ? '照片暂时无法读取，已切换为纯黑背景。'
      : !assets.brand ? '标志暂时无法读取，已切换为文字标识。' : '';
    load.disabled = zoom.disabled = save.disabled = false;
    if (full) prepareFile(token);
    else share.disabled = !canShare;
    return true;
  }
  function loadOriginal() {
    full = true;
    return refresh();
  }
  async function output(wantsShare) {
    if (!full && !await loadOriginal()) return;
    const token = revision;
    const name = filename();
    const blob = file || await new Promise(resolve => preview.toBlob(resolve, 'image/png'));
    if (signal.aborted || token !== revision) return;
    if (!blob) return toast('图片生成失败，请重试');
    if (wantsShare) {
      try {
        const files = [blob instanceof File ? blob : new File([blob], name, { type: 'image/png' })];
        if (navigator.canShare({ files })) return await navigator.share({ files });
      } catch (error) {
        if (signal.aborted || token !== revision || error.name === 'AbortError') return;
      }
      toast('系统分享不可用，已改为下载原图');
    }
    download(blob, name);
  }
  function useLocalPhoto(image) {
    photos.get('local')?.close?.();
    if (image) photos.set('local', image);
    else photos.delete('local');
    const radio = get('[name="paceTheme"][value="local"]');
    if (image) radio.checked = true;
    else if (radio.checked) get('[name="paceTheme"][value="black"]').checked = true;
    get('#paceLocal').hidden = forget.hidden = !image;
    get('#paceHint').hidden = !!image;
    pick.textContent = image ? '更换照片' : '＋ 使用自己的照片';
    note.textContent = image ? '仅在本机取景，照片不会上传。' : '';
    crop.value = '50';
    assets = null;
    loadOriginal();
  }
  load.addEventListener('click', async () => {
    if (await loadOriginal()) zoom.focus({ preventScroll: true });
  }, { signal });
  // 已选中的默认单选项再次点击时不会触发 input。
  get('[name="paceTheme"][value="track"]').addEventListener('click', () => {
    if (!full) loadOriginal();
  }, { signal });
  pick.addEventListener('click', () => picker.click(), { signal });
  picker.addEventListener('change', async () => {
    const source = picker.files[0];
    picker.value = '';
    if (!source) return;
    const current = ++photoRequest;
    if (!['image/jpeg', 'image/webp', 'image/png'].includes(source.type) || source.size > 20 * 1024 * 1024) {
      note.textContent = '请选择 20 MB 以内的 JPG、PNG 或 WebP 照片。';
      return;
    }
    note.textContent = '正在本机读取照片…';
    const image = await localImage(source, signal);
    if (signal.aborted || current !== photoRequest) {
      image?.close?.();
      return;
    }
    if (!image || image.width * image.height > 50000000) {
      image?.close?.();
      note.textContent = '照片无法读取或超过 5000 万像素，请换一张。';
      return;
    }
    useLocalPhoto(image);
  }, { signal });
  forget.addEventListener('click', () => {
    photoRequest++;
    useLocalPhoto(null);
    pick.focus({ preventScroll: true });
  }, { signal });
  root.addEventListener('input', event => {
    if (event.target === picker) return;
    if (event.target.name === 'paceTheme') {
      full = true;
      photoRequest++;
      note.textContent = '';
    }
    if (event.target === distance) showPB();
    refresh();
  }, { signal });
  save.addEventListener('click', () => output(false), { signal });
  share.addEventListener('click', () => output(true), { signal });
  get('#paceJSON').addEventListener('click', () => {
    download(new Blob([JSON.stringify(card, null, 2)], { type: 'application/json' }), 'HLGDW-pace.json');
  }, { signal });
  zoom.addEventListener('click', async () => {
    if (!full && !await loadOriginal()) return;
    large.alt = preview.getAttribute('aria-label');
    large.src = preview.toDataURL('image/png');
    dialog.prepend(large);
    dialog.showModal();
  }, { signal });
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('button')) dialog.close();
  }, { signal });
  dialog.addEventListener('keydown', event => event.stopPropagation(), { signal });
  dialog.addEventListener('close', () => {
    large.remove();
    large.removeAttribute('src');
    zoom.focus({ preventScroll: true });
  }, { signal });
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    if (dialog.open) dialog.close();
    photos.get('local')?.close?.();
    photos.clear();
    assets = file = null;
  }, { once: true });
  await refresh();
}
