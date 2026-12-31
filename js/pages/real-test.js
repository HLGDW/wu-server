import { aiSections, aiVisit } from './ai.js';
import { copyText, esc, publicLink } from '../utils.js';
import { tasks, domains, checkAnswer } from '../data/real-test-tasks.js';
import { snapshots, runs } from '../data/real-test-results.js';
import { methodology, reviews } from '../data/real-test-editorial.js';
import { aim, answerPair, base, cardLink, completeSamples, filterURL, parseFilters, perPage, scoreRows } from '../real-test/report.js';

const samples = completeSamples(snapshots, runs, tasks, methodology.sampleSize);
const taskLink = t => base + '/' + encodeURIComponent(t.id);
const indexOf = t => String(tasks.indexOf(t) + 1).padStart(2, '0');
const blindLink = t => base + '/blind?task=' + encodeURIComponent(t.id);
const back = `<a class="rt-back" data-route-back href="${base}">← 返回</a>`;
const help = `<a class="rt-text" href="${base}?view=method">判分方法</a><a class="rt-text" href="${base}?view=versions">版本记录</a>`;
const disclaimer = '样本小，不构成通用能力结论。';
const status = samples.length ? `${samples.length} 份完整模型快照` : '模型未实测';
const duration = n => n == null ? '未测' : (n / 1000).toFixed(2) + ' s';
const price = n => n == null ? '未核实' : n === 0 ? '$0' : n < .000001 ? '< $0.000001' : '$' + Number(n.toFixed(6));
const pct = n => Math.round(n * 100) + '%';
const copyBtn = (text = '复制链接') => `<button type="button" class="rt-text" data-rt-copy>${text}</button>`;

function sources() {
  return `<aside class="rt-sources" aria-label="来源与口径">
    <section><h3 class="badge-measured">HLGDW REAL TEST</h3>
      <p>v${esc(methodology.version)} · ${status}。只核对指定题目的答案。${disclaimer}</p>
      <div class="rt-actions">${help}</div></section>
    <section><h3 class="badge-thirdparty">第三方双榜</h3>
      <p>Artificial Analysis 与 Arena Text 各自计分，更新日期见双榜文件。</p>
      <div class="rt-actions"><a class="rt-text" href="#/ai">综合能力榜</a><a class="rt-text" href="#/ai/arena">人类盲测榜</a></div></section>
    <section><h3>编辑点评</h3>
      <p>题解由工作室编写。模型简评在双榜展开查看，个人成本与速度在决策台单独录入。</p>
      <a class="rt-text" href="#/ai-assistant">前往决策台</a></section>
  </aside>`;
}

function methodPage(versions) {
  return `${back}<h1>${versions ? '题库与实测版本' : '如何判分'}</h1>
    <div class="rt-reader">
      <h2>题库 v${esc(methodology.version)} · ${esc(methodology.date)}</h2>
      <p>${tasks.length} 道题，${domains.length} 个领域。答题时，输入只用于本页核对，不会上传或写入历史记录。</p>
      ${versions ? `<h2>已发布快照</h2>${samples.map(s =>
        `<p><a class="rt-text" href="${base}?model=${encodeURIComponent(s.id)}">${esc(s.name)} · ${esc(s.version)}</a>　${esc(s.runDate)}</p>`).join('') ||
        '<p>暂无完整模型快照。盲选中的两份解法均为编辑样例，不计入模型成绩。</p>'}`
      : `<h2>盲选与独立作答</h2>
        <p>每道题有两份随机排列的编辑解法。一份符合题意，另一份保留常见错误。选完会看到两者的区别。独立作答按题面标注的格式核对结果，不评价推导过程。</p>
        <h2>模型实测</h2>
        <p>每个模型版本、每道题重复 ${methodology.sampleSize} 次。只有完整记录才进入对照。自动判分每次答对计 1，错误计 0，按筛选范围取均值。人工评价未发布时不计分。缺失价格和耗时不按零处理。</p>
        <ul>${methodology.notes.map(line => `<li>${esc(line)}</li>`).join('')}</ul>`}
      <p>${disclaimer}</p><a class="rt-text" href="${base}">回到工程题库</a>
    </div>`;
}

function report(state) {
  if (!samples.length) return `<section class="rt-gap"><h2>模型实测</h2>
    <p>目前没有满足发布条件的模型记录。先复制题目给你常用的模型，再回到题目页核对结果。</p>
    <a class="rt-text" href="${base}?view=method">了解判分方法</a></section>`;
  return `<section class="rt-report"><div class="rt-line">
    <h2>模型实测</h2><div class="rt-actions">
      <label>模型快照<select data-filter="model"><option value="">全部快照</option>
      ${samples.map(s => `<option value="${esc(s.id)}"${s.id === state.model ? ' selected' : ''}>${esc(s.name)} · ${esc(s.version)}</option>`).join('')}</select></label>
      <label>排序<select data-filter="sort">${[['auto','正确率优先'],['latency','耗时短优先'],['cost','费用低优先']].map(([key,label]) =>
        `<option value="${key}"${state.sort === key ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
    </div></div><p>以下为所选领域内 ${state.list.length} 道题的逐次均值。耗时从发出请求算到完整返回，费用以美元表示。${disclaimer}</p>
    <div class="rt-grid rt-head"><span>版本与日期</span><span>正确率</span><span>耗时</span><span>费用</span></div>
    ${scoreRows(samples, state).map(row => `<div class="rt-grid">
      <span>${esc(row.name)}<small>${esc(row.version)} · ${esc(row.runDate)}</small></span><b>${pct(row.auto)}</b>
      <span>${duration(row.latency)}</span><span>${esc(price(row.cost))}</span></div>`).join('')}
    <p>展开单题可查三次运行的逐项记录与价格依据。</p></section>`;
}

function shelf(state) {
  const { domain, list, page, pages } = state;
  const visible = list.slice((page - 1) * perPage, page * perPage);
  return `<section class="rt-library" aria-labelledby="rt-list">
    <div class="rt-line"><h2 id="rt-list" tabindex="-1">工程题库</h2><span role="status">${esc(domain || '全部领域')} · ${list.length} 题</span></div>
    <div class="rt-filters" role="group" aria-label="按领域筛选">${['', ...domains].map(label =>
      `<button type="button" data-domain="${esc(label)}" aria-pressed="${label === domain}">${esc(label || '全部')}</button>`).join('')}</div>
    <ol class="rt-shelf">${visible.map(t => `<li>
      <a id="task-${esc(t.id)}" class="rt-open" href="${taskLink(t)}"><span>${indexOf(t)}</span><strong>${esc(t.title)}</strong><small>${esc(t.domain)}</small></a>
      <a class="rt-text" href="${blindLink(t)}" aria-label="盲选解法，${esc(t.title)}">盲选 <span aria-hidden="true">↗</span></a>
    </li>`).join('')}</ol>
    <div class="rt-line rt-pager"><div class="rt-actions">${copyBtn('复制题单链接')}</div>
      ${pages > 1 ? `<div class="rt-actions"><button type="button" class="rt-text" data-page="${page-1}" ${page === 1 ? 'disabled' : ''}>上一页</button>
      <span>${page} / ${pages}</span><button type="button" class="rt-text" data-page="${page+1}" ${page >= pages ? 'disabled' : ''}>下一页</button></div>` : ''}
    </div></section>${report(state)}`;
}

function overview(root, params, signal) {
  let state = parseFilters(params, domains, samples, tasks);
  root.innerHTML = `<header class="rt-banner">
    <img src="/assets/hero-ai2-960.webp" width="960" height="640" alt="" decoding="async">
    <div><h1><span lang="en">REAL TEST</span>工程 AI 实测</h1>
      <p>把问题交给模型，也给自己一次作答机会。</p>
      <div class="rt-actions"><a class="btn primary" href="${base}/blind">盲选解法</a>
        <a class="rt-text" href="${base}?view=method">看判分方法</a></div>
    </div>
    <p class="rt-edition">v${esc(methodology.version)}　${tasks.length} 题 ／ ${domains.length} 个领域 · ${status}</p>
  </header><div class="rt-panel">${shelf(state)}</div>${sources()}`;
  const panel = root.querySelector('.rt-panel');
  function filter(change) {
    const next = { ...state, page: 1, ...change };
    const hash = filterURL(next);
    history.replaceState(history.state, '', hash);
    state = parseFilters(new URLSearchParams(hash.split('?')[1]), domains, samples, tasks);
    panel.innerHTML = shelf(state);
  }
  panel.addEventListener('click', e => {
    const button = e.target.closest('[data-domain], [data-page]');
    if (!button) return;
    if (button.hasAttribute('data-domain')) {
      filter({ domain: button.dataset.domain });
      panel.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    } else {
      filter({ page: Number(button.dataset.page) });
      const title = panel.querySelector('h2');
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, { signal });
  panel.addEventListener('change', e => {
    const key = e.target.dataset.filter;
    if (key !== 'model' && key !== 'sort') return;
    filter({ [key]: e.target.value });
    panel.querySelector('[data-filter="' + key + '"]').focus({ preventScroll: true });
  }, { signal });
}

function editorial(taskId, snapshotId) {
  const review = reviews.find(r => r.publish === true && r.taskId === taskId && r.snapshotId === snapshotId);
  const ratings = [review?.raterA, review?.raterB].filter(n => Number.isInteger(n) && n >= 0 && n <= 4);
  if (!ratings.length) return '<p>人工评分未发布。</p>';
  const summary = ratings.length === 1 ? '单人评分 ' + ratings[0] :
    `双人评分 ${ratings.join('、')}，均值 ${(ratings[0] + ratings[1]) / 2}`;
  return `<p>${summary}（满分 4）。${esc(review.editorNote)}</p>`;
}

function runsFor(task) {
  if (!samples.length) return '<p class="rt-caption">模型未实测。当前只有可核对的编辑题解。</p>';
  return `<section class="rt-runs"><h2>逐次实测</h2>
    <p>自动评分，答对记 1，错误记 0。人工评分另列。${disclaimer}</p>
    ${samples.map(row => {
      const source = row.priceSource && row.priceDate
        ? esc(row.priceSource + ' · ' + row.priceDate) : '本轮价格未核实';
      return `<details><summary>${esc(row.name)} · ${esc(row.version)} · ${esc(row.runDate)}</summary>
        <p>价格依据　${source}</p>
        <ol>${row.byTask.get(task.id).map(run => `<li>得分 ${run.autoScore}　耗时 ${duration(run.latencyMs)}　费用 ${esc(price(run.costUSD))}
          <small>输出摘要 ${esc(run.outputHash.slice(0, 16))}…</small></li>`).join('')}</ol>
        ${editorial(task.id, row.id)}</details>`;
    }).join('')}</section>`;
}

function solution(task) {
  return `<p class="rt-key">参考答案　<strong>${esc(task.answer)}${task.unit ? ' ' + esc(task.unit) : ''}</strong></p>
    <p>${esc(task.explanation)}</p><p class="rt-caption">判据　${esc(task.rubric)}</p>`;
}

function question(task, blind) {
  const splitAt = task.domainId === 'verilog' ? task.prompt.indexOf('\n\n') : -1;
  const content = splitAt === -1 ? esc(task.prompt)
    : esc(task.prompt.slice(0, splitAt)) + '<code>' + esc(task.prompt.slice(splitAt + 2)) + '</code>';
  return `<header class="rt-question"><div class="rt-line">
      <span>${esc(task.domain)}　/　${esc(task.promptVersion)}</span>
      <button type="button" class="rt-text" data-rt-prompt="${esc(task.id)}">复制题目</button>
    </div>
    <h1 tabindex="-1">${blind ? '<span class="sr-only">解法盲选 · </span>' : ''}${esc(task.title)}</h1>
    <p class="rt-prompt">${content}</p>
    ${blind ? '' : `<p class="rt-caption" id="rt-format">作答格式　${esc(task.format)}</p>`}
  </header>`;
}

function practice(root, task, signal) {
  const next = tasks[(tasks.indexOf(task) + 1) % tasks.length];
  root.innerHTML = `<div class="rt-line">${back}<div class="rt-actions">${copyBtn('分享此题')}
      <button type="button" class="save-item" data-save="${taskLink(task)}" data-kind="AI 实测" data-title="${esc(task.title)}">收藏</button></div></div>
    <article class="rt-practice">${question(task, false)}
      <form class="rt-check" autocomplete="off">
        <label for="rt-answer">你的答案</label>
        <div><input type="text" aria-describedby="rt-format" id="rt-answer" required maxlength="160" spellcheck="false" autocapitalize="off" placeholder="填写结果">
          <button type="submit" class="btn primary">核对答案</button></div>
        <p role="status" id="rt-graded"></p>
        <p class="rt-caption">只在此页核对，不上传、不保存。</p>
      </form>
    </article>
    <details class="rt-solution"><summary>查看编辑题解与判据</summary>${solution(task)}</details>
    <div class="rt-line"><a class="rt-text" href="${blindLink(task)}">盲选这道题的解法</a>
      <a class="rt-text" href="${taskLink(next)}">下一题　${esc(next.title)} →</a></div>
    ${runsFor(task)}
    <div class="rt-actions"><a class="rt-text" href="#/ai-assistant?task=${aim(task.domain)}">按任务找候选模型</a>
      <a class="rt-text" href="${base}">全部题目</a></div>${sources()}`;
  const input = root.querySelector('#rt-answer');
  const output = root.querySelector('#rt-graded');
  const details = root.querySelector('.rt-solution');
  root.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    const correct = text && checkAnswer(task, text);
    output.className = correct ? 'rt-good' : 'rt-warn';
    output.textContent = !text ? '请填写结果。' : correct ? '答对了。展开题解可以核对推导。'
      : '与参考答案不符。检查题目条件与作答格式，或展开题解。';
    if (correct) details.open = true;
  }, { signal });
  input.addEventListener('input', () => { output.textContent = ''; }, { signal });
}

function blindRound(root, initial, signal) {
  // Retain the shuffled pair for this history entry, never the visitor's written answers.
  const { prior, rememberAI } = aiVisit();
  let round = prior?.round ?? 0;
  const order = [...tasks.slice(initial), ...tasks.slice(0, initial)];
  let choices, task;
  const history = prior?.history?.slice(0, round) ?? [];
  const letters = ['A', 'B'];
  const hits = () => history.filter(h => h.correct).length;
  function draw(restore = false) {
    task = order[round];
    choices = restore && prior ? prior.choices : answerPair(task);
    rememberAI({ round, history, choices });
    root.innerHTML = `<div class="rt-line">${back}<p class="rt-score" aria-live="polite">第 ${round + 1} / ${order.length} 题　答对 ${hits()} 题</p></div>
      <progress class="rt-progress" value="${round}" max="${order.length}" aria-label="已完成题数"></progress>
      <div class="rt-blind">${question(task, true)}
        <div class="rt-line"><h2>哪份解法成立？</h2><span>编辑样例 · 随机排序 · 不计入模型实测</span></div>
        <div class="rt-pair">${choices.map((choice, i) => `
          <button type="button" data-pick="${i}"><b>${letters[i]}</b><span>${esc(choice.text)}</span><small>选择 ${letters[i]}</small></button>`).join('')}
        </div>
        <div id="rt-reveal" tabindex="-1"></div>
        <div class="rt-line"><a class="rt-text" data-alone href="${taskLink(task)}">独立作答</a>
          <button type="button" class="rt-text" data-challenge>复制本题挑战链接</button></div>
      </div>`;
    if (restore && prior?.index != null) reveal(prior.index, true);
    if (round && !restore) {
      root.querySelector('h1').focus({ preventScroll: true });
      root.querySelector('.rt-score').scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  function reveal(index, restore = false) {
    if (history.length !== round || !choices[index]) return;
    const right = choices.findIndex(c => c.correct);
    const correct = right === index;
    history.push({ task, correct });
    rememberAI({ round, history, choices, index });
    const done = history.length === order.length;
    root.querySelector('progress').value = history.length;
    root.querySelector('.rt-score').textContent = `第 ${round + 1} / ${order.length} 题　答对 ${hits()} 题`;
    root.querySelectorAll('[data-pick]').forEach((button, i) => {
      button.disabled = true;
      button.dataset.result = i === right ? 'right' : 'wrong';
      button.querySelector('small').textContent = (index === i ? '已选 · ' : '') + (i === right ? '正确' : '有误');
    });
    const result = root.querySelector('#rt-reveal');
    const other = 1 - right;
    const pitfall = choices[other].feedback;
    result.innerHTML = `<h2 class="${correct ? 'rt-good' : 'rt-warn'}">${correct ? '答对了' : '再看一步'}，${letters[right]} 成立</h2>
      ${pitfall && pitfall !== task.explanation ? `<p>${letters[other]} 的误区　${esc(pitfall)}</p>` : ''}
      ${solution(task)}
      <div class="rt-actions"><button type="button" class="btn primary" data-next>${done ? '查看本轮结果' : '下一题 →'}</button>
        <a class="rt-text" href="#/ai-assistant?task=${aim(task.domain)}">按任务选模型</a></div>`;
    if (!restore) {
      result.focus({ preventScroll: true });
      result.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }
  function finish(restore = false) {
    rememberAI({ round, history });
    const score = hits() + ' / ' + order.length;
    const review = history.filter(h => !h.correct);
    const link = cardLink('ai-compare', '工程解法盲选', score, '个人答对题数 · ' + domains.length + ' 个领域', '编辑样例练习 · 非模型实测');
    root.innerHTML = `${back}<section class="rt-finish">
      <h1 tabindex="-1">工程解法盲选</h1><strong>${score}</strong>
      <p>${review.length ? '下面这些题值得再试一次。' : '全部答对。换成独立作答，再检验一次推导。'} 本轮进度仅保留在当前标签页，刷新后重置。</p>
      <div class="rt-actions">
        <a class="btn primary" href="${esc(link)}">把成绩带入创作台</a>
        <button type="button" class="rt-text" data-restart>再来一轮</button>
        <a class="rt-text" href="${base}">去题库</a></div>
      <ol>${review.map(({task:t}) => `<li><a class="rt-text" href="${taskLink(t)}">${esc(t.title)}</a></li>`).join('')}</ol>
      <p class="rt-caption">个人练习使用工作室编写的解法，不计入模型实测。</p></section>`;
    if (!restore) {
      root.querySelector('h1').focus({ preventScroll: true });
      root.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  root.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.hasAttribute('data-pick')) reveal(Number(btn.dataset.pick));
    if (btn.hasAttribute('data-next')) {
      round++;
      if (round === order.length) finish();
      else draw();
    }
    if (btn.hasAttribute('data-restart')) {
      round = 0;
      history.length = 0;
      draw();
      root.querySelector('h1').focus();
    }
    if (btn.hasAttribute('data-challenge')) copyText(publicLink(blindLink(task)), btn);
  }, { signal });
  if (round === order.length) finish(true);
  else draw(true);
}

export default function render(page, { key, params, signal }) {
  page.innerHTML = `<div class="ai-lab rt-wrap">${aiSections('ai/real-test')}<div class="rt-root"></div></div>`;
  const root = page.querySelector('.rt-root');
  const slug = key === 'ai/real-test' ? '' : key.slice('ai/real-test/'.length);
  const task = tasks.find(t => t.id === slug);
  const view = params.get('view');
  if (!tasks.length) {
    root.innerHTML = '<h1>工程 AI 实测</h1><p>题库暂不可用。</p><a class="rt-text" href="#/ai">返回双榜</a>';
    return;
  }
  if (slug === 'blind') blindRound(root, Math.max(0, tasks.findIndex(t => t.id === params.get('task'))), signal);
  else if (task) practice(root, task, signal);
  else if (slug) root.innerHTML = `<div class="error-state"><h1>未找到这道题</h1><a href="${base}">返回工程题库</a></div>`;
  else if (view === 'method' || view === 'versions') root.innerHTML = methodPage(view === 'versions');
  else overview(root, params, signal);
  root.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-rt-prompt')) {
      const prompt = tasks.find(t => t.id === button.dataset.rtPrompt);
      if (prompt) copyText(prompt.prompt + '\n\n作答格式　' + prompt.format, button);
    }
    if (button.hasAttribute('data-rt-copy')) {
      const filters = parseFilters(new URLSearchParams(location.hash.split('?')[1]), domains, samples, tasks);
      copyText(publicLink(task ? taskLink(task) : filterURL(filters)), button);
    }
  }, { signal });
}
