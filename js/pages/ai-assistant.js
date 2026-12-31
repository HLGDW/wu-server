import { getData } from '../api.js';
import { beijingDate, comparison, decisionPng, freshness, markdown, measurements, sampleOf } from '../decision.js';
import { copyText, esc, toast } from '../utils.js';
import { aiSections, aiVisit, followButton, makeCatalog, modelHref, modelId, sourceCredit } from './ai.js';
import { recordRanks } from '../ranks.js';
import { WORKFLOWS, workflowText } from '../flows.js';
import { matchesSearch } from '../search.js';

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

// 每个任务对应的 1–3 套工作流，按推荐顺序排列。键与 URL ?task= 保持一致。
const taskWorkflows = new Map([
  ['code', ['scope', 'code-review']],
  ['study', ['exam-plan', 'study-cards', 'error-log']],
  ['write', ['deck-outline', 'source-check']],
  ['image', ['poster-brief', 'storyboard']],
  ['math', ['error-log']],
  ['agent', ['agent-team']],
  ['long', ['source-check']],
  ['budget', ['file-plan', 'scope']]
]);

// 任务关键词与工作流别名共同参与匹配，补充映射之外的同类工作流。
const taskKeywords = new Map([
  ['code', ['写代码', '编程', '代码']],
  ['study', ['学习', '论文', '复习', '错题', '课件']],
  ['write', ['PPT', '演讲', '演示']],
  ['image', ['海报', '设计', '赛事', '图片', '视频', '分镜']],
  ['math', ['错题', '数学', '推理', '变式']],
  ['agent', ['Agent', '自动化', '代理', '多代理']],
  ['long', ['长文档', '研究', '核实', '查资料']],
  ['budget', ['文件', '整理', '低成本', '效率']]
]);

const flowById = new Map(WORKFLOWS.map(item => [item.id, item]));

export function workflowsFor(task) {
  const mapped = (taskWorkflows.get(task) || []).map(id => flowById.get(id)).filter(Boolean);
  const picked = mapped.slice(0, 3);
  if (picked.length >= 3) return picked;
  const keywords = taskKeywords.get(task) || [];
  // 只用别名判断同类工作流，避免示例正文里的偶然字词把无关项排进来。
  const matched = WORKFLOWS.filter(item => keywords.some(word => matchesSearch(word, item.aliases || [])));
  for (const item of matched) {
    if (picked.length >= 3) break;
    if (!picked.includes(item)) picked.push(item);
  }
  return picked;
}

function flowCard(item) {
  const href = '#/workflows?id=' + encodeURIComponent(item.id);
  return `<li class="as-flow" data-flow="${esc(item.id)}">
    <div class="as-flow-main">
      <h3>${esc(item.title)}</h3>
      <p class="as-flow-desc">${esc(item.desc)}</p>
    </div>
    <div class="as-flow-actions">
      <a class="as-flow-open" href="${href}">打开详情<span aria-hidden="true"> →</span><span class="sr-only">：${esc(item.title)}</span></a>
      <button type="button" class="as-flow-copy" data-assist-copy="${esc(item.id)}">复制指令</button>
    </div>
  </li>`;
}

const capabilities = new Map([
  ['any', '不限能力'], ['coding', '编程'], ['reasoning', '推理'], ['writing', '写作'],
  ['image', '多模态'], ['long', '长上下文'], ['agent', 'Agent'], ['open', '开源权重']
]);
const budgets = new Map([['any', '不限预算'], ['cheap', '实测单次更低优先'], ['prefer', '性价比优先'], ['value', '只看性价比标签']]);
const speeds = new Map([['any', '不限速度'], ['fast', '实测首字更快优先'], ['two', '实测首字 ≤ 2 秒']]);
const options = (choices, selected) => [...choices].map(([key, label]) =>
  `<option value="${key}"${key === selected ? ' selected' : ''}>${label}</option>`).join('');

export function shortlist(catalog, { task, budget = 'any', speed = 'any', ability = 'any' }, timings = new Map(), samples = new Map()) {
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
    const cost = samples.get(item.id)?.cost;
    answer.push({ item, matches, seconds, value, cost });
  }
  // 优先比较同一任务下匹配的明确偏好。模型名只负责稳定排序，不混算两榜分数。
  return answer.sort((a, b) =>
    (speed === 'fast' && (a.seconds ?? Infinity) - (b.seconds ?? Infinity)) ||
    (budget === 'cheap' && (a.cost ?? Infinity) - (b.cost ?? Infinity)) ||
    (budget === 'prefer' && Number(b.value) - Number(a.value)) ||
    b.matches.length - a.matches.length ||
    a.item.name.localeCompare(b.item.name, 'zh-CN', { numeric: true }));
}

function resultRow({ item, matches, seconds, value }, filters, checked) {
  const reasons = new Set(matches);
  if (['value', 'prefer'].includes(filters.budget) && value) reasons.add('性价比');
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
    <div class="as-pick-actions">
      <button type="button" data-decision-pick="${esc(item.id)}" aria-label="对比 ${esc(item.name)}" aria-pressed="${checked}">${checked ? '✓ 已选' : '＋ 对比'}</button>
      ${followButton(item)}
    </div>
  </li>`;
}

export default async function render(page, { signal, params }) {
  const data = await getData('llm-top20');
  if (signal.aborted) return;
  const catalog = makeCatalog(data.boards);
  recordRanks(data, modelId);
  const { prior, rememberAI } = aiVisit();
  const choice = (key, set, fallback = 'any') => {
    const value = prior?.[key] ?? params.get(key);
    return set.has(value) ? value : fallback;
  };
  const filters = { task: choice('task', tasks, 'code'), budget: choice('budget', budgets),
    speed: choice('speed', speeds), ability: choice('ability', capabilities) };
  // 按任务分开实测样本，绝不写到浏览记录、收藏或链接中。
  const tasksMeasured = new Map();
  let custom = null;
  let group = [];
  let report;
  let editing = false;
  let officialTrials = null;
  let unavailable = false;
  function currentSamples() {
    if (!tasksMeasured.has(filters.task)) tasksMeasured.set(filters.task, new Map());
    return tasksMeasured.get(filters.task);
  }
  let expanded = !!prior?.expanded;
  page.innerHTML = `<div class="ai-lab ai-assistant">
    ${aiSections('ai-assistant')}
    <header class="ai-title">
      <div><h1>AI 决策台 <span>2.0</span></h1>
        <p>按任务初筛，再比较成本和首字耗时。</p>
      </div>
      <button type="button" class="save-item" data-save="#/ai-assistant" data-kind="工具" data-title="AI 决策台">收藏</button>
    </header>
    <div class="as-columns">
      <section class="as-controls" aria-labelledby="asTaskHeading">
        <h2 id="asTaskHeading">你想做什么？</h2>
        <div class="as-tasks" role="group" aria-label="选择用途">
          ${[...tasks].map(([id, [label]]) => `<button type="button" data-task="${id}" aria-pressed="${filters.task === id}">${label}</button>`).join('')}
        </div>
        <div class="as-mobile-pick" id="assistMobilePick" aria-label="候选预览"></div>
        <label>预算<select id="assistBudget">${options(budgets, filters.budget)}</select></label>
        <label>速度<select id="assistSpeed">${options(speeds, filters.speed)}</select></label>
        <label>必需能力<select id="assistCapability">${options(capabilities, filters.ability)}</select></label>
        <details id="assistTest">
          <summary>录入成本与首字耗时<span id="assistMeasured"></span></summary>
          <p>请用同一平台、网络和问题实测。至少填一项，按任务分开保存，离开本页即清除。</p>
          <form id="assistTiming" autocomplete="off">
            <label>模型<select id="assistModel" aria-label="实测模型"></select></label>
            <label>首字<input type="number" min="0.001" max="3600" step="0.001" id="assistSeconds" inputmode="decimal" aria-label="首字耗时（秒）" placeholder="秒"></label>
            <label>成本<input type="number" min="0" max="1000000" step="0.000001" id="assistCost" inputmode="decimal" aria-label="单次成本（人民币元）" placeholder="元 / 次"></label>
            <button type="submit" class="btn ghost">保存实测</button>
            <p role="status" id="assistSaved"></p>
          </form>
          <ul id="assistSamples"></ul>
        </details>
        <button type="button" class="as-reset">重置筛选</button>
        <a href="#/store/scores" class="ai-link">下载 AI 实测评分表</a>
        <p class="as-note">想核对答案？从<a href="#/ai/real-test" class="ai-link">工程实测题库</a>复制同一道题。题库成绩与个人录入分开显示。</p>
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
          <button type="button" id="decisionJump" class="btn primary" aria-controls="decisionTable" hidden></button>
          <button type="button" id="assistMore" aria-controls="assistMatches" hidden></button>
        </div>
        <section id="decisionTable" aria-labelledby="decisionHeading" hidden>
          <div class="ai-line">
            <h2 id="decisionHeading" tabindex="-1">实测对照</h2>
            <a class="ai-link" data-assist-compare hidden>查看双榜参数 →</a>
          </div>
          <p class="as-note">前三项由你录入或估算，离开此页后清除。本站题库结果单列，仅供参考。</p>
          <label class="as-runs">预计调用<input type="number" min="1" max="1000000" step="1" id="assistRuns" autocomplete="off" inputmode="numeric" placeholder="输入次数" aria-label="预计调用次数">次</label>
          <div id="decisionRows"></div>
          <p id="decisionSummary" role="status"></p>
          <label class="as-choice">我的选择<select id="decisionChoice"></select></label>
          <div class="ai-actions">
            <button class="btn primary" type="button" id="decisionPng">下载 PNG 决策卡</button>
            <button class="btn ghost" type="button" id="decisionMarkdown">下载 Markdown</button>
            <a class="ai-link" id="assistStudio">用候选名单制作对比卡</a>
          </div>
          <p class="as-note">导出含所选模型、已保存的实测值和配套工作流。仅在本机生成。</p>
        </section>
        <section class="as-flows" id="assistWorkflows" aria-labelledby="assistFlowsHeading" hidden>
          <div class="as-flows-head">
            <h2 id="assistFlowsHeading">配套工作流</h2>
            <a class="ai-link" href="#/workflows">查看全部工作流 →</a>
          </div>
          <p class="as-flows-note" id="assistFlowsNote"></p>
          <ul class="as-flow-list"></ul>
        </section>
        <div class="as-caveat"><h3>试用时留意</h3><p id="assistCheck"></p></div>
      </section>
    </div>
    <div class="as-source">
      <p>日期均按北京时间显示。榜单文件同步于 ${esc(data.updatedAt || '未知日期')}（${freshness(data.updatedAt)}）。数据来自 ${sourceCredit('aa', data.boards.aa)} 和 ${sourceCredit('arena', data.boards.arena)}。</p>
      <p>同一推理档位合并标签，分别列出两榜名次。性价比是站内标签，价格与耗时仅参考个人录入。</p>
    </div>
  </div>`;
  const find = selector => page.querySelector(selector);
  const inputs = { budget: find('#assistBudget'), speed: find('#assistSpeed'), ability: find('#assistCapability') };
  const buttonList = page.querySelectorAll('.as-tasks [data-task]');
  const timeModel = find('#assistModel');
  const seconds = find('#assistSeconds');
  const test = find('#assistTest');
  const cost = find('#assistCost');
  const runs = find('#assistRuns');
  const choiceInput = find('#decisionChoice');
  const feedback = find('#assistSaved');
  const all = [...catalog.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));

  function draw() {
    rememberAI({ ...filters, expanded });
    buttonList.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.task === filters.task)));
    const [label, tags, hint] = tasks.get(filters.task);
    const samples = currentSamples();
    const timings = new Map([...samples].map(([id, sample]) => [id, sample.seconds]));
    const picks = shortlist(catalog, filters, timings, samples);
    group = custom ? picks.filter(row => custom.has(row.item.id)) : picks.slice(0, 3);
    const visible = expanded ? picks : picks.filter((row, i) => i < 3 || group.includes(row));
    const preview = shortlist(catalog, { ...filters, speed: 'any' }, timings, samples);
    const timingIds = new Set(preview.map(pick => pick.item.id));
    const sampleChoices = [...preview.map(pick => pick.item), ...all.filter(item => !timingIds.has(item.id))];
    const selected = timeModel.value;
    timeModel.innerHTML = sampleChoices.map(item =>
      `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
    if (catalog.has(selected)) timeModel.value = selected;
    if (timeModel.value !== selected) loadForm();
    const measured = preview.filter(pick => pick.seconds).length;
    find('#assistCount').textContent = `${label} · ${picks.length} 款匹配`;
    const priority = [
      filters.speed === 'fast' && '实测首字耗时',
      filters.budget === 'cheap' && '实测单次成本',
      filters.budget === 'prefer' && '性价比标签',
      tags.length > 1 && '任务标签匹配数',
      '模型名称'
    ].filter(Boolean);
    find('#assistRule').textContent = `匹配「${tags.join('」或「')}」，按${priority.join('、')}排序。${filters.speed === 'fast' || filters.budget === 'cheap' ? '未测的排在后面。' : ''}最多对比 3 款。`;
    const warning = find('#assistWarning');
    warning.hidden = filters.speed === 'any' || measured === preview.length;
    warning.textContent = `已录入 ${measured} / ${preview.length} 款候选的首字耗时。缺少实测时无法判断速度。`;
    find('#assistMatches').innerHTML = visible.map(row => resultRow(row, filters, group.includes(row))).join('') ||
      `<li class="as-no-match">${filters.speed === 'two' && preview.length ? '没有实测首字在 2 秒内的记录。请录入耗时或放宽速度条件。' : '没有同时满足条件的标签记录。请放宽预算或必需能力。'}<button type="button" class="as-reset">重置筛选</button></li>`;
    const compare = find('[data-assist-compare]');
    const jump = find('#decisionJump');
    jump.hidden = !group.length;
    jump.textContent = `实测对照 · ${group.length} 款 ↓`;
    compare.hidden = group.length < 2;
    compare.href = '#/ai?compare=' + group.map(row => encodeURIComponent(row.item.id)).join(',');
    const previous = choiceInput.value;
    choiceInput.innerHTML = '<option value="">暂不指定，保留候选</option>' + group.map(({ item }) =>
      `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
    if (group.some(row => row.item.id === previous)) choiceInput.value = previous;
    decision();
    const more = find('#assistMore');
    more.hidden = picks.length <= 3;
    more.textContent = expanded ? '收起' : `查看全部 ${picks.length} 款`;
    more.setAttribute('aria-expanded', String(expanded));
    find('#assistCheck').textContent = hint;
    find('#assistMeasured').textContent = samples.size ? `（${samples.size}）` : '';
    find('#assistSamples').innerHTML = [...samples].map(([id, sample]) =>
      `<li>${esc(catalog.get(id).name)} · ${sample.seconds ?? '—'} 秒 · ${sample.cost ?? '—'} 元
        <button type="button" data-clear-time="${esc(id)}" aria-label="移除 ${esc(catalog.get(id).name)} 的实测">移除</button></li>`).join('');
    const mobilePick = find('#assistMobilePick');
    const top = picks[0];
    mobilePick.innerHTML = top
      ? `<p class="as-mp-text">候选 <a href="${esc(modelHref(top.item.id))}">${esc(top.item.name)}</a><span>共 ${picks.length} 款匹配</span></p>
          <button type="button" class="as-mp-jump" data-assist-jump aria-controls="assistMatches">查看候选 ↓</button>`
      : `<p class="as-mp-text">当前条件暂无匹配模型</p>
          <button type="button" class="as-mp-jump" data-assist-jump aria-controls="assistMatches">查看原因 →</button>`;
    const panel = find('#assistWorkflows');
    if (panel.dataset.task !== filters.task) {
      panel.dataset.task = filters.task;
      const flows = workflowsFor(filters.task);
      find('#assistFlowsNote').textContent = `为「${label}」选了 ${flows.length} 套指令，打开即可填入材料。`;
      find('.as-flow-list').innerHTML = flows.map(flowCard).join('');
      panel.hidden = flows.length === 0;
    }
  }

  function metric(label, value) {
    const length = String(value).length;
    const style = value === '—' ? 'as-missing' : length > 9 ? 'as-large' : length > 6 ? 'as-long' : '';
    return `<div><dt>${label}</dt><dd class="${style}">${esc(value)}</dd></div>`;
  }

  function decision() {
    find('#decisionTable').hidden = !group.length;
    if (!group.length) { report = null; return; }
    const count = runs.validity.valid && runs.value !== '' ? runs.valueAsNumber : null;
    const rows = measurements(group, currentSamples(), count);
    const [label, , hint] = tasks.get(filters.task);
    const choice = rows.find(row => row.id === choiceInput.value);
    find('#assistStudio').href = '#/studio/ai-compare?' + new URLSearchParams({
      title: label, value: 'SHORTLIST', detail: rows.map(row => row.name).join(' · '),
      note: '个人候选名单 · 不含个人实测值'
    });
    report = { rows, choice, label, hint, runs: count, created: beijingDate(),
      date: data.updatedAt || '未知日期', boards: data.boards, flows: workflowsFor(filters.task),
      filters: [budgets.get(filters.budget), speeds.get(filters.speed), capabilities.get(filters.ability)].join(' · ') };
    find('#decisionRows').innerHTML = rows.map(row => `
      <article class="as-reading" data-measure="${esc(row.id)}">
        <div class="as-reading-head">
          <h3>${esc(row.name)}</h3>
          <button type="button" data-benchmark="${esc(row.id)}" aria-label="录入 ${esc(row.name)} 实测">${row.date ? '修改' : '录入'}实测</button>
        </div>
        <dl>
          ${metric('首字 / 秒', row.seconds)}
          ${metric('单次 / 元', row.cost)}
          ${metric('预计合计 / 元', row.total)}
        </dl>
        <p class="as-note" data-reference>本站工程题库 · 读取中</p>
        ${row.date ? `<p class="as-note">个人录入 · ${row.date}</p>` : ''}
      </article>`).join('');
    updateReferences();
    find('#decisionSummary').textContent = runs.validity.valid ? comparison(rows) : '次数请填 1 到 1000000 之间的整数。';
  }

  function updateReferences() {
    if (!officialTrials && !unavailable) return;
    for (const node of page.querySelectorAll('[data-reference]')) {
      const sample = officialTrials?.find(s => s.modelId === node.closest('[data-measure]').dataset.measure);
      if (!sample) {
        node.textContent = unavailable ? '本站题库暂时不可用' : '本站工程题库 · 未实测';
        continue;
      }
      const query = new URLSearchParams({ model: sample.id });
      node.innerHTML = `<a class="ai-link" href="#/ai/real-test?${esc(query)}">本站工程题库 · 正确率 ${Math.round(sample.auto * 100)}%</a>　${esc(sample.version)} · ${esc(sample.runDate)}`;
    }
  }

  function loadForm() {
    const sample = currentSamples().get(timeModel.value);
    seconds.value = sample?.seconds ?? '';
    cost.value = sample?.cost ?? '';
    feedback.textContent = '';
  }

  function change() {
    expanded = false;
    custom = null;
    editing = false;
    test.open = filters.speed !== 'any' || filters.budget === 'cheap';
    timeModel.value = '';
    choiceInput.value = '';
    draw();
  }

  async function download(button) {
    if (!report || !runs.reportValidity()) return;
    const png = button.id === 'decisionPng';
    button.disabled = true;
    try {
      const snapshot = { ...report, created: beijingDate() };
      const blob = png ? await decisionPng(snapshot) :
        new Blob([markdown(snapshot)], { type: 'text/markdown;charset=utf-8' });
      if (signal.aborted) return;
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = `HLGDW-${snapshot.label}-${snapshot.created}.${png ? 'png' : 'md'}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      toast('导出失败，请重试或下载另一种格式');
    } finally { button.disabled = false; }
  }

  function jumpToDecision() {
    const heading = find('#decisionHeading');
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  page.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const { task, clearTime, assistCopy, decisionPick, benchmark } = button.dataset;
    if (tasks.has(task)) {
      if (task !== filters.task) runs.value = '';
      filters.task = task;
      change();
    } else if (button.classList.contains('as-reset')) {
      for (const [key, input] of Object.entries(inputs)) filters[key] = input.value = 'any';
      filters.task = 'code';
      runs.value = '';
      change();
      buttonList[0].focus();
    } else if ('assistJump' in button.dataset) {
      const heading = find('#assistHeading');
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else if (button.id === 'decisionPng' || button.id === 'decisionMarkdown') {
      download(button);
    } else if (button.id === 'decisionJump') {
      jumpToDecision();
    } else if (benchmark) {
      editing = true;
      test.open = true;
      timeModel.value = benchmark;
      loadForm();
      seconds.focus({ preventScroll: true });
      test.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else if (decisionPick) {
      custom = new Set(group.map(row => row.item.id));
      if (custom.has(decisionPick)) custom.delete(decisionPick);
      else if (custom.size < 3) custom.add(decisionPick);
      else return toast('已选 3 款，先取消一款再加入');
      draw();
      [...page.querySelectorAll('[data-decision-pick]')].find(el =>
        el.dataset.decisionPick === decisionPick)?.focus({ preventScroll: true });
    } else if (assistCopy) {
      const item = flowById.get(assistCopy);
      if (item) copyText(workflowText(item), button);
    } else if (button.id === 'assistMore') {
      expanded = !expanded;
      draw();
      if (!expanded) button.scrollIntoView({ block: 'nearest' });
    } else if (clearTime && currentSamples().delete(clearTime)) {
      draw();
      loadForm();
      timeModel.focus();
    }
  }, { signal });
  for (const [key, input] of Object.entries(inputs)) {
    input.addEventListener('change', () => {
      filters[key] = input.value;
      change();
    }, { signal });
  }
  timeModel.addEventListener('change', loadForm, { signal });
  runs.addEventListener('input', decision, { signal });
  choiceInput.addEventListener('change', decision, { signal });
  find('#assistTiming').addEventListener('submit', event => {
    event.preventDefault();
    const sample = sampleOf(seconds.value, cost.value);
    if (!sample || !catalog.has(timeModel.value)) {
      feedback.textContent = '至少填一项有效的实测值。';
      seconds.focus();
      return;
    }
    const id = timeModel.value;
    currentSamples().set(id, sample);
    draw();
    feedback.textContent = `已保存 ${catalog.get(id).name}。`;
    if (editing && group.length) jumpToDecision();
    else timeModel.focus();
    editing = false;
  }, { signal });
  test.open = filters.speed !== 'any' || filters.budget === 'cheap';
  draw();
  // Missing local releases do not block the shortlist or change how personal samples are ranked.
  try {
    const { snapshots, runs: trials } = await import('../data/real-test-results.js');
    if (signal.aborted) return;
    officialTrials = [];
    if (snapshots.length) {
      const [{ tasks: list }, { completeSamples, scoreRows }] = await Promise.all([
        import('../data/real-test-tasks.js'), import('../real-test/report.js')
      ]);
      if (signal.aborted) return;
      officialTrials = scoreRows(completeSamples(snapshots, trials, list), { list, sort: 'auto' })
        .sort((a, b) => b.runDate.localeCompare(a.runDate));
    }
  } catch { unavailable = true; }
  if (!signal.aborted) updateReferences();
}
