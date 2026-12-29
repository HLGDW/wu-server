import { getData } from '../api.js';
import { esc } from '../utils.js';
import { openContact } from './contact.js';

// 商品名称、分类和联系用语取自原目录。这里只补充各自的展示信息。
const products = new Map([
  ['handbook', {
    alt: 'AI 提示词与 Agent 效率手册封面概念图',
    desc: '从拆解任务到让 Agent 自主执行，收录工作室日常使用的方法和踩坑记录。',
    facts: [['任务拆解', '用三句话写清目标、限制和交付形式'], ['实战', 'Agent 自主执行与踩坑复盘']],
    read: ['#/weekly/w2', '试读三句话方法'],
  }],
  ['wallpaper', {
    alt: '五色丝带与深色跑道的壁纸效果图',
    title: '五色丝带 × 跑道 4K 壁纸',
    facts: [['画面', '五色丝带、深色跑道'], ['尺寸', '手机和桌面多尺寸，含 4K 壁纸']],
    status: '免费申请 · 自愿赞赏',
  }],
  ['tee', {
    alt: 'Run & Build 运动短袖概念图',
    title: 'Run & Build 速干 Tee',
    facts: [['设计', '轻量速干面料，五色丝带小标'], ['打样计划', '收集 50 件意向后再评估开团']],
    desc: '把五色丝带缩成一枚小标，留在轻量的速干跑衫上。',
  }],
  ['badge', {
    alt: '五色丝带金属徽章与贴纸套装概念图',
    title: '五色丝带徽章与贴纸',
    facts: [['套装', '金属徽章和防水贴纸'], ['设计', '五色丝带图案，计划采用限量编号']],
  }],
]);

function tabs(labs) {
  return `<nav class="store-tabs" aria-label="好物与实验室">
    ${[['#/store', '灵感好物'], ['#/labs', '未来实验室']].map(([url, title]) =>
      (url === '#/labs') === labs
        ? `<h1><a href="${url}" aria-current="page">${title}</a></h1>`
        : `<a href="${url}">${title}</a>`
    ).join('')}
  </nav>`;
}

function shot(item, eager = false) {
  const info = products.get(item.id);
  if (!info) return '';
  return `<span class="store-shot"><img src="/assets/product-${item.id}.webp"
    alt="${esc(info.alt)}" width="1448" height="1086" loading="${eager ? 'eager' : 'lazy'}" decoding="async"></span>`;
}

function intent(item, detail = false) {
  const label = item.cat === '数字产品' ? '申请获取' : '登记意向';
  return `<button type="button" class="${detail ? 'btn primary' : 'store-text-action'}"
    data-intent="${esc(item.id)}" aria-label="${label}，${esc(item.name)}">${label}</button>`;
}

function shortName(item) {
  return products.get(item.id)?.title || item.name.replace(/^HLGDW\s+/, '');
}

function catalogue(items) {
  return `${tabs(false)}
    <div class="store-shelf">
      ${items.map((item, i) => {
        const info = products.get(item.id);
        return `<article class="store-entry${i === 0 ? ' store-feature' : ''}">
          ${shot(item, i === 0)}
          <div class="store-caption">
            <p class="store-meta">${esc(item.cat)}<span>${esc(info?.status || item.price)}</span></p>
            <h2>${esc(shortName(item))}</h2>
            ${i === 0 ? `<p class="store-blurb">${esc(info?.desc || item.desc)}</p>` : ''}
            <div class="store-actions">
              <a class="store-more" href="#/store/${esc(item.id)}">查看详情<span class="sr-only">，${esc(item.name)}</span></a>
              ${intent(item)}
            </div>
          </div>
        </article>`;
      }).join('')}
    </div>
    <p class="store-note">图片为概念效果图。数字资源可申请，周边仅登记意向。</p>`;
}

function detail(item, items) {
  if (!item) return `<div class="error-state"><h1>没有找到这件好物</h1>
    <a class="btn ghost" href="#/store">浏览全部好物</a></div>`;
  const info = products.get(item.id);
  const others = items.filter(other => other.id !== item.id);
  return `<div class="store-back">
      <a href="#/store">返回全部好物</a>
      <span>${esc(item.cat)}</span>
    </div>
    <article class="store-focus selected-product">
      ${info ? `<figure>${shot(item, true)}<figcaption>概念效果图</figcaption></figure>` : ''}
      <div class="store-info">
        <h1>${esc(item.name)}</h1>
        <p class="store-state">${esc(info?.status || item.price)}</p>
        <p class="store-blurb">${esc(info?.desc || item.desc)}</p>
        <div class="store-order">
          ${intent(item, true)}
          <p>${item.cat === '数字产品' ? '通过联系表单申请，留言时请留下接收方式。' : '仅收集意向，不生成订单，也无需付款。'}</p>
        </div>
        ${info ? `<dl>${info.facts.map(([label, value]) =>
          `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : ''}
        ${info?.read ? `<a class="store-read" href="${info.read[0]}">${esc(info.read[1])}</a>` : ''}
      </div>
    </article>
    ${others.length ? `<section class="store-others">
      <h2>更多好物</h2>
      <div>${others.map(other => `<a href="#/store/${esc(other.id)}">
        ${shot(other)}<span>${esc(shortName(other))}</span></a>`).join('')}</div>
    </section>` : ''}`;
}

function vote(item) {
  const votes = Number.isSafeInteger(item.votes) && item.votes >= 0 ? item.votes : 0;
  return `<div class="store-vote">
    <button class="btn ghost" type="button" data-lab="${esc(item.name)}" data-lab-votes="${votes}"
      aria-description="${esc(item.name)}"></button>
    <p role="status"></p>
  </div>`;
}

function laboratory(items) {
  const track = items.find(item => item.id === 'track-lab');
  return `${tabs(true)}
    ${track ? `<article class="store-track">
      <img src="/track-start.jpg" alt="短跑选手蹬离起跑器" width="1600" height="937" loading="eager" decoding="async">
      <div class="store-track-inner">
        <p>现已开放</p>
        <h2>Track Lab</h2>
        <h3>百米赛道实时模拟器</h3>
        <p>输入你的百米成绩，看看冲线时和名将相差多少米。</p>
        <div class="store-actions">
          <a class="btn primary" href="#/track-lab">进入模拟器</a>
          ${vote(track)}
        </div>
      </div>
    </article>` : ''}
    <p class="store-note">催更记录只保存在当前浏览器，再点一次即可取消。</p>
    ${items.filter(item => item !== track).map(item => `<article class="store-project">
      <p class="store-state">${esc(item.status)}</p>
      <div>
        <h2>${esc(item.name)}</h2>
        <p class="store-blurb">${esc(item.desc)}</p>
        ${item.id === 'residency' ? '<a class="store-read" href="#/join">加入共创</a>' : ''}
      </div>
      ${vote(item)}
    </article>`).join('')}`;
}

// 沿用旧版完整项目名作为键，避免丢失已有的本地记录。
function bindVote(button, signal) {
  const key = 'lab-' + button.dataset.lab;
  const base = Number(button.dataset.labVotes);
  function paint(on) {
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? '已催更 ✓ · ' + (base + 1) : '+1 催更 · ' + base;
  }
  function unavailable() {
    button.disabled = true;
    button.nextElementSibling.textContent = '此浏览器无法保存催更记录。';
  }
  try {
    paint(localStorage.getItem(key) === '1');
  } catch {
    paint(false);
    unavailable();
    return;
  }
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') === 'true';
    try {
      if (on) localStorage.removeItem(key);
      else localStorage.setItem(key, '1');
      paint(!on);
    } catch {
      unavailable();
    }
  }, { signal });
}

export default async function render(page, { hash, signal }) {
  const labs = hash === '#/labs';
  const { items } = await getData(labs ? 'labs' : 'store');
  if (signal?.aborted) return;
  if (!Array.isArray(items) || !items.length || items.some(item =>
    !item || !/^[a-z0-9-]+$/.test(item.id || '') || typeof item.name !== 'string'
  )) throw new Error(labs ? '暂时无法读取实验室项目' : '暂时无法读取好物目录');

  if (labs) {
    page.innerHTML = laboratory(items);
    page.querySelectorAll('[data-lab]').forEach(button => bindVote(button, signal));
  } else {
    const id = hash.slice('#/store/'.length);
    page.innerHTML = id ? detail(items.find(item => item.id === id), items) : catalogue(items);
    page.addEventListener('click', event => {
      const button = event.target.closest('[data-intent]');
      if (!button) return;
      const item = items.find(candidate => candidate.id === button.dataset.intent);
      if (item) openContact('项目合作', item.cta + '：' + item.name);
    }, { signal });
  }
}
