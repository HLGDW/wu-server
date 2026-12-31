import { esc } from '../utils.js';
import {
  TRAINING_KEY, TRAINING_LIMIT, EVENTS, TIMINGS, parseTraining, readTraining,
  validTraining, newTrainingId, byDate, localDate, seconds
} from '../training-log.js';

const views = { log: '记一组', calendar: '赛历', results: '赛果' };
const options = (items, selected) => Object.entries(items).map(([key, label]) =>
  `<option value="${key}"${key === selected ? ' selected' : ''}>${esc(label)}</option>`).join('');

export function modeParams(params) {
  const tab = params.get('view');
  const meet = params.get('meet') || '';
  return { tab: Object.hasOwn(views, tab) ? tab : meet ? 'calendar' : 'log', meet };
}

// Repetitions may have identical measured times. Give each one a distinct
// day-local note so the training log and CSV importer can still identify it.
export function addRep(previous, fields, id, date) {
  const entries = readTraining(previous);
  if (!entries) throw new Error('训练记录格式异常，已保留原数据。请到我的空间还原备份。');
  if (entries.length >= TRAINING_LIMIT) throw new Error('训练记录已满，请先到训练日导出。');
  const notes = new Set(entries.filter(r => r.date === date).map(r => r.note));
  let rep = 1;
  while (notes.has('跑道快记 ' + rep)) rep++;
  const row = parseTraining({ ...fields, sets: '1', wind: '', note: '跑道快记 ' + rep, date }, id, date);
  const rows = [row, ...entries].sort(byDate);
  if (!validTraining(rows)) throw new Error('保存失败，请重试。');
  return { row, rows };
}

export function restClock(remainingMs) {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const pair = n => String(n).padStart(2, '0');
  return pair(Math.floor(seconds / 60)) + ':' + pair(seconds % 60);
}

function restTimer(view, signal) {
  const clock = view.querySelector('#tm-clock');
  const toggle = view.querySelector('#tm-start');
  const reset = view.querySelector('#tm-reset');
  const length = view.querySelector('#tm-length');
  const status = view.querySelector('#tm-rest-status');
  let timer, deadline, left;
  function render() {
    clearTimeout(timer);
    if (deadline) {
      left = Math.max(0, deadline - Date.now());
      if (!left) {
        deadline = 0;
        status.textContent = '休息结束';
      } else if (!document.hidden) {
        timer = setTimeout(render, left % 1000 || 1000);
      }
    }
    clock.textContent = restClock(left);
    toggle.textContent = deadline ? '暂停' : !left ? '再来一次' :
      left < Number(length.value) * 1000 ? '继续' : '开始休息';
  }
  function clear() {
    deadline = 0;
    left = Number(length.value) * 1000;
    status.textContent = '';
    render();
  }
  clear();
  toggle.addEventListener('click', () => {
    if (deadline) {
      left = Math.max(0, deadline - Date.now());
      deadline = 0;
      status.textContent = left ? '已暂停' : '休息结束';
    } else {
      deadline = Date.now() + (left || Number(length.value) * 1000);
      status.textContent = '静音倒计时';
    }
    render();
  });
  length.addEventListener('change', clear);
  reset.addEventListener('click', clear);
  document.addEventListener('visibilitychange', render, { signal });
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
}

function screenLock(view, signal) {
  const btn = view.querySelector('#tm-wake');
  const hint = view.querySelector('#tm-wake-note');
  let request;
  function release() {
    const old = request;
    request = null;
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = '保持常亮';
    hint.textContent = '屏幕常亮已关闭。';
    if (old && !old.released) old.release().catch(() => {});
  }
  if (!navigator.wakeLock?.request) {
    btn.hidden = true;
    hint.textContent = '此浏览器不支持屏幕常亮，仍可正常记组。';
    return;
  }
  btn.addEventListener('click', async () => {
    if (request) return release();
    btn.disabled = true;
    try {
      request = await navigator.wakeLock.request('screen');
      if (signal.aborted || document.hidden || request.released) return release();
      request.addEventListener('release', e => {
        if (request === e.target) release();
      }, { signal, once: true });
      btn.setAttribute('aria-pressed', 'true');
      btn.textContent = '关闭常亮';
      hint.textContent = '离开此页或切到后台时关闭。';
    } catch {
      hint.textContent = '未能开启常亮，仍可正常记组。';
    } finally { btn.disabled = false; }
  });
  signal.addEventListener('abort', release, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && request) release();
  }, { signal });
}

function quickLog(view, signal) {
  const form = view.querySelector('#tm-form');
  const summary = view.querySelector('#tm-today');
  const status = view.querySelector('#tm-status');
  const undo = view.querySelector('#tm-undo');
  const field = form.elements.namedItem('seconds');
  let last;
  function read() {
    try { return localStorage.getItem(TRAINING_KEY) ?? '[]'; }
    catch { return null; }
  }
  function draw() {
    const raw = read();
    const rows = readTraining(raw);
    const today = (rows ?? []).filter(r => r.date === localDate());
    const count = today.reduce((total,r) => total + r.sets, 0);
    const meters = today.reduce((total,r) => total + r.sets * r.distance, 0);
    summary.textContent = '今天  ' + count + ' 组 · ' + meters.toLocaleString('zh-CN') + ' 米';
    if (!rows) {
      summary.textContent = '本机记录无法读取';
      status.textContent = raw === null ? '请检查浏览器的存储权限。' : '记录损坏，已保留原数据。请先还原备份。';
    }
    form.querySelector('[type=submit]').disabled = !rows;
    undo.hidden = !last || last.after !== raw;
  }
  function write(before, after) {
    if (before === null || read() !== before) throw new Error('记录有变化，请核对后重试。');
    try { localStorage.setItem(TRAINING_KEY, after); }
    catch { throw new Error('未保存，请检查浏览器存储权限和空间。'); }
    window.dispatchEvent(new Event('hlgdw:training'));
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const before = read();
      const { row, rows } = addRep(before, Object.fromEntries(new FormData(form)), newTrainingId(), localDate());
      const after = JSON.stringify(rows);
      write(before, after);
      last = { before, after };
      field.value = '';
      field.removeAttribute('aria-invalid');
      status.textContent = `已记入训练日 · ${row.distance} 米 ${seconds(row.cs)} 秒`;
      draw();
    } catch (err) {
      status.textContent = err.message;
      if (err.message.includes('用时')) {
        field.setAttribute('aria-invalid', 'true');
        field.focus();
      }
    }
  });
  undo.addEventListener('click', () => {
    if (!last) return;
    try {
      write(last.after, last.before);
      status.textContent = '已撤销上一组。';
      last = null;
      field.focus();
    } catch (err) { status.textContent = err.message; }
    draw();
  });
  window.addEventListener('storage', e => {
    if (!e.key || e.key === TRAINING_KEY) {
      last = null;
      status.textContent = '本机的训练记录已更新。';
      draw();
    }
  }, { signal });
  document.addEventListener('visibilitychange', draw, { signal });
  draw();
}

function logPanel() {
  return `<div class="tm-practice">
    <div>
      <h2 id="tm-today"></h2>
      <form id="tm-form" novalidate>
        <div class="tm-pair">
          <label>项目<select name="event">${options(EVENTS)}</select></label>
          <label>计时方式<select name="timing">${options(TIMINGS)}</select></label>
        </div>
        <div class="tm-pair">
          <label>距离（米）<input name="distance" type="text" inputmode="numeric" value="100" required maxlength="6"></label>
          <label>用时（秒）<input name="seconds" type="text" inputmode="decimal" autocomplete="off" placeholder="12.00" maxlength="8" aria-describedby="tm-status" required></label>
        </div>
        <button type="submit">保存这一组</button>
        <div class="tm-saved"><p role="status" id="tm-status">仅存当前浏览器，和训练日共用记录。</p>
          <button id="tm-undo" type="button" hidden>撤销</button></div>
      </form>
    </div>
    <section class="tm-clock-panel" aria-labelledby="tm-rest">
      <div class="tm-head"><h2 id="tm-rest">组间休息</h2>
        <select id="tm-length" aria-label="休息时长（调整后重置）">
          ${options({30:'30 秒',60:'1 分钟',90:'90 秒',120:'2 分钟',180:'3 分钟',300:'5 分钟'},'90')}</select></div>
      <div id="tm-clock" role="timer" aria-label="剩余休息时间"></div>
      <div class="tm-pair"><button id="tm-start"></button><button id="tm-reset">重置</button></div>
      <p class="tm-note" id="tm-rest-status" role="status"></p>
    </section>
  </div>`;
}

function reader(tab, meet, { athletes, meets }) {
  const selected = meets.find(row => row.slug === meet);
  const top = tab === 'calendar' ? '2027 焦点赛历' : selected ? '本站赛果' : '历史赛果选读';
  const label = tab === 'calendar' ? '比赛日按主办地日期展示。' :
    selected ? '尚未收录这场比赛的正式成绩。' : '来自运动员档案的已核实成绩，非实时播报。';
  const head = `<h2>${top}</h2><p class="tm-note">${label}</p>`;
  if (tab === 'calendar' || selected) {
    return head + (selected ? [selected] : meets).map(m =>
      `<a class="tm-entry" href="#/meets/${esc(m.slug)}">
        <div><time datetime="${esc(m.startDate)}">${esc(m.startDate.slice(5).replace('-', '.'))}</time>
        ${m.startDate !== m.endDate ? ' — ' + esc(m.endDate.slice(5).replace('-', '.')) : ''}</div>
        <div><strong>${esc(m.name)} ↗</strong><span>${esc(m.location)} · 赛程与来源</span></div>
      </a>`).join('') + (selected ? `<a href="#/track-mode?view=${tab}">查看全部${views[tab]} →</a>` : '');
  }
  const marks = athletes.flatMap(a => a.results.map(r => ({ ...r, athlete: a })));
  return head + marks.sort((a,b) => b.date.localeCompare(a.date)).map(r =>
    `<a class="tm-entry" href="#/athletes/${esc(r.athlete.slug)}">
      <div>${esc(r.mark)} <small>${esc(r.athlete.unit)}</small></div>
      <div><strong>${esc(r.athlete.name)} · ${esc(r.event)}</strong>
        <span>${esc(r.meet)} · ${esc(r.date)} ↗</span></div>
    </a>`).join('');
}

export default async function render(view, { params, signal }) {
  const { tab, meet } = modeParams(params);
  view.innerHTML = `<section class="tm">
    <header class="tm-head"><h1>跑道模式</h1><a href="#/training">返回训练日 ↗</a></header>
    <p class="tm-wide tm-note">在手机上打开此页，可单手快记训练、计时休息。</p>
    <div class="tm-tabs" role="group" aria-label="切换跑道模式">
      ${Object.entries(views).map(([key, name]) => `<button data-tm="${key}">${name}</button>`).join('')}
    </div>
    <div id="tm-log" hidden>${logPanel()}</div>
    <div id="tm-events" hidden></div>
    <div class="tm-access"><button id="tm-wake" aria-pressed="false">保持常亮</button>
      <p id="tm-wake-note" role="status">静音计时，离开此页后停止。</p>
      <a href="#/track?tab=calendar">田径频道 ↗</a></div>
  </section>`;
  const log = view.querySelector('#tm-log');
  const board = view.querySelector('#tm-events');
  const buttons = view.querySelectorAll('[data-tm]');
  quickLog(view, signal);
  restTimer(view, signal);
  screenLock(view, signal);
  let active;
  async function switchTo(key, push) {
    active = key;
    for (const btn of buttons) btn.setAttribute('aria-pressed', String(btn.dataset.tm === key));
    log.hidden = key !== 'log';
    board.hidden = !log.hidden;
    if (push) {
      const query = key === 'log' ? '' : '?view=' + key + (meet ? '&meet=' + encodeURIComponent(meet) : '');
      history.replaceState(history.state, '', '#/track-mode' + query);
    }
    if (!board.hidden) {
      board.innerHTML = '<p role="status">正在读取赛场资料…</p>';
      try {
        const data = await import('../data/sports.js');
        if (!signal.aborted && active === key) board.innerHTML = reader(key, meet, data);
      } catch {
        if (signal.aborted || active !== key) return;
        board.innerHTML = '<p role="status">暂时无法读取资料。联网后可重试。</p><button>重试</button>';
        board.querySelector('button').addEventListener('click', () => switchTo(key, false));
      }
    }
  }
  for (const btn of buttons) btn.addEventListener('click', () => switchTo(btn.dataset.tm, true));
  await switchTo(tab, false);
}
