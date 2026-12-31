import { FEATURES } from '../data/features.js';
import { copyText, esc, publicLink, reducedMotion, safeURL, toast } from '../utils.js';
import { readState, recordReading } from '../library.js';

// Integer milliseconds preserve the published decimal times, including the
// study's fitted 9.826 s. Race Lab deliberately uses the official 9.83 s.
const splits = {
  bolt: [0, 2880, 4640, 6310, 7920, 9580],
  su: [0, 1652, 2738, 3674, 4554, 5416, 6279, 7153, 8047, 8955, 9826]
};

export function intervals(id) {
  const points = splits[id];
  const metres = 100 / (points.length - 1);
  return points.slice(1).map((ms, i) => {
    const duration = ms - points[i];
    return { start: i * metres, end: (i + 1) * metres, ms, duration, speed: metres * 1000 / duration };
  });
}

const finishSamples = [
  [[9991, 10004], [9994, 10003]],
  [[9982, 10000], [9980, 10001]],
  [[9997, 10010], [9994, 10010]]
];

export function photoDecision(pair) {
  const [a, b] = pair.map(row => row[1]);
  return { winner: Math.sign(a - b) + 1, gap: Math.abs(a - b),
    official: [a, b].map(t => (Math.ceil(t / 10) / 100).toFixed(2)) };
}

export const counter = (a, b) => ({ value: (a + b) % 256, carry: Math.floor((a + b) / 256) });
const num = x => String(x).padStart(2, '0');
const per = item => Math.max(1, Math.ceil(item.sections.flat().join('').length / 320));
const photo = (row, lead) => `<img src="/${esc(lead ? row.img : row.photo.thumb)}" alt="${esc(row.alt)}"
  loading="${lead ? 'eager' : 'lazy'}" decoding="async" width="${row.photo.width}" height="${row.photo.height}">`;
const ext = (name, url) => `<a target="_blank" rel="noopener noreferrer" href="${esc(safeURL(url))}">${esc(name)} <span aria-hidden="true">↗</span></a>`;
const credits = item => `${ext(item.photo.author, item.photo.url)} · ${ext(item.photo.license, item.photo.licenseUrl)}`;
const note = item => {
  const read = readState(item.href);
  return read?.done ? '已读' : read?.percent ? '读至 ' + read.percent + '%' : '约 ' + per(item) + ' 分钟';
};

function indexPage() {
  return `<div class="fo-index">
    <header><h1>原创专题</h1><a href="#/weekly">回到周刊 ↗</a></header>
    <div class="fo-grid">${FEATURES.map((item,i) => `<article>
      <a class="fo-tile" href="${item.href}">
        <div class="fo-cover">${photo(item, !i)}<span aria-hidden="true">${esc(item.mark)}</span></div>
        <div><small>${esc(item.tag)} · ${note(item)}</small>
        <h2>${esc(item.title)}</h2><p>${esc(item.summary)}</p></div>
      </a>
      <div class="fo-credit">${credits(item)}</div>
    </article>`).join('')}</div>
  </div>`;
}

function experiment(id) {
  if (!id) return '';
  let content;
  if (id === 'bolt' || id === 'su') {
    const parts = intervals(id);
    const places = id === 'bolt' ? 2 : 3;
    const max = Math.max(...parts.map(r => r.speed));
    content = `<h3>${id === 'bolt' ? '柏林 · 视频分段' : '东京 · 论文拟合分段'}</h3>
      <p>选择一行，查看累计时间与区间均速。第一段含起跑反应。</p>
      <div class="fo-steps">${parts.map((r,i) => `<button type="button" data-feature-step="${i}" aria-pressed="false">
        <span>${r.start}–${r.end} m</span><meter value="${r.speed}" min="0" max="${max}" aria-hidden="true"></meter>
        <strong>${(r.duration/1000).toFixed(places)} s</strong></button>`).join('')}
      </div><output aria-live="polite"></output>`;
  } else if (id === 'finish') {
    content = `<h3>谁先到达终点？</h3><div class="fo-question"></div>
      <div class="fo-options">${['甲先到', '同时到', '乙先到'].map((name,i) => `<button type="button" data-choice="${i}">${name}</button>`).join('')}</div>
      <output aria-live="polite"></output><button type="button" data-next>下一题</button>`;
  } else if (id === 'gap') {
    content = `<h3><label for="foSpeed">末段假设速度</label></h3>
      <input type="range" id="foSpeed" min="7" max="13" step="0.1" value="10">
      <output for="foSpeed"></output>`;
  } else {
    content = `<h3>八位计数器</h3><p>选择一组读数，查看第九位。</p>
      <div class="fo-options">${[[0,0],[250,10],[255,1],[255,255]].map(([a,b]) => `<button type="button" data-sum="${a},${b}" aria-pressed="false">${a} + ${b}</button>`).join('')}</div>
      <output aria-live="polite"></output>`;
  }
  return `<section class="fo-lab" data-feature-lab="${id}">${content}</section>`;
}

function bindLab(lab, signal) {
  if (!lab) return;
  const id = lab.dataset.featureLab;
  const out = lab.querySelector('output');
  const bind = (selector, start, handler) => {
    const buttons = [...lab.querySelectorAll(selector)];
    const select = b => {
      buttons.forEach(other => other.setAttribute('aria-pressed', String(b === other)));
      out.textContent = handler(b);
    };
    buttons.forEach(b => b.addEventListener('click', () => select(b), {signal}));
    select(buttons[start]);
  };
  if (id === 'bolt' || id === 'su') {
    const parts = intervals(id);
    bind('[data-feature-step]', id === 'bolt' ? 3 : 5, b => {
      const part = parts[Number(b.dataset.featureStep)];
      return `到 ${part.end} 米累计 ${(part.ms/1000).toFixed(id === 'bolt' ? 2 : 3)} 秒。本段均速 ${part.speed.toFixed(2)} 米/秒，约合 ${(3.6*part.speed).toFixed(1)} 公里/小时。`;
    });
  } else if (id === 'finish') {
    let step = 0;
    const question = lab.querySelector('.fo-question');
    const next = lab.querySelector('[data-next]');
    const answer = [...lab.querySelectorAll('[data-choice]')];
    const ask = () => {
      const rows = finishSamples[step].map((r,i) => `<tr><th scope="row">${i ? '乙' : '甲'}</th>${r.map(ms => `<td>${(ms/1000).toFixed(3)}</td>`).join('')}</tr>`);
      question.innerHTML = `<table><caption>第 ${step+1} / 3 题 · 模拟时刻（秒）</caption>
        <thead><tr><th>选手</th><th>手</th><th>躯干</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
      next.hidden = true;
      out.textContent = '按躯干到达的先后判断。';
      answer.forEach(b => b.setAttribute('aria-pressed', 'false'));
    };
    answer.forEach((b,i) => b.addEventListener('click', () => {
      const { winner, gap, official } = photoDecision(finishSamples[step]);
      answer.forEach(btn => btn.setAttribute('aria-pressed', String(btn === b)));
      out.textContent = `${i === winner ? '判读正确。' : '再看躯干一列。'}${answer[winner].textContent}，相差 ${gap} 毫秒。记录成绩为甲 ${official[0]} 秒、乙 ${official[1]} 秒。`;
      next.hidden = false;
      next.textContent = step === 2 ? '再来一轮' : '下一题';
    }, {signal}));
    next.addEventListener('click', () => {
      step = (step + 1) % finishSamples.length;
      ask();
      answer[0].focus({preventScroll:true});
    }, {signal});
    ask();
  } else if (id === 'gap') {
    const range = lab.querySelector('input');
    const update = () => {
      const v = range.valueAsNumber;
      range.setAttribute('aria-valuetext', v.toFixed(1) + ' 米每秒');
      out.textContent = `${v.toFixed(1)} 米/秒 × 0.11 秒 ≈ ${(v * 0.11).toFixed(2)} 米`;
    };
    range.addEventListener('input', update, {signal});
    update();
  } else {
    bind('[data-sum]', 1, b => {
      const {value, carry} = counter(...b.dataset.sum.split(',').map(Number));
      return `进位 ${carry} · 读数 ${value} · 二进制 ${carry} ${value.toString(2).padStart(8,'0')}`;
    });
  }
}

function story(item) {
  const next = FEATURES[(FEATURES.indexOf(item) + 1) % FEATURES.length];
  const studio = new URLSearchParams({ title:item.title, detail:item.summary, note:'HLGDW · 原创专题' });
  return `<article class="fo-story">
    <progress class="fo-progress" max="100" value="0" aria-label="专题阅读进度"></progress>
    <header><a href="#/features" data-return-list>← 原创专题</a><span>${esc(item.tag)} · 约 ${per(item)} 分钟</span></header>
    <div class="fo-lead">
      <figure>${photo(item,true)}<figcaption>${esc(item.photo.title)} · ${credits(item)}</figcaption></figure>
      <div><span class="fo-mark" aria-hidden="true">${esc(item.mark)}</span>
        <h1>${esc(item.title)}</h1><p>${esc(item.summary)}</p>
        <div class="fo-controls">
          <button type="button" class="save-item" data-save="${item.href}" data-title="${esc(item.title)}" data-kind="专题">收藏</button>
          <button type="button" data-share-feature>复制链接</button>
          <a href="#/studio/article?${esc(studio.toString())}">制作分享卡 ↗</a>
        </div>
      </div>
    </div>
    <div class="fo-body">
      <nav aria-label="本篇目录">${item.sections.map(([title],i) =>
        `<button type="button" data-toc="${i}"><span>${num(i+1)}</span> ${esc(title)}</button>`).join('')}</nav>
      <div class="fo-text">${item.sections.map(([title,a,b],i) =>
        `<section data-part="${i}"><h2 tabindex="-1">${esc(title)}</h2><p>${esc(a)}</p>
        ${i===1 ? experiment(item.lab) : ''}<p>${esc(b)}</p>
        <button type="button" data-copy-section="${i}" aria-label="复制章节链接，${esc(title)}">复制本节链接</button></section>`).join('')}
        <aside class="fo-sources"><h2>查阅原文</h2><p>资料复核于 ${item.verifiedAt} · 封面为城市配图</p>
          ${item.sources.map(([title,url]) => ext(title, url)).join('')}
        </aside>
        <div class="fo-controls"><a href="${esc(item.action[1])}">${esc(item.action[0])} ↗</a>
        <a href="#/region/${item.city}">城市档案</a><button type="button" data-done>标为已读</button></div>
      </div>
    </div>
    <a href="${next.href}" class="fo-next"><span>下一篇</span><strong>${esc(next.title)} ↗</strong></a>
  </article>`;
}

function bindReader(page, item, params, signal) {
  const parts = [...page.querySelectorAll('[data-part]')];
  const toc = [...page.querySelectorAll('[data-toc]')];
  const progress = page.querySelector('progress');
  const toggle = page.querySelector('[data-done]');
  const end = page.querySelector('.fo-sources');
  const saved = readState(item.href);
  let done = Boolean(saved?.done);
  let pending, frame = 0, timer = 0;
  const share = publicLink(item.href);
  const link = (button, suffix = '') => copyText(share + suffix, button);
  page.querySelector('[data-share-feature]').addEventListener('click', e => link(e.currentTarget), {signal});
  page.querySelectorAll('[data-copy-section]').forEach((btn,i) =>
    btn.addEventListener('click', () => link(btn, '?chapter=' + (i+1)), {signal}));
  const go = (i, motion) => {
    const heading = parts[i].querySelector('h2');
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start', behavior: motion && !reducedMotion() ? 'smooth' : 'instant'});
  };
  toc.forEach((btn,i) => btn.addEventListener('click', () => go(i,true), {signal}));
  const label = () => {
    toggle.textContent = done ? '标为未读' : '标为已读';
    toggle.setAttribute('aria-pressed', String(done));
  };
  const measure = () => {
    const edge = end.getBoundingClientRect().bottom + scrollY;
    const max = Math.max(1, edge - innerHeight + 72);
    const percent = Math.min(100,Math.max(0,Math.round(scrollY/max*100)));
    progress.value = percent;
    const anchor = parts.findLastIndex(part => part.getBoundingClientRect().top <= 116);
    toc.forEach((btn,i) => {
      if (i === Math.max(0,anchor)) btn.setAttribute('aria-current','location');
      else btn.removeAttribute('aria-current');
    });
    return { href:item.href, title:item.title, done, percent:done ? 100 : percent,
      pixel:Math.max(0,Math.round(scrollY)), width:innerWidth, anchor,
      offset:anchor < 0 ? 0 : Math.round(116-parts[anchor].getBoundingClientRect().top) };
  };
  function save() {
    clearTimeout(timer);
    if (pending && !recordReading(pending)) toast('阅读记录未保存，请检查本机存储。');
    pending = null;
  }
  function changed() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      pending = measure();
      clearTimeout(timer);
      timer = setTimeout(save, 280);
    });
  }
  toggle.addEventListener('click', () => {
    done = !done;
    label();
    pending = measure();
    save();
  }, {signal});
  label();
  const chapter = Number(params?.get('chapter')) - 1;
  if (parts[chapter]) go(chapter,false);
  else if (saved?.pixel && !done) {
    const anchor = parts[saved.anchor];
    const top = innerWidth === saved.width || !anchor ? saved.pixel :
      anchor.getBoundingClientRect().top + scrollY - 116 + saved.offset;
    scrollTo({top,behavior:'instant'});
  }
  measure();
  window.addEventListener('scroll',changed,{passive:true,signal});
  window.addEventListener('resize',changed,{passive:true,signal});
  window.addEventListener('pagehide',save,{signal});
  signal.addEventListener('abort', () => { cancelAnimationFrame(frame);save(); }, {once:true});
}

export default function render(page, {key,params,signal}) {
  if (key === 'features') {
    page.innerHTML = indexPage();
    return;
  }
  const item = FEATURES.find(row => 'features/' + row.slug === key);
  if (!item) {
    page.innerHTML = '<section class="error-state"><h1>未找到这篇专题</h1><a href="#/features">浏览原创专题</a></section>';
    return;
  }
  page.innerHTML = story(item);
  bindLab(page.querySelector('[data-feature-lab]'),signal);
  bindReader(page,item,params,signal);
}
