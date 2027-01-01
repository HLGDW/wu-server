import { toggleFilters } from './list.js';
import { getData } from '../../api.js';
import { esc } from '../../utils.js';
import { modelId, movement, recordRanks } from '../../ranks.js';
import { makeCatalog, followButton } from '../../pages/ai.js';
import { linkOut, pageTitle } from './ui.js';
import { day, today } from './desk.js';

const boards = [
  ['aa', '综合能力', 'Artificial Analysis', '按能力基准评测计分'],
  ['arena', '人类偏好', 'Arena Text', '按文本盲测偏好计分']
];
const detail = model => '#/lab/intelligence/models/' + encodeURIComponent(modelId(model));

function radar(data, rows) {
  const outOfDate = (Date.parse(today()) - Date.parse(data.updatedAt)) / 86400000 > 8;
  return `${pageTitle('双榜风向', `${data.updatedAt} 收录，两个榜单独立计分。`)}
    ${outOfDate ? '<p class="sig-alert">已超过 8 天未同步，请核对原榜日期。</p>' : ''}
    <div class="sig-boards">${boards.map(([key,name,label,description]) => {
      const board = data.boards[key];
      return `<section>
        <h2>${name}</h2>
        <p>${linkOut(board.sourceUrl,label)}　${description}</p>
        <ol>${board.models.slice(0,5).map(model => {
          const change = movement(rows, key, modelId(model), model);
          return `<li><span>${esc(model.rank)}</span><a href="${esc(detail(model))}">${esc(model.name)}</a>
            <strong>${esc(model.score ?? '—')}</strong><small data-shift="${change.kind}">${esc(change.text)}</small></li>`;
        }).join('')}</ol>
        <a href="#/ai/${key}" class="sig-deep">查看完整榜单与变化</a>
      </section>`;
    }).join('')}</div>
    <p class="sig-disclaimer">变化依据${rows.length > 1 ? `本机最近两期记录（${rows.at(-2).date} 与 ${rows.at(-1).date}）` : '榜单提供的上期名次'}。未提供对照时留空。</p>
    <nav class="sig-actions"><a href="#/ai/models">模型中心</a><a href="#/ai/history">榜单历史</a><a href="#/ai/timeline">AI 时间机</a></nav>`;
}

const sessions = new Map();

function models(view, data, signal) {
  const list = [...makeCatalog(data.boards).values()];
  const visit = history.state?.hlgdwVisit;
  const state = sessions.get(visit) || { q:'', provider:'', region:'', license:'', count:10 };
  if (visit) {
    sessions.set(visit, state);
    if (sessions.size > 80) sessions.delete(sessions.keys().next().value);
  }
  const facets = [['provider','厂商'],['region','地区'],['license','许可']];
  view.innerHTML = `${pageTitle('模型中心',`${data.updatedAt} 双榜共收录 ${list.length} 款模型。`)}
    <nav aria-label="模型工具" class="sig-tools">
      <a href="#/ai/models?view=releases">模型发布史</a><a href="#/ai/history">榜单历史</a>
      <a href="#/lab/intelligence/compare">模型对比</a><a href="#/lab/intelligence/cost">费用估算</a>
      <a href="#/lab/intelligence/hardware">显存估算</a>
      <a href="#/ai/companies">公司档案</a><a href="#/ai/timeline">AI 时间机</a></nav>
    <form role="search" class="sig-filters">
      <input class="sig-search" type="search" name="q" value="${esc(state.q)}" placeholder="搜索模型或标签" maxlength="100" aria-label="搜索模型或标签">
      ${facets.map(([key, label]) => `<select name="${key}" aria-label="按${label}筛选">
        <option value="">全部${label}</option>${[...new Set(list.map(m => m[key]))].filter(Boolean).map(value =>
          `<option${state[key] === value ? ' selected' : ''}>${esc(value)}</option>`).join('')}</select>`).join('')}
      <button type="reset">清除</button>
    </form>
    <p class="sig-count" role="status"></p>
    <ul class="sig-catalog"></ul><button type="button" class="sig-more">显示更多</button>
    <a class="sig-deep" href="#/lab/intelligence">进入完整模型图鉴</a>`;
  const results = view.querySelector('.sig-catalog');
  const count = view.querySelector('.sig-count');
  const more = view.querySelector('.sig-more');
  const form = view.querySelector('form');
  function paint() {
    const terms = state.q.toLowerCase().trim().split(/\s+/);
    const matches = list.filter(m => {
      const text = [m.name, m.provider, ...m.tags].join(' ').toLowerCase();
      return terms.every(term => text.includes(term)) && facets.every(([k]) => !state[k] || state[k] === m[k]);
    });
    const shown = matches.slice(0, state.count);
    count.textContent = matches.length ? `已显示 ${shown.length} / ${matches.length} 款` : '没有匹配的模型，请调整筛选。';
    results.innerHTML = shown.map(model => `<li>
      <a href="#/lab/intelligence/models/${encodeURIComponent(model.id)}">${esc(model.name)}
        <small>${esc([model.provider,model.license,model.contextWindow].filter(Boolean).join(' · '))}</small></a>
      <div>${boards.map(([key,label]) => `<span>${label} ${esc(model.ranks[key]?.rank ?? '—')}</span>`).join('')}</div>
      ${followButton(model)}</li>`).join('');
    more.hidden = matches.length <= shown.length;
  }
  form.addEventListener('submit', e => e.preventDefault(), {signal});
  form.addEventListener('input', () => { Object.assign(state,Object.fromEntries(new FormData(form)),{count:10}); paint(); }, {signal});
  form.addEventListener('reset',event => {
    event.preventDefault();
    for (const field of form.querySelectorAll('input,select')) field.value = '';
    form.dispatchEvent(new Event('input'));
    form.querySelector('input').focus();
  },{signal});
  more.addEventListener('click',() => {
    const before = state.count;
    state.count += 10;
    paint();
    results.querySelectorAll('a')[before]?.focus({preventScroll:true});
  },{signal});
  toggleFilters(form,state,signal);
  paint();
}

export async function markets(view, {key, signal}) {
  const data = await getData('llm-top20');
  if (signal.aborted) return;
  if (!day(data.updatedAt) || !boards.every(([id]) => Array.isArray(data.boards?.[id]?.models)))
    throw new Error('本期双榜数据不完整，请稍后再试。');
  if (key === 'ai/radar') {
    const { rows } = recordRanks(data, modelId);
    view.innerHTML = radar(data, rows);
  } else models(view, data, signal);
}
