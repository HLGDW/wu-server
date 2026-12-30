import { esc, storageGet, storageSet, toast, reducedMotion } from '../utils.js';
import { makePoster } from '../poster.js';
import { getTraining } from '../training-log.js';

const key = 'hlgdw25:pb';
const distances = [60, 100, 200, 400];
const sample = {60: [801, 782], 100: [1263, 1198], 200: [2512, 2475], 400: [6035, 5912]};
const format = cs => (cs / 100).toFixed(2);
const timing = {hand: '手计时', auto: '电子计时'};
const kind = {training: '训练', race: '正式比赛'};
const newest = (a,b) => b.date.localeCompare(a.date);
const today = () => {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
};

function validTime(cs, distance) {
  return Number.isInteger(cs) && cs >= distance * 5 && cs < 60000;
}

export function parsePB(value, distance) {
  const s = String(value).trim().replace(',', '.');
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(s)) return null;
  const cs = Math.round(Number(s) * 100);
  return validTime(cs, distance) ? cs : null;
}

// Single schema for local persistence and My Space imports. Hundredths avoid rounding deltas.
export function validatePB(records) {
  if (!Array.isArray(records) || records.length > 2000) return false;
  const seen = new Set();
  for (const r of records) {
    if (!r || typeof r !== 'object' || Object.keys(r).length !== 8 ||
        typeof r.id !== 'string' || !/^[\w-]{1,64}$/.test(r.id) || r.id === 'example' || seen.has(r.id) ||
        !distances.includes(r.distance) || !validTime(r.cs, r.distance) ||
        typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || r.date < '1900-01-01' ||
        !Number.isFinite(Date.parse(r.date)) || new Date(r.date).toISOString().slice(0,10) !== r.date ||
        typeof r.venue !== 'string' || r.venue.length > 60 || /[\u0000-\u001f\u007f]/.test(r.venue) ||
        !(r.wind === null || (Number.isFinite(r.wind) && Math.abs(r.wind) <= 50 && Number.isInteger(r.wind * 10))) ||
        !['hand','auto'].includes(r.timing) || !['training','race'].includes(r.kind)) return false;
    seen.add(r.id);
  }
  return true;
}

export function comparePB(first, second, distance) {
  const diff = first - second;
  const pct = Math.abs(diff / first * 100).toFixed(2);
  const gap = distance * Math.abs(diff) / Math.max(first, second);
  return {
    diff, pct, gap,
    title: !diff ? '两次持平' : `${diff > 0 ? '快了' : '慢了'} ${format(Math.abs(diff))} 秒`,
    change: !diff ? '用时相同' : `用时${diff > 0 ? '缩短' : '增加'} ${pct}%`,
    finish: !diff ? '同时冲线' : `冲线时相差${gap < .01 ? '不足 0.01' : '约 ' + gap.toFixed(2)} 米`
  };
}

function raceMarkup() {
  return `<section class="pb-stage" aria-labelledby="pbRaceTitle">
    <div class="pb-photo">
      <h2 id="pbRaceTitle">和过去的自己比赛</h2>
      <p id="pbDelta" aria-live="polite"></p>
      <p id="pbGap"></p>
    </div>
    <div class="pb-console">
      <div class="pb-options">${['基准','对比'].map((name,i) => `<div class="pb-compare">
        <label>${name}用时（秒）<input inputmode="decimal" maxlength="6" autocomplete="off" id="pbTime${i}"></label>
        <label><span class="sr-only">${name}</span>来源<select id="pbPick${i}"></select></label>
      </div>`).join('')}</div>
      <div class="pb-race">${['基准','对比'].map((name,i) => `<div class="pb-lane">
        <span>${name}</span><span class="pb-path" aria-hidden="true"><i></i></span><b id="pbMeters${i}"></b>
      </div>`).join('')}</div>
      <div class="pb-clock"><span id="pbClock"></span><input type="range" min="0" step="1" aria-label="模拟时间" id="pbScrub"></div>
      <div class="pb-actions">
        <button type="button" id="pbPlay" class="btn ghost">开始回放</button>
        <button type="button" id="pbFinish">冲线瞬间</button>
        <button type="button" id="pbPoster">生成海报</button>
      </div>
      <p class="pb-note" id="pbHint"></p>
    </div>
  </section>`;
}

function setupRace(view, signal) {
  const $ = id => view.querySelector('#pb' + id);
  const tracks = [...view.querySelectorAll('.pb-path i')];
  const play = $('Play'), scrub = $('Scrub');
  let distance, records, times = [], frame = 0, t = 0, resume = false, result, source;
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    resume = t > 0 && t < +scrub.max;
    play.textContent = resume ? '继续回放' : '开始回放';
  }
  function seek(value) {
    t = Math.min(+scrub.max, value);
    scrub.value = Math.round(t);
    $('Clock').textContent = format(Math.round(t)) + ' 秒';
    scrub.setAttribute('aria-valuetext', $('Clock').textContent);
    tracks.forEach((track, i) => {
      const ratio = result ? Math.min(1, t / times[i]) : 0;
      track.style.transform = `scaleX(${ratio})`;
      $('Meters' + i).textContent = (distance * ratio).toFixed(1) + ' 米';
    });
  }
  function update() {
    stop();
    times = [0,1].map(i => parsePB($('Time' + i).value, distance));
    const valid = times.every(Boolean);
    result = valid ? comparePB(...times, distance) : null;
    const origins = [0,1].map(i => $('Pick' + i).value);
    const [a,b] = origins.map(id => records.find(r => r.id === id));
    const example = origins.includes('example');
    const mixed = a && b && (a.timing !== b.timing || a.kind !== b.kind);
    source = example ? '含示例成绩' : mixed ? '计时或场次类型不同' : a && b ? '档案对比' : '手动对比';
    $('Delta').textContent = result?.title || '等待输入';
    $('Gap').textContent = result ? result.change + ' · ' + result.finish :
      `请输入 ${format(distance * 5)} 至 599.99 秒，最多两位小数。`;
    $('Hint').textContent = source + '。以基准为参照，按匀速估算身位。手动对比不会写入档案。';
    for (const field of [play, scrub, $('Finish'), $('Poster')]) field.disabled = !valid;
    scrub.max = valid ? Math.max(...times) : 0;
    seek(valid ? Math.min(...times) : 0);
    resume = false;
    play.textContent = '开始回放';
  }
  for (const i of [0,1]) {
    const pick = $('Pick' + i), input = $('Time' + i);
    input.addEventListener('input', () => { pick.value = ''; update(); });
    pick.addEventListener('change', () => {
      const selected = records.find(r => r.id === pick.value);
      if (pick.value) input.value = format(selected?.cs ?? sample[distance][i]);
      else input.select();
      update();
    });
  }
  play.addEventListener('click', () => {
    if (frame) { stop(); return; }
    if (!resume) seek(0);
    const start = performance.now() - 10 * t;
    function tick(now) {
      seek(Math.max(0, (now - start) / 10));
      if (t >= +scrub.max) { stop(); play.textContent = '重新回放'; }
      else frame = requestAnimationFrame(tick);
    }
    play.textContent = '暂停';
    frame = requestAnimationFrame(tick);
  });
  scrub.addEventListener('input', () => { seek(+scrub.value); stop(); });
  $('Finish').addEventListener('click', () => { seek(Math.min(...times)); stop(); });
  $('Poster').addEventListener('click', () => {
    stop();
    makePoster({
      title: `${distance} 米，${result.title}`, date: today(),
      race: {
        time: format(times[1]),
        gap: result.finish.replace('冲线时相差',''),
        summary: `基准 ${format(times[0])} 秒，${result.change}。`
      },
      lead: '成绩由使用者输入或选取。两次同时出发，按匀速估算先到者冲线时的身位差。',
      tag: '和过去的自己比赛 · ' + source, action: '扫码记录你的成绩', url: '#/pb?distance=' + distance
    });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && frame) stop(); }, {signal});
  signal.addEventListener('abort', stop, {once:true});
  return (meters, rows) => {
    distance = meters;
    records = rows;
    for (const i of [0,1]) {
      const pick = $('Pick' + i);
      pick.replaceChildren(new Option('手动输入',''), new Option('体验示例','example'));
      const fragment = document.createDocumentFragment();
      rows.forEach(r => fragment.append(new Option(`${r.date} · ${format(r.cs)} 秒 · ${timing[r.timing]} · ${kind[r.kind]}`, r.id)));
      pick.append(fragment);
      const item = rows[1 - i];
      pick.value = item?.id ?? 'example';
      $('Time' + i).value = format(item?.cs ?? sample[meters][i]);
    }
    update();
  };
}

function recordMarkup() {
  return `<div class="pb-book">
    <section class="pb-write">
      <h2 id="pbFormTitle" tabindex="-1">记下这一次</h2>
      <form id="pbForm" aria-labelledby="pbFormTitle">
        <label><span id="pbLabel"></span>用时（秒）<input name="seconds" type="text" inputmode="decimal" autocomplete="off" placeholder="精确到 0.01" maxlength="6" required></label>
        <label>日期<input type="date" name="date" value="${today()}" min="1900-01-01" max="${today()}" required></label>
        <label>计时方式<select name="timing"><option value="auto">电子计时</option><option value="hand">手计时</option></select></label>
        <label>场次<select name="kind"><option value="training">训练</option><option value="race">正式比赛</option></select></label>
        <label>场地（选填）<input type="text" name="venue" maxlength="60" placeholder="例如校田径场"></label>
        <label>风速（米/秒）<input name="wind" type="text" inputmode="text" placeholder="选填，逆风填负值" maxlength="5"></label>
        <div class="pb-actions"><button class="btn primary" type="submit">保存成绩</button><button type="button" id="pbCancel" hidden>取消修改</button></div>
        <p role="alert" class="pb-form-error" id="pbFormError"></p>
      </form>
      <p class="pb-note">只保存在当前浏览器。清除站点数据前，请到<a href="#/space">我的空间</a>导出备份。</p>
    </section>
    <section class="pb-log" aria-labelledby="pbLogTitle">
      <div class="pb-row">
        <h2 id="pbLogTitle" tabindex="-1">我的成绩</h2>
        <button type="button" id="pbExport">全部导出 Excel</button>
      </div>
      <p role="status" aria-live="polite" id="pbStatus"></p>
      <div class="pb-filters">
        <select aria-label="筛选计时方式" id="pbTiming"><option value="">全部计时</option><option value="auto">电子计时</option><option value="hand">手计时</option></select>
        <select aria-label="筛选场次" id="pbKind"><option value="">全部场次</option><option value="race">正式比赛</option><option value="training">训练</option></select>
      </div>
      <div id="pbTrend"></div>
      <ol id="pbRows"></ol>
      <button type="button" id="pbMore" hidden>查看更多</button>
    </section>
  </div>`;
}

export function bibLink(distance, best) {
  return {
    href: `#/bib?event=${distance}&pb=${format(best)}&from=pb`,
    label: `用当前最佳成绩制作号码布（${distance} 米 ${format(best)} 秒）`
  };
}

function trend(rows) {
  if (!rows.length) return '<p class="pb-empty">暂无匹配的成绩。保存两次同项目成绩后，就能回放自己的比赛。</p>';
  const distance = rows[0].distance;
  const best = Math.min(...rows.map(r => r.cs));
  const link = bibLink(distance, best);
  const recent = rows.slice(0,6).reverse();
  const max = Math.max(...recent.map(r => r.cs));
  const span = max - Math.min(...recent.map(r => r.cs));
  return `<p class="pb-best">个人最佳（PB） <strong>${format(best)} 秒</strong> <span>${rows.length} 条记录</span></p>
    <a class="pb-bib" href="${esc(link.href)}">${esc(link.label)}</a>
    <p class="pb-note">按当前筛选统计，包含所选条件下的所有风速。</p>
    ${rows.length === 1 ? '' : `<figure class="pb-chart">
      <figcaption>最近 ${recent.length} 次，柱越高用时越短</figcaption>
      <div>${recent.map(r => `<span aria-label="${r.date}，${format(r.cs)} 秒">
        <b>${format(r.cs)}</b><i style="height:${12 + (span ? (max - r.cs) * 65 / span : 24)}px"></i>
        ${r.date.slice(5).replace('-','/')}</span>`).join('')}</div>
    </figure>`}`;
}

function recordRow(r) {
  const wind = r.wind === null ? '' : ` · ${r.wind > 0 ? '+' : ''}${r.wind.toFixed(1)} m/s`;
  return `<li data-id="${esc(r.id)}">
    <div><b>${format(r.cs)} 秒</b>　${r.date}
      <p>${kind[r.kind]} · ${timing[r.timing]}${wind}${r.venue ? ' · ' + esc(r.venue) : ''}</p>
    </div>
    <div><button type="button" data-op="edit">修改</button><button type="button" data-op="remove">删除</button></div>
  </li>`;
}

export default function render(view, {signal, params}) {
  const $ = id => view.querySelector('#pb' + id);
  let distance = distances.includes(+params.get('distance')) ? +params.get('distance') : 100;
  let records = [], limit = 8, editing = null;
  const snapshot = () => storageGet(key, '[]');
  let original = snapshot();
  try { records = JSON.parse(original); } catch { records = null; }
  const corrupt = !validatePB(records);
  if (corrupt) records = [];
  view.innerHTML = `<div class="pb">
    <div class="pb-row"><h1>个人成绩档案</h1>
      <button type="button" class="save-item" data-kind="工具" data-save="#/pb" data-title="个人成绩档案">收藏</button></div>
    <div class="pb-toolbar">
      <div class="pb-tabs" role="group" aria-label="选择项目">${distances.map(m =>
      `<button type="button" data-meters="${m}">${m} 米</button>`).join('')}</div>
      <div class="pb-jump" role="group" aria-label="快速定位">
        <button type="button" data-jump="FormTitle">记成绩</button>
        <button type="button" data-jump="LogTitle">查记录</button>
        <a class="pb-training-link" href="#/training">训练日</a>
      </div>
    </div>
    ${raceMarkup()}${recordMarkup()}
    <nav aria-label="其他田径工具" class="pb-links">
      <a href="#/track-lab">百米实验室</a><a href="#/tools">田径工具箱</a><a href="#/bib">纪念号码布</a>
    </nav></div>`;
  for (const button of view.querySelectorAll('.pb-jump button')) {
    button.addEventListener('click', () => {
      const title = $(button.dataset.jump);
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
    }, { signal });
  }
  const race = setupRace(view, signal);
  const form = $('Form'), field = form.elements, status = $('Status'), formError = $('FormError');
  const dates = () => records.filter(r => r.distance === distance).sort(newest);
  const filters = [$('Timing'), $('Kind')];
  function showLog() {
    const rows = dates().filter(r => (!filters[0].value || filters[0].value === r.timing) && (!filters[1].value || filters[1].value === r.kind));
    $('Trend').innerHTML = trend(rows);
    $('Rows').innerHTML = rows.slice(0,limit).map(recordRow).join('');
    $('More').hidden = rows.length <= limit;
  }
  function refresh() {
    limit = 8;
    for (const btn of view.querySelectorAll('[data-meters]')) btn.setAttribute('aria-pressed', String(+btn.dataset.meters === distance));
    $('Label').textContent = distance + ' 米';
    view.querySelector('.pb-training-link').href = distance === 100 ? '#/training' : '#/training?distance=' + distance;
    $('LogTitle').textContent = distance + ' 米成绩';
    $('Export').disabled = !records.length;
    showLog();
    race(distance, dates());
  }
  function resetEditor() {
    editing = null;
    form.reset();
    $('Cancel').hidden = true;
    $('FormTitle').textContent = '记下这一次';
    formError.textContent = '';
  }
  function save(next, message) {
    if (corrupt || original !== snapshot()) {
      status.textContent = corrupt ? '档案格式有误，已保留原数据。请到我的空间还原备份。' : '成绩已在别处修改，请刷新页面后重试。';
    } else if (!validatePB(next)) {
      status.textContent = next.length > 2000 ? '本机最多保留 2,000 条记录，请先导出备份。' : '请检查录入的日期、用时、风速和场地。';
    } else if (!storageSet(key, JSON.stringify(next))) {
      status.textContent = '未能保存，请检查浏览器的存储权限和可用空间。';
    } else {
      records = next;
      original = JSON.stringify(next);
      window.dispatchEvent(new Event('hlgdw:pb'));
      resetEditor();
      filters.forEach(filter => filter.value = '');
      refresh();
      status.textContent = message;
    }
    toast(status.textContent);
  }
  if (corrupt) status.textContent = '档案格式有误，已保留原数据。请到我的空间还原备份。';
  for (const btn of view.querySelectorAll('[data-meters]')) btn.addEventListener('click', () => {
    if (+btn.dataset.meters === distance) return;
    distance = +btn.dataset.meters;
    resetEditor();
    refresh();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const cs = parsePB(field.seconds.value, distance);
    if (!cs) {
      formError.textContent = `请输入 ${format(distance * 5)} 至 599.99 秒，最多两位小数。`;
      field.seconds.focus();
      return;
    }
    const raw = field.wind.value.trim().replace(',', '.').replace('−','-');
    if (raw && (!/^[+-]?\d{1,2}(\.\d)?$/.test(raw) || Math.abs(Number(raw)) > 50)) {
      formError.textContent = '风速请填 −50 至 50，最多一位小数。';
      field.wind.focus();
      return;
    }
    formError.textContent = '';
    const entry = {
      id: editing || crypto.getRandomValues(new Uint32Array(3)).join('-'), distance, cs,
      date: field.date.value, kind: field.kind.value, timing: field.timing.value,
      wind: raw ? Number(raw) : null, venue: field.venue.value.trim()
    };
    if (editing) save(records.map(r => r.id === editing ? entry : r), '已修改这次成绩。');
    else save([entry,...records], '成绩已保存到当前浏览器。');
  });
  $('Cancel').addEventListener('click', resetEditor);
  $('Rows').addEventListener('click', event => {
    const op = event.target.closest('[data-op]');
    if (!op) return;
    const row = records.find(r => r.id === op.closest('li').dataset.id);
    if (!row) return;
    if (op.dataset.op === 'remove') {
      if (window.confirm(`删除 ${row.date} 的 ${row.distance} 米 ${format(row.cs)} 秒记录？`)) {
        save(records.filter(r => r.id !== row.id), '已删除这条成绩。');
      }
      return;
    }
    editing = row.id;
    field.seconds.value = format(row.cs);
    for (const name of ['kind','timing','wind','venue','date']) field[name].value = row[name] ?? '';
    $('FormTitle').textContent = '修改记录';
    $('Cancel').hidden = false;
    formError.textContent = '';
    field.seconds.focus({preventScroll:true});
    form.scrollIntoView({block:'center', behavior:reducedMotion() ? 'instant' : 'smooth'});
  });
  filters.forEach(filter => filter.addEventListener('change', () => { limit = 8; showLog(); }));
  $('More').addEventListener('click', () => { limit += 16; showLog(); });
  $('Export').addEventListener('click', async () => {
    try {
      const {buildWorkbook} = await import('../pb-export.js');
      if (signal.aborted) return;
      const link = document.createElement('a');
      link.download = 'HLGDW-个人成绩-' + today() + '.xlsx';
      link.href = URL.createObjectURL(buildWorkbook([...records].sort(newest)));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch { toast('未能生成 Excel 文件，请刷新后重试。'); }
  });
  refresh();
  // The route carries only an opaque ID. Look up the actual values on this browser.
  if (params.has('training') && !corrupt) {
    const row = getTraining().find(r => r.id === params.get('training'));
    if (!row || row.distance !== distance || !validTime(row.cs, distance)) {
      toast('本机没有可带入的对应训练记录。');
      return;
    }
    field.seconds.value = format(row.cs);
    field.date.value = row.date;
    field.timing.value = row.timing;
    field.kind.value = 'training';
    field.wind.value = row.wind === null ? '' : String(row.wind);
    $('FormTitle').textContent = '核对训练成绩';
    const known = records.some(r => r.distance === distance && r.cs === row.cs &&
      r.date === row.date && r.timing === row.timing && r.kind === 'training' && r.wind === row.wind);
    formError.textContent = known ? '已有同日同成绩的训练记录，请核对后再保存。' : '';
    $('FormTitle').focus({ preventScroll: true });
    $('FormTitle').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}
