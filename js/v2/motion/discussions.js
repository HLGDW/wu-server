import { esc, copyText, publicLink } from '../../utils.js';
import { loadItems } from '../../x/world-data.js';
import { source, controls } from './format.js';

function credit(item) {
  return `<div class="mt-byline"><span>${esc(item.category)}</span><time datetime="${esc(item.date)}">${esc(item.date)} · ${esc(item.dateType)}</time>
    ${source(item.url, item.source)}</div>`;
}

function entry(item, full) {
  const href = '#/track/discussions?topic=' + item.id;
  const related = /^#\/[a-z0-9-]+(?:\/[a-z0-9-]+)*(?:\?[a-z]+=\w+)?$/.test(item.related) ?
    `<a href="${esc(item.related)}">${esc(item.label)} →</a>` : '';
  return `<article data-mt-item class="mt-topic${full ? ' mt-topic-full' : ''}">
    ${credit(item)}
    <div><h2><a href="${href}">${esc(item.title)}</a></h2>
      <p>${esc(item.summary)}</p>
      ${full ? `<aside><h3>HLGDW · 编辑提问</h3><p>${esc(item.question)}</p></aside>
        <div class="mt-row">${related}<button type="button" data-copy-discussion>复制话题链接</button></div>
        <a class="mt-back" data-route-back href="#/track/discussions">← 返回讨论精选</a>`
        : `<a class="mt-back" href="${href}">看讨论题 →</a>`}
    </div>
  </article>`;
}

export async function discussions(root, route) {
  const { signal, params } = route;
  const box = document.createElement('div');
  box.innerHTML = '<p class="mt-mute" role="status">正在整理讨论资料…</p>';
  root.append(box);
  const items = (await loadItems('/data/x/track/discussions.json', signal))
    .filter(item => ['title','date','category','summary','question','source','url','dateType'].every(k => typeof item[k] === 'string' && item[k]))
    .sort((a,b) => b.date.localeCompare(a.date));
  if (signal.aborted) return;
  if (!items.length) {
    box.innerHTML = `<section class="mt-empty"><p role="status">讨论资料暂时未能载入。</p><button type="button">重试</button>
      <a class="mt-back" href="#/track/data">先看田径资料台 →</a></section>`;
    box.querySelector('button').addEventListener('click', () => {
      box.remove();
      discussions(root, route);
    }, {once:true,signal});
    return;
  }
  const active = items.find(item => item.id === params.get('topic'));
  if (active) {
    box.innerHTML = entry(active, true);
    const copy = box.querySelector('[data-copy-discussion]');
    copy.addEventListener('click', () => copyText(publicLink('#/track/discussions?topic=' + active.id), copy), {signal});
    return;
  }
  box.innerHTML = '<p class="mt-mute">按报道、文件或赛果日期排列。讨论题由工作室撰写。</p>';
  const categories = [...new Set(items.map(item => item.category))];
  controls(box, route, [['category','全部话题',categories.map(key => [key,key])]],
    '搜索讨论、选手或来源', ({category,query}) => items.filter(item => (!category || item.category === category) &&
      [item.title,item.summary,item.question,item.source].join(' ').toLowerCase().includes(query.trim().toLowerCase())),
    rows => rows.map(item => entry(item,false)).join(''));
}
