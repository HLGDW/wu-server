import { copyText } from '../utils.js';
import qrcode from '../qr.js';

const pageURL = 'https://hlgdw.pages.dev/download';
const apkPath = '/downloads/hlgdw-x.apk';
const isDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);

// Render and local previews expose the metadata but don't serve the Pages download.
function apkURL() {
  const host = location.hostname;
  return host === 'hlgdw.pages.dev' || host.endsWith('.hlgdw.pages.dev')
    ? apkPath : new URL(apkPath, pageURL).href;
}

async function readRelease(signal) {
  const request = new AbortController();
  const stop = () => request.abort();
  const timer = setTimeout(stop, 10000);
  signal.addEventListener('abort', stop, { once: true });
  try {
    const response = await fetch('/downloads/android.json', {
      cache: 'no-store', credentials: 'omit', signal: request.signal
    });
    if (!response.ok) throw new Error('无法读取版本');
    const info = await response.json();
    if (info.packageName !== 'dev.pages.hlgdw' || info.minSdk !== 26 ||
        typeof info.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(info.version) ||
        info.fileName !== 'HLGDW-X-' + info.version + '.apk' ||
        !Number.isSafeInteger(info.bytes) || info.bytes < 1 ||
        !Number.isSafeInteger(info.versionCode) || info.versionCode < 1 ||
        !isDigest(info.sha256) || !isDigest(info.certificateSha256)) {
      throw new Error('版本信息不完整');
    }
    return info;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

export default async function render(view, { signal }) {
  const native = window.HLGDW_ANDROID === true;
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const wechat = !ios && /MicroMessenger/i.test(navigator.userAgent);
  view.innerHTML = `<div class="xd">
    <section class="xd-intro">
      <div class="xd-main">
        <img class="xd-logo" src="/assets/hlgdw-logo.svg" width="1521" height="534" alt="HLGDW">
        <h1>Android 客户端</h1>
        <p class="xd-lead">回放巴黎百米的决胜十米，离线读 AI 专题。</p>
        ${native ? `<div class="xd-actions"><a class="btn primary" href="${pageURL}" data-update>去官网查看更新</a></div>` : `
        <p class="xd-info" data-release role="status">正在查询最新版本…</p>
        ${wechat ? '<p class="xd-tip">微信内请点右上角「…」，选择「在浏览器中打开」后下载。</p>' : ''}
        ${ios ? '<p class="xd-tip">iPhone 和 iPad 请使用网页版，APK 仅适用于 Android。</p>' : ''}
        <div class="xd-actions">
          ${ios ? '<a href="#/home" class="btn primary">打开网页版</a>' :
            '<a data-apk class="btn primary" hidden>下载 Android 客户端</a>'}
          <button type="button" class="btn ghost" data-retry hidden>重试</button>
          <button type="button" class="btn ghost" data-copy-download>复制下载页链接</button>
        </div>`}
      </div>
      <figure class="xd-scan">
        <img data-qr alt="HLGDW 官网下载页二维码" width="222" height="222">
        <figcaption>用手机扫码打开下载页</figcaption>
      </figure>
    </section>
    <section class="xd-guide" aria-label="安装说明">
      <div>
        <h2>安装与更新</h2>
        <p>在安卓手机上打开下载好的 APK，按系统提示安装。已装旧版可直接覆盖更新，无需卸载。</p>
      </div>
      ${native ? '' : `<div>
        <h2>转发给朋友</h2>
        <p>分享下载页链接，朋友每次打开都能找到最新版。iPhone 和 iPad 可直接使用<a href="#/home">网页版</a>。</p>
      </div>`}
    </section>
    <details class="xd-verify" data-verify hidden>
      <summary>核对安装包与签名</summary>
      <dl>
        <dt>文件名</dt><dd data-value="fileName"></dd>
        <dt>包名</dt><dd data-value="packageName"></dd>
        <dt>版本代码</dt><dd data-value="versionCode"></dd>
        <dt>文件大小（字节）</dt><dd data-value="bytes"></dd>
        <dt>文件 SHA-256</dt><dd data-value="sha256"></dd>
        <dt>签名证书 SHA-256</dt><dd data-value="certificateSha256"></dd>
      </dl>
    </details>
  </div>`;

  const qr = qrcode(0, 'M');
  qr.addData(pageURL);
  qr.make();
  view.querySelector('[data-qr]').src = qr.createDataURL(12);
  if (native) return;

  const copy = view.querySelector('[data-copy-download]');
  copy.addEventListener('click', () => copyText(pageURL, copy), { signal });
  const status = view.querySelector('[data-release]');
  const link = view.querySelector('[data-apk]');
  const retry = view.querySelector('[data-retry]');
  const verify = view.querySelector('[data-verify]');

  async function refresh() {
    if (retry.disabled || signal.aborted) return;
    retry.disabled = true;
    status.textContent = '正在查询最新版本…';
    if (link) link.hidden = true;
    verify.hidden = true;
    try {
      const info = await readRelease(signal);
      if (signal.aborted) return;
      status.textContent = `v${info.version}　${(info.bytes / 1048576).toFixed(2)} MiB　Android 8.0+`;
      if (link) {
        link.href = apkURL();
        link.download = info.fileName;
        link.hidden = false;
      }
      const wasRetry = !retry.hidden;
      retry.hidden = true;
      for (const field of verify.querySelectorAll('[data-value]')) {
        field.textContent = info[field.dataset.value];
      }
      verify.hidden = false;
      if (wasRetry) (link || copy).focus({ preventScroll: true });
    } catch {
      if (signal.aborted) return;
      status.textContent = '暂时无法确认最新版本，请检查网络后重试。';
      retry.hidden = false;
    } finally {
      retry.disabled = false;
    }
  }

  retry.addEventListener('click', refresh, { signal });
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(); }, { signal });
  await refresh();
}
