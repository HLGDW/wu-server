import { aiSections, aiVisit } from './ai.js';
import { WORKFLOWS, workflowText } from '../flows.js';
import { matchesSearch } from '../search.js';
import { copyText, esc } from '../utils.js';

const categories = ['全部', ...new Set(WORKFLOWS.map(item => item.cat))];
const link = item => '#/workflows?id=' + encodeURIComponent(item.id);
const number = item => String(WORKFLOWS.indexOf(item) + 4).padStart(2, '0');
const save = item => `<button class="save-item" type="button" data-kind="工作流"
  data-title="${esc(item.title)}" data-save="${link(item)}">收藏</button>`;
const book = '/downloads/handbook.pdf';
const assistantTask = new Map([
  ['exam-plan', 'study'], ['study-cards', 'study'], ['error-log', 'math'],
  ['scope', 'code'], ['code-review', 'code'], ['fault-trace', 'code'],
  ['deck-outline', 'write'], ['storyboard', 'image'], ['poster-brief', 'image'],
  ['file-plan', 'budget'], ['source-check', 'long'], ['agent-team', 'agent']
]);
const assistantHref = item => '#/ai-assistant?task=' + encodeURIComponent(assistantTask.get(item.id) || 'code');
const searchable = item => [item.title, item.cat, item.desc, item.need, item.example, ...(item.aliases || [])];

function library(view, signal) {
  view.innerHTML = `${aiSections('workflows')}
  <header class="ai-title wf-head">
    <div>
      <h1>Agent 工作流库</h1>
      <p>选任务，填材料，复制指令到常用的 AI 工具。</p>
    </div>
    <a class="wf-book" href="${book}" download>下载手册 <span>PDF · 16 页 ↓</span></a>
  </header>
  <div class="wf-tools">
    <div class="wf-categories" role="group" aria-label="按场景筛选">
      ${categories.map((cat, i) => `<button type="button" data-wf-cat="${esc(cat)}"
        aria-pressed="${i === 0}">${esc(cat)}</button>`).join('')}
    </div>
    <input type="search" id="wf-search" aria-label="搜索工作流" placeholder="搜索任务，如复习、写代码、排查、分镜" maxlength="100">
  </div>
  <p id="wf-count" role="status"></p>
  <div class="wf-list">${WORKFLOWS.map(item => `<article class="wf-item">
    <a href="${link(item)}">
      <span class="wf-meta">${esc(item.cat)} <span>手册 p.${number(item)}</span></span>
      <h2>${esc(item.title)}</h2>
      <p>${esc(item.desc)}</p>
    </a>
    <div class="wf-buttons">
      <button type="button" data-wf-copy="${esc(item.id)}" aria-label="复制指令，${esc(item.title)}">复制指令</button>
      ${save(item)}
    </div>
  </article>`).join('')}</div>
  <div class="wf-empty" hidden>
    <p>没有匹配的工作流，试试更短的关键词。</p>
    <button type="button" class="btn ghost" data-wf-reset>清除筛选</button>
  </div>`;

  const search = view.querySelector('#wf-search');
  const rows = view.querySelectorAll('.wf-item');
  const tabs = view.querySelectorAll('[data-wf-cat]');
  const fields = WORKFLOWS.map(searchable);
  const { prior, rememberAI } = aiVisit();
  let category = categories.includes(prior?.category) ? prior.category : categories[0];
  search.value = prior?.query || '';
  function update() {
    rememberAI({ category, query: search.value });
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(category === tab.dataset.wfCat));
    let count = 0;
    WORKFLOWS.forEach((item, i) => {
      const show = (category === categories[0] || category === item.cat) && matchesSearch(search.value, fields[i]);
      rows[i].hidden = !show;
      if (show) count++;
    });
    view.querySelector('#wf-count').textContent = count + ' 套工作流';
    view.querySelector('.wf-empty').hidden = count !== 0;
  }
  update();
  search.addEventListener('input', update, { signal });
  view.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.dataset;
    if (action.wfCat) {
      category = action.wfCat;
      update();
    } else if ('wfReset' in action) {
      category = categories[0];
      search.value = '';
      update();
      search.focus();
    } else if (action.wfCopy) {
      const item = WORKFLOWS.find(row => row.id === action.wfCopy);
      if (item) copyText(workflowText(item), button);
    }
  }, { signal });
}

function detail(view, item, signal) {
  const page = number(item);
  view.innerHTML = `<div class="wf-top">
    <a href="#/workflows" data-return-list>全部工作流</a>
    <div class="wf-top-links">
      <a class="wf-assist" href="${assistantHref(item)}">选模型<span aria-hidden="true"> →</span></a>
      <a href="${book}#page=${Number(page)}" target="_blank" rel="noopener noreferrer">手册第 ${Number(page)} 页 ↗</a>
    </div>
  </div>
  <article class="wf-detail">
    <div>
      <h1>${esc(item.title)}</h1>
      <p class="wf-desc">${esc(item.desc)}</p>
      <div class="wf-prompt">
        <p>${esc(item.goal)}</p>
        <ol>${item.steps.map(line => `<li>${esc(line)}</li>`).join('')}</ol>
        <p>${esc(item.output)}</p>
      </div>
      <div class="wf-field">
        <label for="wf-material">你的材料 <span>选填</span></label>
        <button type="button" data-wf-example>填入示例</button>
      </div>
      <textarea id="wf-material" rows="4" autocomplete="off" spellcheck="false"
        aria-describedby="wf-hint" placeholder="${esc(item.need)}"></textarea>
      <p id="wf-hint">仅在本页拼接指令，离开即清空。分享链接不会带上材料。请先移除个人信息和密钥。</p>
      <div class="wf-actions">
        <button type="button" class="btn primary" data-wf-copy="${esc(item.id)}">复制指令</button>
        ${save(item)}
        <button type="button" data-wf-share>复制链接</button>
      </div>
    </div>
    <aside class="wf-example" aria-label="示例与核对">
      <h2>示例输入</h2><p>${esc(item.example)}</p>
      <h2>输出片段</h2><p>${esc(item.sample)}</p>
      <h2>自己核对</h2><p>${esc(item.check)}</p>
    </aside>
  </article>`;

  const input = view.querySelector('#wf-material');
  const use = view.querySelector('[data-wf-example]');
  const copy = view.querySelector('[data-wf-copy]');
  const share = view.querySelector('[data-wf-share]');
  const update = () => {
    use.hidden = input.value.trim() !== '';
    // Don't replace the copy button while its confirmation message is visible.
    copy.setAttribute('aria-label', use.hidden ? '复制指令和我的材料' : '复制指令模板');
  };
  update();
  input.addEventListener('input', update, { signal });
  use.addEventListener('click', () => {
    if (!input.value.trim()) input.value = item.example;
    update();
    input.focus();
  }, { signal });
  copy.addEventListener('click', () => copyText(workflowText(item, input.value), copy), { signal });
  share.addEventListener('click', () => copyText('https://hlgdw.pages.dev/' + link(item), share), { signal });
}

export default function workflows(view, { signal, params }) {
  const id = params.get('id');
  if (!id) return library(view, signal);
  const item = WORKFLOWS.find(row => row.id === id);
  if (item) return detail(view, item, signal);
  view.innerHTML = '<div class="error-state"><h1>找不到这份工作流</h1><a class="btn ghost" href="#/workflows">浏览全部工作流</a></div>';
}
