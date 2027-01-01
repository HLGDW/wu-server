import { esc, navigateTo, copyText, publicLink } from '../utils.js';
import { publicResults, saveQuery } from '../palette.js';
import { localList } from '../library.js';

const filters = {
  all: '全部', signal: 'AI 资讯', poster: '海报', article: '文章', world: '世界城市', lab: '工程', athlete: '运动员', event: '赛事', city: '城市档案',
  model: '模型', test: 'AI 实测', product: '好物', tool: '工具', template: '模板', feature: '专题'
};
const size = 20;

export function kind(row) {
  if (row.group === '海报') return 'poster';
  if (row.group === '世界城市') return 'world';
  if (row.group === '工程仪器') return 'lab';
  if (row.group === '期刊') return 'article';
  if (row.group === '新版模板') return 'template';
  const route = row.target.split('?')[0].slice(2);
  if (route.startsWith('ai/item/')) return 'signal';
  if (route.startsWith('athletes/')) return 'athlete';
  if (route.startsWith('features/')) return 'feature';
  if (/^studio\/(?!collection|templates|works|posters|versions|resources)[^/]+$/.test(route)) return 'template';
  if (route.startsWith('region/')) return 'city';
  if (route.startsWith('store/')) return 'product';
  if (route.startsWith('ai/real-test')) return 'test';
  if (row.group === 'AI 模型' || route.startsWith('ai-desk/model/')) return 'model';
  if (row.group === '赛事' || route.startsWith('meets/') || route.startsWith('track/event/')) return 'event';
  if (/^(news|weekly|notes|ai-desk|track-desk)\//.test(route)) return 'article';
  return 'tool';
}

export function searchURL(q, type = 'all', page = 1) {
  const params = new URLSearchParams();
  if (q) params.set('q', q.trim().slice(0, 256));
  if (type !== 'all' && Object.hasOwn(filters, type)) params.set('type', type);
  if (Number.isSafeInteger(page) && page > 1) params.set('page', page);
  return '#/search' + (params.size ? '?' + params : '');
}

export default async function render(view, { signal, params }) {
  const q = (params.get('q') || '').trim().slice(0, 256);
  const type = Object.hasOwn(filters, params.get('type')) ? params.get('type') : 'all';
  const label = q ? esc(q) + ' · 搜索' : '搜索';
  document.title = (q ? q + ' · ' : '') + '搜索 · HLGDW';
  view.innerHTML = `<section class="find-page">
    <header><div class="find-head"><h1>${label}</h1><button type="button" class="find-share">复制搜索链接</button></div>
      <form role="search"><input aria-label="搜索全站" type="search" name="term" maxlength="256" autocomplete="off"
        placeholder="搜城市、实验、期刊与模板" value="${esc(q)}"><button class="btn primary" type="submit">搜索</button></form>
    </header>
    <nav class="find-types" aria-label="结果类型">${Object.entries(filters).map(([id,name]) =>
      `<a href="${esc(searchURL(q, id))}" ${id === type ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
    <div id="searchRows"><p role="status">正在检索公开内容…</p></div></section>`;
  const form = view.querySelector('form');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const term = form.elements.term.value.trim();
    saveQuery(term);
    navigateTo(searchURL(term, type));
  }, { signal });

  const result = await publicResults(q);
  if (signal.aborted) return;
  const matches = result.rows.filter(row => type === 'all' || kind(row) === type);
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(params.get('page'))) || 1));
  const canonical = searchURL(q, type, page);
  if (location.hash !== canonical) history.replaceState(history.state, '', canonical);
  const share = view.querySelector('.find-share');
  share.addEventListener('click', () => copyText(publicLink(canonical), share), { signal });
  const link = (item, index) => `<li><a href="${esc(item.target)}"><small>${String(index + 1).padStart(2,'0')} / ${filters[kind(item)]}</small>
    <div><strong>${esc(item.title)}</strong><p>${esc(item.summary || item.meta || '')}</p></div><b aria-hidden="true">↗</b></a></li>`;
  const first = (page - 1) * size;
  const rows = view.querySelector('#searchRows');
  const shortcuts = [];
  if (!q && type === 'all' && page === 1) {
    const recent = localList('recent').map(row => matches.find(item => item.target === row.href)).filter(Boolean);
    for (const [title, entries] of [['最近搜索',result.history.slice(0, 5).map(term => [term,searchURL(term)])],
      ['最近浏览',recent.slice(0, 4).map(item => [item.title,item.target])],
      ['常用入口',[['V1 导览','#/v1'],['竞技场','#/arena'],['工程实验室','#/lab'],['全球城市','#/world/cities'],['模板库','#/studio/templates'],['期刊','#/journal'],['我的空间','#/my']]]]) {
      if (entries.length) shortcuts.push(`<div class="find-short"><h2>${title}</h2>${entries.map(([name, href]) =>
        `<a href="${esc(href)}">${esc(name)}</a>`).join('')}</div>`);
    }
  }
  rows.innerHTML = shortcuts.join('') + `
    <p role="status">共 ${matches.length} 条${result.missing.length ? ' · 部分资料暂不可用 <button type="button" id="retrySearch">重试</button>' : ''}</p>
    ${matches.length ? `<ol>${matches.slice(first,first + size).map((item,i) => link(item, first + i)).join('')}</ol>` :
      '<p>未找到匹配内容，试试缩短关键词或切换分类。</p><a class="btn ghost" href="#/search">浏览全部</a>'}
    ${pages > 1 ? `<nav class="find-pager" aria-label="翻页">
      ${page > 1 ? `<a href="${esc(searchURL(q,type,page - 1))}">← 上一页</a>` : '<span></span>'}
      <span>${page} / ${pages}</span>
      ${page < pages ? `<a href="${esc(searchURL(q,type,page + 1))}">下一页 →</a>` : '<span></span>'}
    </nav>` : ''}`;
  rows.querySelector('#retrySearch')?.addEventListener('click', () => navigateTo(canonical), { signal });
}
