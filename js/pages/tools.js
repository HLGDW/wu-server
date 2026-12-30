import { CALENDAR_2027, meetStatus } from './track.js';
import { esc } from '../utils.js';

const pad = n => String(n).padStart(2, '0');
const decimal = value => /^\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value) : NaN;
function check(ok, message) {
  if (!ok) throw new RangeError(message);
}

export function seconds(value, label = '用时') {
  const parts = value.trim().replaceAll('：', ':').split(':');
  const sec = parts.pop();
  const result = parts.reduce((sum, part) => sum * 60 + Number(part), 0) * 60 + decimal(sec);
  check(parts.length <= 2 && parts.every(t => /^\d+$/.test(t)) &&
    (parts.length < 2 || +parts[1] < 60) && (!parts.length || +sec < 60) &&
    /^\d+(\.\d{1,2})?$/.test(sec) && result >= .01 && result <= 86400,
    label + '请填秒数或分:秒，最多两位小数，范围为 0.01 秒至 24 小时。');
  return Math.round(result * 100) / 100;
}

function clock(sec, precision = 2) {
  const unit = 10 ** precision;
  const ticks = Math.round(sec * unit);
  const total = Math.floor(ticks / unit);
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  return (h ? h + ':' + pad(m) : m) + ':' + pad(total % 60) +
    (precision ? '.' + pad(ticks % unit) : '');
}

const distance = (value, label = '距离') => {
  const n = decimal(value);
  check(n >= 1 && n <= 200000, label + '请填 1 至 200000 米之间的数。');
  return n;
};
const input = (id, label, value, numeric = false) => `<label for="${id}">${label}
  <input id="${id}" type="text" maxlength="14" autocomplete="off" spellcheck="false"
  ${numeric ? 'inputmode="decimal"' : ''} value="${value}"></label>`;
const select = (id, label, options) => `<label for="${id}">${label}<select id="${id}">
  ${options.map(([k, text]) => `<option value="${k}">${esc(text)}</option>`).join('')}</select></label>`;
const metric = (label, value, unit = '') => `<p>${label}</p><strong>${value}</strong> <small>${unit}</small>`;
const stats = pairs => `<dl>${pairs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const timeNote = '可填秒数、分:秒或时:分:秒，秒数最多保留两位小数。';

const tools = {
  pace: {
    label: '配速换算', title: '配速与速度换算',
    fields: select('pace-mode', '按什么换算', [['time', '距离和用时'], ['pace', '每公里配速'], ['speed', '时速']]) +
      input('pace-distance', '距离（米）', 5000, true) + input('pace-time', '用时', '25:00') +
      input('pace-lap', '每公里配速（分:秒）', '5:00') + input('pace-speed', '时速（km/h）', '12', true),
    note: timeNote + ' 配速按全程平均速度换算。',
    calc(get, show) {
      const mode = get('mode');
      show('time', mode === 'time');
      show('lap', mode === 'pace');
      show('speed', mode === 'speed');
      const d = distance(get('distance'));
      const v = mode === 'speed' ? decimal(get('speed')) / 3.6
        : mode === 'time' ? d / seconds(get('time')) : 1000 / seconds(get('lap'), '配速');
      check(v >= 0.01 && v <= 50, '速度超出换算范围，请检查单位或用时。');
      const pace = 1000 / v;
      return metric('平均配速', clock(pace, Number.isInteger(Math.round(pace * 100) / 100) ? 0 : 2), '/ 公里') +
        stats([['时速', (v * 3.6).toFixed(2) + ' km/h'], ['平均速度', v.toFixed(2) + ' m/s'],
          [d + ' 米用时', clock(d / v)], ['每 400 米', clock(400 / v)]]);
    }
  },
  split: {
    label: '目标分段', title: '目标成绩分段',
    fields: input('split-distance', '总距离（米）', 1500, true) + input('split-time', '目标用时', '5:00') +
      input('split-step', '每段距离（米）', 400, true),
    note: '按匀速拆分，末段不足一整段时按实际距离折算。' + timeNote,
    calc(get) {
      const d = distance(get('distance')), t = seconds(get('time')), step = distance(get('step'), '每段距离');
      check(step <= d && Number.isInteger(step) && Number.isInteger(d), '请填整数米数，每段距离不能超过总距离。');
      const count = Math.ceil(d / step);
      check(count <= 100, '最多展示 100 段，请增加每段距离。');
      const rows = Array.from({ length: count }, (_, i) => {
        const end = Math.min(d, (i + 1) * step);
        return `<tr><th scope="row">${end} m</th><td>${clock(t * (end - i * step) / d)}</td>
          <td>${clock(t * end / d)}</td></tr>`;
      });
      return metric('每 ' + step + ' 米目标', clock(t * step / d)) +
        `<table><thead><tr><th>到达</th><th>本段</th><th>累计</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    }
  },
  gap: {
    label: '成绩差距', title: '两人冲线差距',
    fields: input('gap-distance', '距离（米）', 100, true) + input('gap-first', '甲的用时', '12.00') +
      input('gap-second', '乙的用时', '12.50'),
    note: '秒差由两次用时相减。距离按两人同时起跑、各自匀速估算，无法还原实际冲线画面。',
    calc(get) {
      const d = distance(get('distance')), a = seconds(get('first'), '甲的用时'), b = seconds(get('second'), '乙的用时');
      return metric(a === b ? '两人同时到达' : (a < b ? '甲' : '乙') + '领先', Math.abs(a - b).toFixed(2), '秒') +
        stats([['冲线时相距约', (d * Math.abs(a - b) / Math.max(a, b)).toFixed(2) + ' 米'],
          ['甲的平均速度', (d / a).toFixed(2) + ' m/s'], ['乙的平均速度', (d / b).toFixed(2) + ' m/s']]);
    }
  },
  relay: {
    label: '接力估算', title: '四棒组合估算',
    fields: select('relay-type', '项目', [['100', '4 × 100 米'], ['400', '4 × 400 米']]) +
      '<div class="tools-legs">' + [12, 12.3, 12.1, 11.9].map((v, i) =>
        input('relay-' + i, '第' + (i + 1) + '棒（秒）', v, true)).join('') + '</div>' +
      input('relay-adjust', '全队净修正（秒）', 0),
    note: '填写四人同距离单项成绩。净修正由你按实测填写，负值表示助跑等节省的时间，正值表示损耗。初始值为演示。',
    calc(get) {
      const legs = [0, 1, 2, 3].map(i => seconds(get(i), '第' + (i + 1) + '棒'));
      const adj = get('adjust').trim();
      check(/^[+-]?\d+(\.\d{1,2})?$/.test(adj), '请输入带正负号或为零的净修正秒数，最多两位小数。');
      const base = legs.reduce((sum, v) => sum + v, 0);
      const total = Math.round((base + Number(adj)) * 100) / 100;
      check(total > 0 && total <= 86400, '修正后全队成绩应大于零，且不超过 24 小时。');
      return metric('4 × ' + Number(get('type')) + ' 米预计用时', clock(total)) +
        stats([['四棒合计', base.toFixed(2) + ' 秒'], ['修正后', total.toFixed(2) + ' 秒']]);
    }
  },
  timer: {
    label: '训练计时', title: '训练倒计时',
    fields: input('timer-time', '训练时长（分:秒）', '1:30') +
      `<div class="tools-presets">${[30, 60, 90, 180].map(n => `<button type="button" data-preset="${n}">${n} 秒</button>`).join('')}</div>
      <div class="tools-actions"><button type="button" class="btn primary" id="timer-start">开始</button>
      <button type="button" class="btn ghost" id="timer-reset">复位</button></div>`,
    note: '请保持此页打开。切换工具或刷新会清除计时，后台休眠可能延迟提示。'
  },
  calendar: {
    label: '赛事倒计时', title: '2027 重点赛历',
    fields: select('calendar-event', '选择比赛', CALENDAR_2027.map((meet, i) => [i, meet.name])) +
      '<a class="btn ghost" href="/downloads/calendar.ics" download="HLGDW-2027.ics">下载全部 6 场赛历</a>',
    note: '倒数至举办地比赛首日零点。日历按当地日期记录全天事件，实际开赛时刻以官方赛程为准。'
  }
};

function training(view, signal, output) {
  const field = view.querySelector('#timer-time');
  const start = view.querySelector('#timer-start');
  const controls = view.querySelectorAll('[data-preset]');
  const status = view.querySelector('#tools-status');
  let state, remaining, end, timeout;
  const show = () => {
    const labels = { ready: '已就绪', running: '计时中', paused: '暂停中', done: '训练时长已到' };
    status.textContent = labels[state] || '';
    start.textContent = ({ running: '暂停', paused: '继续', done: '再来一次' })[state] || '开始';
    field.disabled = state === 'running' || state === 'paused';
    controls.forEach(b => { b.disabled = field.disabled; });
    output.innerHTML = metric(labels[state], '<span role="timer" aria-live="off"></span>');
    output.querySelector('span').textContent = clock(Math.ceil(remaining / 1000), 0);
  };
  const reset = () => {
    clearTimeout(timeout);
    state = 'ready';
    try {
      remaining = Math.round(seconds(field.value, '时长') * 1000);
      check(remaining % 1000 === 0, '训练时长请填整秒。');
      start.disabled = false;
      show();
    } catch (error) {
      status.textContent = output.textContent = error.message;
      start.disabled = true;
    }
  };
  const tick = () => {
    if (signal.aborted) return;
    remaining = Math.max(0, end - Date.now());
    if (!remaining) {
      state = 'done';
      show();
      return;
    }
    output.querySelector('span').textContent = clock(Math.ceil(remaining / 1000), 0);
    timeout = setTimeout(tick, remaining % 1000 || 1000);
  };
  start.addEventListener('click', () => {
    clearTimeout(timeout);
    if (state === 'running') {
      remaining = Math.max(0, end - Date.now());
      state = remaining ? 'paused' : 'done';
      show();
    } else {
      if (state === 'done') reset();
      if (start.disabled) return;
      state = 'running';
      end = Date.now() + remaining;
      show();
      tick();
    }
  }, { signal });
  for (const button of controls) button.addEventListener('click', () => {
    field.value = clock(Number(button.dataset.preset), 0);
    reset();
  }, { signal });
  field.addEventListener('input', reset, { signal });
  view.querySelector('#timer-reset').addEventListener('click', reset, { signal });
  signal.addEventListener('abort', () => clearTimeout(timeout), { once: true });
  reset();
}

function calendar(view, signal, output) {
  const field = view.querySelector('#calendar-event');
  field.value = String(Math.max(0, meetStatus().index));
  let timeout;
  const refresh = () => {
    clearTimeout(timeout);
    if (signal.aborted) return;
    const index = Number(field.value);
    const meet = CALENDAR_2027[index];
    output.innerHTML = metric(esc(meet.name), '<span role="timer" aria-live="off"></span>') +
      stats([['举办地', esc(meet.location)], ['比赛日', meet.startDate + (meet.endDate === meet.startDate ? '' : ' 至 ' + meet.endDate)]]) +
      `<a class="tools-meet-link" href="#/track?event=${index}">查看这场比赛与官方来源 →</a>`;
    const tick = () => {
      const { text } = meetStatus(index);
      output.querySelector('span').textContent = text;
      if (text !== '已结束' && !document.hidden) timeout = setTimeout(tick, 1000 - Date.now() % 1000);
    };
    tick();
  };
  signal.addEventListener('abort', () => clearTimeout(timeout), { once: true });
  document.addEventListener('visibilitychange', refresh, { signal });
  field.addEventListener('change', refresh, { signal });
  refresh();
}

export default function render(view, { signal, params }) {
  const candidate = params.get('tool');
  const key = Object.hasOwn(tools, candidate) ? candidate : 'pace';
  const tool = tools[key];
  view.innerHTML = `<section class="tools-page" aria-labelledby="tools-title">
    <header><h1 id="tools-title">田径工具箱</h1><a href="#/track-desk?section=tools">风速与成绩判定 <span aria-hidden="true">→</span></a></header>
    <nav class="tools-nav" aria-label="选择工具">${Object.entries(tools).map(([name, item]) =>
      `<a href="#/tools?tool=${name}" ${key === name ? 'aria-current="page"' : ''}>${item.label}</a>`).join('')}</nav>
    <div class="tools-board">
      <section class="tools-input" aria-labelledby="tools-subtitle">
        <header><h2 id="tools-subtitle">${tool.title}</h2><button type="button" class="save-item"
          data-save="#/tools?tool=${key}" data-kind="工具" data-title="${tool.title}">收藏</button></header>
        ${tool.fields}<p>${tool.note}</p>
      </section>
      <div class="tools-result" id="${key}-result" ${tool.calc ? 'role="status"' : ''}></div>
    </div>
    <span class="sr-only" role="status" id="tools-status"></span>
    <nav class="tools-more" aria-label="更多田径应用"><a href="#/pb">记录个人成绩</a>
      <a href="#/track-lab">百米实验室</a><a href="#/bib">制作纪念号码布</a>
      <a href="#/store/training">下载训练记录表</a></nav>
  </section>`;
  const result = view.querySelector('.tools-result');
  if (key === 'timer') return training(view, signal, result);
  if (key === 'calendar') return calendar(view, signal, result);
  const field = id => view.querySelector('#' + key + '-' + id);
  const update = () => {
    try {
      result.innerHTML = tool.calc(id => field(id).value, (id, on) => { field(id).parentElement.hidden = !on; });
      result.classList.remove('is-error');
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      result.textContent = error.message;
      result.classList.add('is-error');
    }
  };
  if (key === 'relay') field('type').addEventListener('change', () => {
    const prior = field('type').value === '400' ? [12, 12.3, 12.1, 11.9] : [54, 55, 56, 53];
    if (prior.every((v, i) => Number(field(i).value) === v)) {
      (field('type').value === '400' ? [54, 55, 56, 53] : [12, 12.3, 12.1, 11.9])
        .forEach((v, i) => { field(i).value = v; });
    }
    update();
  }, { signal });
  view.addEventListener('input', update, { signal });
  update();
}
