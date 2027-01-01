import { esc, toast } from '../../utils.js';

const sizes = {
  print: [1080,1350],
  phone: [1080,1920],
  wide: [2560,1440],
};
const logo = '/assets/hlgdw-logo.png';
const font = '/assets/anton-latin.woff2';

export function printTools(title) {
  return `<div class="ed-actions">
    <button class="ed-primary" data-download>下载${esc(title)}</button>
    <button data-print>打印 / PDF</button>
  </div><p class="ed-hint">离线 HTML，含品牌标志和本期数据。打印时可另存为 PDF。</p>`;
}

// One piece of semantic HTML is shared by the preview, download and print layout.
export function sheet({ title, stamp, day, stats, byline, note, link, stories = [] }) {
  return `<article class="ed-sheet" aria-label="${esc(title)}">
    <header><img width="1521" height="534" src="${logo}" alt="HLGDW"><span>${esc(title)}</span></header>
    <div class="ed-sheet-date"><span>${esc(day.slice(0,4))}</span>
      <strong>${esc(day.slice(5).replace('-', '.'))}</strong><span>${esc(stamp)}</span></div>
    <div class="ed-sheet-stats">${stats.map(s => `<div class="ed-${s.desk}"><b>${s.count ?? '—'}</b>${esc(s.label)}</div>`).join('')}</div>
    ${stories.length ? `<ol>${stories.slice(0,3).map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    <div class="ed-sheet-note">${esc(byline)}<br>${esc(note)}</div>
    <div class="ed-signed"><b>BEYOND THE FINISH.</b><a href="${esc(link)}">hlgdw.pages.dev ↗</a></div>
  </article>`;
}

export function sizePicker() {
  return `<label class="ed-picker">版式<select data-ed-size>
    <option value="print">竖版 · 4∶5</option><option value="phone">手机 · 9∶16</option>
    <option value="wide">横幅 · 16∶9</option></select></label>`;
}

async function embedAsset(url, signal) {
  const timeout = AbortSignal.timeout?.(8000);
  const response = await fetch(url, { signal: timeout && AbortSignal.any ? AbortSignal.any([timeout, signal]) : signal });
  if (!response.ok) throw Error('资源读取失败');
  const blob = await response.blob();
  if (blob.size > 1800000 || !/^(image\/png|font\/woff2|application\/(?:octet-stream|font-woff2?))$/i.test(blob.type)) throw Error('资源格式不符');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('error', () => reject(reader.error));
    reader.addEventListener('load', () => resolve(reader.result));
    reader.readAsDataURL(blob);
  });
}

export function bindPrint(view, signal, name) {
  const page = view.querySelector('.ed-paper');
  if (!page) return;
  const picker = view.querySelector('[data-ed-size]');
  picker?.addEventListener('change', () => { page.dataset.size = picker.value; }, { signal });
  view.querySelector('[data-print]').addEventListener('click', () => window.print(), { signal });
  const save = view.querySelector('[data-download]');
  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      const layout = page.dataset.size;
      const [width, height] = sizes[layout];
      const [pixel, face] = await Promise.all([embedAsset(logo, signal), embedAsset(font, signal).catch(() => '')]);
      if (signal.aborted) return;
      const copy = page.cloneNode(true);
      copy.querySelector('img').src = pixel;
      const rules = Array.from(document.styleSheets).find(s => s.href?.endsWith('/css/v2/edition.css'));
      const css = [...rules.cssRules].filter(rule => rule.selectorText?.startsWith('.ed-paper')).map(r => r.cssText).join('\n');
      if (!css) throw Error('版式未就绪');
      const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>HLGDW · ${esc(name)}</title><style>
        ${face ? `@font-face{font-family:Anton;src:url(${face}) format("woff2")}` : ''}
        *{box-sizing:border-box}body,ol{margin:0}body{min-height:100vh;background:#050505;display:grid;place-items:center;font:16px/1.5 "Segoe UI","Microsoft YaHei",sans-serif}
        a{color:inherit;text-decoration:none}img{display:block;height:auto}
        ${css}
        .ed-paper[data-size]{width:min(100vw, ${width}px, ${width / height * 100}vh);max-width:none}
        @page{size:${width}px ${height}px;margin:0}
        @media print{body{display:block;print-color-adjust:exact;-webkit-print-color-adjust:exact}.ed-paper[data-size]{width:${width}px}}</style>
        ${copy.outerHTML}</html>`;
      const href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = href;
      a.download = 'HLGDW-' + name + '-' + width + 'x' + height + '.html';
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 30000);
    } catch {
      if (!signal.aborted) toast('暂时无法下载，可用打印保存 PDF。');
    } finally {
      save.disabled = false;
    }
  }, { signal });
}
