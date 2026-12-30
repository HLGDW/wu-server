import { getData } from '../api.js';
import { esc } from '../utils.js';
import { followButton, makeCatalog, modelHref, modelId, sourceCredit } from './ai.js';
import { recordRanks } from '../ranks.js';

// 每个场景仅使用榜单已有的标签。弱关联项必须说明还需验证什么。
export const tasks = new Map([
  ['code', ['写代码', ['编程'], '用同一份失败用例检查修复是否通过，再核对改动范围。']],
  ['study', ['论文与学习', ['推理', '长上下文'], '长文档和推理能力分开核对。让模型给出页码，再对照原文。']],
  ['write', ['中文写作', ['写作'], '写作标签未区分语言。可用同一段中文原稿检验语气和事实保留。']],
  ['image', ['图片理解', ['多模态'], '多模态只作初筛。先确认使用的平台支持图片输入，再试读小字和图表。']],
  ['math', ['数学推理', ['推理'], '通用推理标签不代表数学专项成绩。可复算关键步骤，检查边界条件。']],
  ['agent', ['Agent 自动化', ['Agent'], '请在隔离环境测试工具调用、失败重试和权限边界。']],
  ['long', ['长文档处理', ['长上下文'], '标称窗口不能保证全文检索准确。用文首、文中和末尾的事实做对照。']],
  ['budget', ['低成本使用', ['性价比'], '性价比属于编辑标签。请用自己的输入和输出用量，按服务方现价估算开销。']]
]);

const capabilities = new Map([
  ['any', '不限能力'], ['coding', '编程'], ['reasoning', '推理'], ['writing', '写作'],
  ['image', '多模态'], ['long', '长上下文'], ['agent', 'Agent'], ['open', '开源权重']
]);
const budgets = new Map([['any', '不限预算'], ['prefer', '性价比优先'], ['value', '只看性价比标签']]);
const speeds = new Map([['any', '不限速度'], ['fast', '实测首字更快优先'], ['two', '实测首字 ≤ 2 秒']]);
const options = (choices, selected) => [...choices].map(([key, label]) =>
  `<option value="${key}"${key === selected ? ' selected' : ''}>${label}</option>`).join('');

export function shortlist(catalog, { task, budget = 'any', speed = 'any', ability = 'any' }, timings = new Map()) {
  if (!tasks.has(task)) return [];
  const accepted = tasks.get(task)[1];
  const answer = [];
  for (const item of catalog.values()) {
    const matches = accepted.filter(tag => item.tags.has(tag));
    if (!matches.length) continue;
    const value = item.tags.has('性价比');
    if (budget === 'value' && !value) continue;
    if (ability === 'open' ? item.license !== '开源' :
        ability !== 'any' && !item.tags.has(capabilities.get(ability))) continue;
    const time = timings.get(item.id);
    const seconds = Number.isFinite(time) && time > 0 ? time : null;
    if (speed === 'two' && (!seconds || seconds > 2)) continue;
    answer.push({ item, matches, seconds, value });
  }
  // 优先比较同一任务下匹配的明确偏好。模型名只负责稳定排序，不混算两榜分数。
  return answer.sort((a, b) =>
    (speed === 'fast' && (a.seconds ?? Infinity) - (b.seconds ?? Infinity)) ||
    (budget === 'prefer' && Number(b.value) - Number(a.value)) ||
    b.matches.length - a.matches.length ||
    a.item.name.localeCompare(b.item.name, 'zh-CN', { numeric: true }));
}

function resultRow({ item, matches, seconds, value }, filters) {
  const reasons = new Set(matches);
  if (filters.budget !== 'any' && value) reasons.add('性价比');
  if (filters.ability !== 'any') reasons.add(capabilities.get(filters.ability));
  const positions = [['aa', '综合'], ['arena', '盲测']].map(([board, label]) => {
    const rank = item.ranks[board]?.rank;
    return `<span>${label}　${rank ? `第 ${esc(rank)} 名` : '未入前 20'}</span>`;
  });
  return `<li class="as-pick" data-recommend="${esc(item.id)}">
    <div>
      <p class="as-meta">${esc(item.provider || '厂商未标注')}</p>
      <h3><a href="${esc(modelHref(item.id))}">${esc(item.name)}<span aria-hidden="true"> ↗</span></a></h3>
      <p class="as-evidence">匹配　${esc([...reasons].join('、'))}</p>
    </div>
    <div class="as-facts">${positions.join('')}
      ${item.contextWindow ? `<span>上下文　${esc(item.contextWindow)}</span>` : ''}
      ${filters.speed !== 'any' || seconds ? `<span>首字　${seconds ? seconds + ' 秒（自测）' : '未录入'}</span>` : ''}
    </div>
    ${followButton(item)}
  </li>`;
}

export default async function render(page, { signal, params }) {
  const data = await getData('llm-top20');
  if (signal.aborted) return;
  const catalog = makeCatalog(data.boards);
  recordRanks(data, modelId);
  const choice = (key, set, fallback = 'any') => set.has(params.get(key)) ? params.get(key) : fallback;
  const filters = { task: choice('task', tasks, 'code'), budget: choice('budget', budgets),
    speed: choice('speed', speeds), ability: choice('ability', capabilities) };
  const timings = new Map();
  let expanded = false;
  page.innerHTML = `<div class="ai-lab ai-assistant">
    <header class="ai-head">
      <div><h1>模型选择助手</h1><p>选一个任务，用双榜已有的能力标签缩小范围。</p></div>
      <div class="ai-actions">
        <button type="button" class="save-item" data-save="#/ai-assistant" data-kind="工具" data-title="模型选择助手">收藏</button>
        <a class="ai-link" href="#/ai">回到双榜</a>
      </div>
    </header>
    <div class="as-columns">
      <section class="as-controls" aria-labelledby="asTaskHeading">
        <div class="ai-line"><h2 id="asTaskHeading">你想做什么？</h2>
          <button type="button" class="as-jump" aria-controls="assistMatches"></button>
        </div>
        <div class="as-tasks" role="group" aria-label="选择用途">
          ${[...tasks].map(([id, [label]]) => `<button type="button" data-task="${id}" aria-pressed="${filters.task === id}">${label}</button>`).join('')}
        </div>
        <label>预算<select id="assistBudget">${options(budgets, filters.budget)}</select></label>
        <label>速度<select id="assistSpeed">${options(speeds, filters.speed)}</select></label>
        <label>必需能力<select id="assistCapability">${options(capabilities, filters.ability)}</select></label>
        <details id="assistTest">
          <summary>录入实测首字时间<span id="assistMeasured"></span></summary>
          <p>用同一平台、网络和问题，记录发出请求到首字出现的耗时。只用于本页排序，离开页面即清除。</p>
          <form id="assistTiming">
            <select id="assistModel" aria-label="实测模型"></select>
            <input type="number" min="0.001" max="3600" step="0.001" required id="assistSeconds" aria-label="首字耗时（秒）" placeholder="秒">
            <button type="submit" class="btn ghost">录入</button>
          </form>
          <ul id="assistSamples"></ul>
        </details>
        <button type="button" class="as-reset">重置筛选</button>
        <a href="#/store/scores" class="ai-link">下载 AI 实测评分表</a>
      </section>
      <section class="as-results" aria-labelledby="assistHeading">
        <div class="ai-line">
          <h2 id="assistHeading" tabindex="-1">候选模型</h2>
          <span role="status" id="assistCount"></span>
        </div>
        <p id="assistRule"></p>
        <p id="assistWarning" class="as-warn" hidden></p>
        <ul id="assistMatches"></ul>
        <div class="ai-line as-bottom">
          <a class="btn primary" data-assist-compare hidden></a>
          <button type="button" id="assistMore" aria-controls="assistMatches" hidden></button>
        </div>
        <div class="as-caveat"><h3>试用时留意</h3><p id="assistCheck"></p></div>
      </section>
    </div>
    <div class="as-source">
      <p>榜单文件同步于 ${esc(data.updatedAt || '未知日期')}。数据来自 ${sourceCredit('aa', data.boards.aa)} 和 ${sourceCredit('arena', data.boards.arena)}。</p>
      <p>标签取自站内榜单。同一推理档位合并标签，两个榜单分别列名次。未收录统一报价或速度测评，性价比标签不代表实际价格。</p>
    </div>
  </div>`;
  const find = selector => page.querySelector(selector);
  const inputs = { budget: find('#assistBudget'), speed: find('#assistSpeed'), ability: find('#assistCapability') };
  const buttonList = page.querySelectorAll('[data-task]');
  const timeModel = find('#assistModel');
  const seconds = find('#assistSeconds');
  const test = find('#assistTest');
  const all = [...catalog.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));

  function draw() {
    buttonList.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.task === filters.task)));
    const [label, tags, hint] = tasks.get(filters.task);
    const picks = shortlist(catalog, filters, timings);
    const visible = expanded ? picks : picks.slice(0, 3);
    const preview = shortlist(catalog, { ...filters, speed: 'any' }, timings);
    const timingIds = new Set(preview.map(pick => pick.item.id));
    const sampleChoices = [...preview.map(pick => pick.item), ...all.filter(item => !timingIds.has(item.id))];
    const selected = timeModel.value;
    timeModel.innerHTML = sampleChoices.map(item =>
      `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
    if (timingIds.has(selected)) timeModel.value = selected;
    const measured = preview.filter(pick => pick.seconds).length;
    find('#assistCount').textContent = `${label} · ${picks.length} 款匹配`;
    const priority = [
      filters.speed === 'fast' && '实测首字耗时',
      filters.budget === 'prefer' && '性价比标签',
      tags.length > 1 && '任务标签匹配数',
      '模型名称'
    ].filter(Boolean);
    find('#assistRule').textContent = `匹配「${tags.join('」或「')}」，按${priority.join('、')}排序。${filters.speed === 'fast' ? '未测的排在后面。' : ''}`;
    find('.as-jump').textContent = picks.length ? `查看 ${picks.length} 款 ↓` : '查看未匹配原因 ↓';
    const warning = find('#assistWarning');
    warning.hidden = filters.speed === 'any' || measured === preview.length;
    warning.textContent = `已录入 ${measured} / ${preview.length} 款候选的首字耗时。缺少实测时无法判断速度。`;
    find('#assistMatches').innerHTML = visible.map(row => resultRow(row, filters)).join('') ||
      `<li class="as-no-match">${filters.speed === 'two' && preview.length ? '没有实测首字在 2 秒内的记录。请录入耗时或放宽速度条件。' : '没有同时满足条件的标签记录。请放宽预算或必需能力。'}<button type="button" class="as-reset">重置筛选</button></li>`;
    const compare = find('[data-assist-compare]');
    compare.hidden = picks.length < 2;
    const group = picks.slice(0, 3);
    compare.href = '#/ai?compare=' + group.map(row => encodeURIComponent(row.item.id)).join(',');
    compare.textContent = picks.length > 3 ? '对比前 3 款' : `对比这 ${group.length} 款`;
    const more = find('#assistMore');
    more.hidden = picks.length <= 3;
    more.textContent = expanded ? '收起' : `查看全部 ${picks.length} 款`;
    more.setAttribute('aria-expanded', String(expanded));
    find('#assistCheck').textContent = hint;
    find('#assistMeasured').textContent = timings.size ? `（${timings.size}）` : '';
    find('#assistSamples').innerHTML = [...timings].map(([id, value]) =>
      `<li>${esc(catalog.get(id).name)} · ${value} 秒 <button type="button" data-clear-time="${esc(id)}" aria-label="移除 ${esc(catalog.get(id).name)} 的耗时">移除</button></li>`).join('');
  }

  function change() {
    expanded = false;
    test.open = filters.speed !== 'any';
    seconds.value = '';
    draw();
  }
  page.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const { task, clearTime } = button.dataset;
    if (tasks.has(task)) {
      filters.task = task;
      change();
    } else if (button.classList.contains('as-reset')) {
      for (const [key, input] of Object.entries(inputs)) filters[key] = input.value = 'any';
      filters.task = 'code';
      change();
      buttonList[0].focus();
    } else if (button.classList.contains('as-jump')) {
      const heading = find('#assistHeading');
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else if (button.id === 'assistMore') {
      expanded = !expanded;
      draw();
      if (!expanded) button.scrollIntoView({ block: 'nearest' });
    } else if (timings.has(clearTime)) {
      timings.delete(clearTime);
      draw();
      timeModel.focus();
    }
  }, { signal });
  for (const [key, input] of Object.entries(inputs)) {
    input.addEventListener('change', () => {
      filters[key] = input.value;
      change();
    }, { signal });
  }
  find('#assistTiming').addEventListener('submit', event => {
    event.preventDefault();
    const value = seconds.valueAsNumber;
    if (!catalog.has(timeModel.value) || !Number.isFinite(value) || !seconds.validity.valid) return;
    timings.set(timeModel.value, value);
    seconds.value = '';
    draw();
    timeModel.focus();
  }, { signal });
  change();
}
