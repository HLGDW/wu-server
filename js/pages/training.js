import { esc, storageGet, storageSet, toast } from '../utils.js';
import {
  TRAINING_KEY, TRAINING_LIMIT, EVENTS, TIMINGS, validTraining, readTraining,
  parseTraining, importTrainingCSV, trainingCSV, byDate, seconds, fingerprint,
  newTrainingId, localDate, weeklyTraining, groupKey, seasonTraining
} from '../training-log.js';

const bibDistances = [60, 100, 200, 400, 800, 1500, 3000, 5000, 10000];
const pbDistances = [60, 100, 200, 400];
const options = dict => Object.entries(dict).map(([key, title]) => `<option value="${key}">${title}</option>`).join('');
const seasonLabel = r => `${r.date.slice(0,4)} · ${EVENTS[r.event]} ${r.distance} 米 · ${TIMINGS[r.timing]}`;
const windText = r => r.wind === null ? '风速未测' : `${r.wind > 0 ? '+' : ''}${r.wind.toFixed(1)} m/s`;
const snapshot = () => storageGet(TRAINING_KEY, '[]');

function layout(today) {
  return `<div class="training">
    <header class="tr-head">
      <h1>训练日</h1>
      <nav aria-label="训练日快捷操作">
        <button type="button" data-tr-jump="FormTitle">记训练</button>
        <button type="button" data-tr-jump="LogTitle">查记录</button>
        <a href="#/track-mode">跑道模式</a>
        <a href="#/pb">个人成绩</a>
      </nav>
    </header>
    <div class="tr-board">
      <section class="tr-dashboard" aria-label="训练统计">
        <div class="tr-brand">
          <img src="/assets/hlgdw-logo.svg" alt="HLGDW" width="90" height="32">
          <span>本周累计</span>
        </div>
        <div class="tr-week">
          <p><strong id="trainingWeekly">0</strong> 米</p>
          <div id="trainingWeekLabel"></div>
        </div>
        <div class="tr-ticks" aria-hidden="true"></div>
        <section class="tr-season" aria-labelledby="trainingSeasonTitle">
          <div class="tr-season-title">
            <h2 id="trainingSeasonTitle">赛季趋势</h2>
            <select id="trainingSeason" aria-label="按年份、项目、距离和计时方式切换" hidden></select>
          </div>
          <p id="trainingBest"></p>
          <div id="trainingTrend"></div>
        </section>
      </section>
      <section class="tr-entry" aria-labelledby="trainingFormTitle">
        <h2 id="trainingFormTitle" tabindex="-1">记录一次训练</h2>
        <form id="trainingForm" novalidate>
          <label>日期<input type="date" name="date" value="${today}" min="1900-01-01" max="${today}" required></label>
          <label>项目<select name="event">${options(EVENTS)}</select></label>
          <label>单组距离（米）<input type="text" inputmode="numeric" name="distance" value="100" maxlength="6" required></label>
          <label>组数<input type="text" inputmode="numeric" name="sets" value="1" maxlength="3" required></label>
          <label>实测一组（秒）<input type="text" inputmode="decimal" name="seconds" maxlength="8" placeholder="精确到 0.01" required aria-describedby="trainingHelp"></label>
          <label>计时方式<select name="timing">${options(TIMINGS)}</select></label>
          <label>风速（m/s）<input type="text" name="wind" maxlength="5" placeholder="选填，逆风填负值"></label>
          <label>备注<input type="text" name="note" maxlength="120" placeholder="选填，最多 120 字"></label>
          <p id="trainingHelp">每条只填一组的实测用时。组数仅用于累计距离。</p>
          <p id="trainingError" role="alert"></p>
          <div class="tr-submit"><button type="submit" class="btn primary">保存训练</button>
            <button type="button" id="trainingCancel" hidden>取消修改</button>
          </div>
        </form>
        <p class="tr-privacy">仅存当前浏览器。清理前可到<a href="#/space">我的空间</a>备份。</p>
      </section>
    </div>
    <section class="tr-log" aria-labelledby="trainingLogTitle">
      <div class="tr-log-head">
        <h2 id="trainingLogTitle" tabindex="-1">训练记录</h2>
        <div class="tr-files">
          <button type="button" id="trainingUpload">导入 CSV</button>
          <input type="file" id="trainingImport" accept=".csv,text/csv" aria-label="选择训练日 CSV" hidden>
          <button type="button" id="trainingCSV">导出 CSV</button>
          <button type="button" id="trainingXLSX">导出 Excel</button>
        </div>
      </div>
      <p class="tr-fine">导入时跳过完全相同的记录，任一行有误将取消整批导入。<button type="button" id="trainingTemplate">下载 CSV 模板</button></p>
      <p id="trainingStatus" role="status" aria-live="polite"></p>
      <p id="trainingEmpty">还没有训练记录。保存后可回放单组、查看同项目趋势。</p>
      <ol id="trainingRows" role="list"></ol>
      <button type="button" id="trainingMore" hidden>查看更多</button>
      <nav class="tr-next" aria-label="继续了解"><a href="#/pace">制作节奏卡</a><a href="#/track-lab">百米实验室</a><a href="#/tools">田径工具箱</a></nav>
    </section>
  </div>`;
}

function rowView(row) {
  const { id, distance, sets, cs, date, event, timing, note } = row;
  const time = seconds(cs);
  const pb = pbDistances.includes(distance) && cs < 60000
    ? `<a data-training-pb href="#/pb?distance=${distance}&amp;training=${id}">预填个人成绩</a>` : '';
  // A training repetition is not necessarily a personal best. Only carry the event onto the bib.
  const bib = bibDistances.includes(distance) ? `<a href="#/bib?event=${distance}">制作号码布</a>` : '';
  const lab = distance === 100 && cs >= 500 && cs <= 6000
    ? `<a href="#/track-lab?time=${time}">百米对比</a>` : '';
  return `<li data-training-id="${id}">
    <div class="tr-data">
      <time datetime="${date}">${date}</time>
      <h3>${EVENTS[event]} · ${sets} × ${distance} 米</h3>
      <p>${TIMINGS[timing]} · ${windText(row)}</p>
      ${note ? `<p class="tr-note">${esc(note)}</p>` : ''}
    </div>
    <p class="tr-mark"><strong>${time}</strong> 秒</p>
    <div class="tr-ops">
      <button type="button" data-tr-op="replay" aria-expanded="false">单组回放</button>
      ${pb}${bib}${lab}
      <button type="button" data-tr-op="edit">修改</button>
      <button type="button" data-tr-op="remove">删除</button>
    </div>
  </li>`;
}

function chart(trend) {
  if (trend.length < 2) return '<p>再记一个训练日，即可比较同项目用时。</p>';
  const recent = trend.slice(-6);
  const times = recent.map(r => r.cs);
  const max = Math.max(...times), spread = max - Math.min(...times);
  const delta = times.at(-1) - times[0];
  const change = delta ? `${delta > 0 ? '慢' : '快'} ${seconds(Math.abs(delta))} 秒` : '持平';
  return `<figure><figcaption>最近 ${recent.length} 个训练日，末次比首次${change}</figcaption>
    <div class="tr-chart">${recent.map(r => {
      const h = spread ? 10 + Math.round((max - r.cs) * 50 / spread) : 32;
      return `<div><b>${seconds(r.cs)}</b><i style="height:${h}px" aria-hidden="true"></i>
        <time datetime="${r.date}">${r.date.slice(5).replace('-', '/')}</time></div>`;
    }).join('')}</div>
    <p>每天取最快一组，柱越高用时越短。</p>
  </figure>`;
}

function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'HLGDW-训练日-' + name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function playback(button, row) {
  const panel = document.createElement('div');
  panel.className = 'tr-replay';
  panel.innerHTML = `<button type="button">播放</button>
    <input type="range" min="0" max="${row.cs}" value="0" step="1" aria-label="单组回放进度">
    <output></output>
    <p>按均速估算位置，非实测分段。拖动可定位。</p>`;
  button.closest('li').append(panel);
  button.setAttribute('aria-expanded', 'true');
  const play = panel.querySelector('button'), seek = panel.querySelector('input'), output = panel.querySelector('output');
  let frame, start;
  function pause() {
    cancelAnimationFrame(frame);
    frame = null;
    play.textContent = '播放';
  }
  function display() {
    const cs = Number(seek.value);
    output.textContent = `${seconds(cs)} 秒 · ${(row.distance * cs / row.cs).toFixed(1)} 米`;
    seek.setAttribute('aria-valuetext', output.textContent);
  }
  function advance(now) {
    seek.value = Math.min(row.cs, Math.max(0, Math.round((now - start) / 10)));
    display();
    if (Number(seek.value) >= row.cs) pause();
    else frame = requestAnimationFrame(advance);
  }
  play.addEventListener('click', () => {
    if (frame != null) { pause(); return; }
    if (Number(seek.value) === row.cs) seek.value = 0;
    start = performance.now() - Number(seek.value) * 10;
    play.textContent = '暂停';
    frame = requestAnimationFrame(advance);
  });
  seek.addEventListener('input', () => { pause(); display(); });
  display();
  return () => { pause(); panel.remove(); button.setAttribute('aria-expanded', 'false'); };
}

export default function training(view, { signal, params }) {
  let raw = snapshot();
  const stored = readTraining(raw);
  const corrupt = !stored;
  let rows = (stored || []).sort(byDate);
  let editing = null, limit = 8, closeReplay;
  const $ = name => view.querySelector('#training' + name);
  view.innerHTML = layout(localDate());
  const form = $('Form'), fields = form.elements;
  const requested = params?.get('distance');
  if (/^[1-9]\d{0,4}$/.test(requested)) fields.distance.defaultValue = requested;
  const report = message => { $('Status').textContent = message; toast(message); };
  const jump = target => {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  for (const button of view.querySelectorAll('[data-tr-jump]')) {
    button.addEventListener('click', () => jump($(button.dataset.trJump)));
  }
  function showSeason() {
    const { best, trend } = seasonTraining(rows, $('Season').value);
    $('Best').innerHTML = best
      ? `<span>候选最佳</span><strong>${seconds(best.cs)}</strong> 秒
          <small>${best.date} · ${windText(best)}</small>`
      : '记录后按年份、项目、距离和计时方式分组。';
    $('Trend').innerHTML = best
      ? chart(trend) + '<p>统计包含所有风速，仅用于训练对照，不作比赛认定。</p>'
      : '<p>每组单独比较，训练成绩需自行确认后才会写入个人档案。</p>';
  }
  function showRows() {
    closeReplay?.();
    closeReplay = null;
    $('Rows').innerHTML = rows.slice(0, limit).map(rowView).join('');
    $('More').hidden = rows.length <= limit;
  }
  function update(key) {
    const week = weeklyTraining(rows);
    $('Weekly').textContent = week.meters.toLocaleString('zh-CN');
    $('Weekly').classList.toggle('tr-long', week.meters >= 1000000);
    const crossYear = week.start.slice(0, 4) !== week.end.slice(0, 4);
    const label = date => crossYear ? date : date.slice(5);
    $('WeekLabel').innerHTML = `<b>${week.days} 天 · ${week.sets} 组</b><p>${label(week.start)} 至 ${label(week.end)}</p>`;
    const groups = new Map(rows.map(r => [groupKey(r), seasonLabel(r)]));
    $('Season').innerHTML = options(Object.fromEntries(groups));
    $('Season').hidden = !rows.length;
    if (groups.has(key)) $('Season').value = key;
    showSeason();
    $('LogTitle').textContent = `训练记录 · ${rows.length}`;
    $('Empty').hidden = !!rows.length || corrupt;
    $('CSV').disabled = $('XLSX').disabled = !rows.length;
    showRows();
  }
  function reset() {
    editing = null;
    form.reset();
    fields.date.value = fields.date.max = localDate();
    $('Cancel').hidden = true;
    $('Error').textContent = '';
    $('FormTitle').textContent = '记录一次训练';
    form.querySelector('[type=submit]').textContent = '保存训练';
  }
  function save(next, selected, message) {
    if (corrupt) throw new Error('本机档案格式有误，原数据已保留，请前往我的空间还原备份。');
    if (snapshot() !== raw) throw new Error('训练记录已在其他页面更改，请刷新后再试。');
    if (next.length > TRAINING_LIMIT) throw new Error('本机最多保存 2000 条训练，请先导出备份。');
    if (!validTraining(next)) throw new Error('记录格式有误，未保存更改。');
    const encoded = JSON.stringify(next.sort(byDate));
    if (!storageSet(TRAINING_KEY, encoded)) throw new Error('保存失败，请检查本机存储权限和可用空间。');
    raw = encoded;
    rows = next;
    update(selected);
    window.dispatchEvent(new Event('hlgdw:training'));
    report(message);
  }
  if (corrupt) {
    form.querySelector('[type=submit]').disabled = $('Upload').disabled = true;
    $('Error').textContent = '训练档案格式有误，原数据已保留，请到我的空间还原备份。';
  }
  $('Season').addEventListener('change', showSeason);
  $('Cancel').addEventListener('click', reset);
  $('More').addEventListener('click', () => {
    limit += 16;
    showRows();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const row = parseTraining(Object.fromEntries(new FormData(form)), editing || newTrainingId());
      const key = fingerprint(row);
      if (rows.some(r => r.id !== editing && fingerprint(r) === key)) {
        throw new Error('已有完全相同的记录。如需分别保存，请在备注中标明组次。');
      }
      const next = editing ? rows.map(r => r.id === editing ? row : r) : [row, ...rows];
      save(next, groupKey(row), editing ? '训练记录已修改。' : '已保存到当前浏览器。');
      reset();
      for (const key of ['date', 'event', 'distance', 'sets', 'timing']) fields[key].value = row[key];
    } catch (error) { $('Error').textContent = error.message; }
  });
  $('Rows').addEventListener('click', event => {
    const button = event.target.closest('[data-tr-op]');
    if (!button) return;
    const row = rows.find(r => r.id === button.closest('li').dataset.trainingId);
    if (!row) return;
    switch (button.dataset.trOp) {
      case 'edit':
        editing = row.id;
        $('FormTitle').textContent = '修改训练记录';
        $('Cancel').hidden = false;
        $('Error').textContent = '';
        form.querySelector('[type=submit]').textContent = '保存修改';
        for (const key of ['date', 'event', 'distance', 'sets', 'timing', 'wind', 'note']) fields[key].value = row[key] ?? '';
        fields.seconds.value = seconds(row.cs);
        jump($('FormTitle'));
        break;
      case 'remove':
        if (!window.confirm(`删除 ${row.date} 的 ${row.sets} × ${row.distance} 米训练？\n已另存的个人成绩不受影响。`)) return;
        try {
          save(rows.filter(r => r.id !== row.id), $('Season').value, '训练记录已删除。');
          if (editing === row.id) reset();
          $('LogTitle').focus({ preventScroll: true });
        } catch (error) { report(error.message); }
        break;
      case 'replay': {
        const open = button.getAttribute('aria-expanded') === 'true';
        closeReplay?.();
        closeReplay = open ? null : playback(button, row);
        break;
      }
    }
  });
  signal.addEventListener('abort', () => closeReplay?.(), { once: true });

  $('Upload').addEventListener('click', () => $('Import').click());
  $('Import').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    $('Upload').disabled = true;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('CSV 文件应不超过 2 MB。');
      const text = await file.text();
      if (signal.aborted) return;
      const { added, duplicates } = importTrainingCSV(text, rows);
      const message = `导入 ${added.length} 条，跳过 ${duplicates} 条重复记录。`;
      if (added.length) save([...added, ...rows], undefined, message);
      else report(message);
    } catch (error) {
      if (!signal.aborted) report('未导入。' + error.message);
    } finally { $('Upload').disabled = corrupt; }
  });
  const csv = source => new Blob([trainingCSV(source)], { type: 'text/csv;charset=utf-8' });
  $('Template').addEventListener('click', () => download(csv([]), '模板.csv'));
  $('CSV').addEventListener('click', () => download(csv(rows), localDate() + '.csv'));
  $('XLSX').addEventListener('click', async () => {
    try {
      const { buildTrainingWorkbook } = await import('../pb-export.js');
      if (!signal.aborted) download(buildTrainingWorkbook(rows), localDate() + '.xlsx');
    } catch { if (!signal.aborted) report('Excel 生成失败，请重试或导出 CSV。'); }
  });
  update();
}
