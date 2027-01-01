import { publicLink, activeLayer, copyText, esc, reducedMotion, storageGet, toast } from '../utils.js';
import { atDistance, compare, METHOD, references, sources } from '../race/compare.js';
import { cityPhotos } from '../data/city-photos.js';

const format = t => t.toFixed(2);
const tierName = {
  'official-result': '官方成绩', 'study-fit': '研究拟合', 'model-interpolation': '模型插值',
  'simulation': '模拟', 'user-input': '个人输入'
};

function sourceList() {
  return Object.values(references).map(runner => {
    const list = [runner.anchors[0], runner.anchors[1]].map(point => {
      const item = sources[point.sourceIds[0]];
      return `<a href="${esc(item.url)}" data-tier="${item.kind}" target="_blank" rel="noopener noreferrer">${item.title} ↗</a>`;
    });
    return `<div><h3><a href="#/athletes/${runner.slug}">${runner.name} ↗</a></h3>
      <p>${runner.meeting}，${runner.date}。反应 ${runner.reaction.toFixed(3)} 秒，终点 ${format(runner.finish)} 秒。
        ${runner === references.bolt ? '每 20 米采用生物力学报告表 4 的视频分段，60 米为 6.31 秒。' :
          '每 10 米采用论文表 3 的视频拟合，60 米为 6.279 秒。'}</p>${list.join('')}</div>`;
  }).join('');
}
function lane(name, number) {
  return `<div class="rl-runner rl-${name}" data-runner="${name}">
    <div><b>${number}</b><strong></strong><span></span><output aria-live="off"></output></div>
    <div class="rl-way" aria-hidden="true"><i></i></div>
  </div>`;
}

const markup = `<article class="rl" aria-labelledby="rl-heading">
  <header class="rl-title">
    <div><a href="#/track">← 田径</a><span aria-hidden="true">/</span> 100 米模拟器</div>
    <h1 id="rl-heading">第九道 <span lang="en">THE NINTH LANE</span></h1>
    <p>对手冲线时，你跑到了哪里？</p>
    <aside class="rl-scene" hidden></aside>
  </header>
  <div class="rl-board">
    <form class="rl-form" novalidate>
      <div class="rl-entry"><label for="rl-time">我的百米成绩</label>
      <div class="rl-time"><input type="text" inputmode="decimal" autocomplete="off" id="rl-time" name="time" required aria-describedby="rl-hint rl-error"><span>秒</span></div>
      </div>
      <div class="rl-fields">
        <label>对手<select name="vs" id="rl-vs" aria-describedby="rl-error">
          <option value="bolt">博尔特 · 9.58</option>
          <option value="su">苏炳添 · 9.83</option>
          <option value="ghost">过去的自己</option>
        </select></label>
        <label hidden>历史成绩（秒）<input name="ghost" type="text" inputmode="decimal" placeholder="上次的百米" aria-describedby="rl-error"></label>
      </div>
      <details class="rl-optional">
        <summary>反应时与个人分段</summary>
        <p>从发令开始的累计秒数，有记录的点才填。反应时留空按 0.150 秒模拟。</p>
        <div class="rl-grid">
        ${[['reaction','反应时','0.150'],['s30','30 米','可选'],['s60','60 米','可选'],['s80','80 米','可选']].map(
          ([key, label, placeholder]) => `<label>${label}<input name="${key}" type="text" placeholder="${placeholder}" inputmode="decimal" aria-describedby="rl-error"></label>`
        ).join('')}
        </div>
      </details>
      <p id="rl-error" role="alert"></p>
      <button type="submit" class="btn primary">开始对比</button>
      <p id="rl-hint" role="status"></p>
      <button type="button" id="rl-history">从训练日或个人成绩带入</button>
      <div class="rl-history" hidden></div>
    </form>
    <section class="rl-stage" aria-label="百米赛道与回放" tabindex="0">
      <div class="rl-stage-head">
        <div><strong id="rl-clock"></strong><span> s</span></div>
        <div role="group" aria-label="切换回放视图" class="rl-tabs">
          <button data-view="track" aria-pressed="true">赛道</button>
          <button data-view="finish" aria-pressed="false">冲线</button>
          <button data-view="analysis" aria-pressed="false">分析</button>
        </div>
      </div>
      <div id="rl-track">
        <div class="rl-scale" aria-hidden="true">${[0,20,40,60,80,100].map(n => `<span>${n}</span>`).join('')}</div>
        ${lane('other', '08')}${lane('you', '09')}
      </div>
      <div id="rl-analysis" hidden>
        <p>各 10 米区间平均速度（米/秒）</p>
        <div class="rl-plot" aria-hidden="true"></div>
        <p class="rl-legend"></p>
      </div>
      <div class="rl-transport">
        <button id="rl-play">播放</button>
        <input type="range" id="rl-seek" min="0" step="0.001" aria-label="回放时间，单位秒，方向键微调 0.05 秒">
        <button id="rl-restart">重播</button>
      </div>
      <div class="rl-end">
        <div class="rl-speed" role="group" aria-label="播放速度">
          ${[0.1, 0.25, 0.5, 1, 2].map(speed => `<button data-rate="${speed}" aria-pressed="${speed === 2}">${speed}×</button>`).join('')}
        </div>
        <button id="rl-finish">定位冲线</button>
      </div>
    </section>
  </div>
  <section id="rl-result" aria-label="对决结果">
    <div class="rl-score">
      <p></p><strong></strong><span></span>
    </div>
    <div class="rl-report">
      <p></p><small data-tier="simulation"></small>
      <div class="rl-actions">
        <button type="button" class="btn primary" id="rl-studio">生成对决卡</button>
        <button class="btn ghost" id="rl-copy">复制结果链接</button>
        <button class="btn ghost" id="rl-save">保存对决</button>
      </div>
      <small>分享仅含模拟参数。主动保存后，可在<a href="#/space">我的空间</a>重开。</small>
    </div>
  </section>
  <div class="rl-splits">
    <h2>每十米的变化</h2>
    <p>点击距离回看你到达该点的时刻。表内为累计用时（秒），括号内为本段均速（米/秒）。</p>
    <div id="rl-table"></div>
  </div>
  <details class="rl-method">
    <summary>数据来源与模拟方法</summary>
    <p>两场比赛对齐发令时刻。只将终点和反应时标为官方成绩，视频研究的分段标为研究拟合。分段并非独立项目成绩。表中的区间均速是计算值。</p>
    <div class="rl-sources">${sourceList()}</div>
    <p>模型 v1 按参照选手起跑后到冲线的时间比例计算位置，反应时独立处理。输入个人分段后，优先穿过个人计时点，采用单调三次 Hermite 插值（${METHOD}），起步速度为零。只有终点成绩时无法还原真实加速过程。</p>
    <p>与过去的自己对比时，以博尔特的节奏估算历史跑动，历史反应时假设为 0.150 秒。保留计时方式差异，不对手计时做额外换算。模拟范围 5–60 秒，反应时 0.080–0.500 秒，仅用于假设场景。</p>
    <a href="#/track-lab">查看经典百米模拟与三人对比 →</a>
  </details>
  <p role="status" class="sr-only" id="rl-status"></p>
</article>`;

function rowsFor(race) {
  function samples(runner) {
    const times = Array.from({ length: 11 }, (_, i) => atDistance(runner, i * 10));
    return times.map((point, i) => ({ ...point,
      // The opening ten metres start at the gun, not the first motion.
      speed: i === 0 ? 0 : 10 / (point.time - (i === 1 ? 0 : times[i - 1].time))
    }));
  }
  const other = samples(race.opponent);
  return samples(race.you).map((you, i) => ({ you, other: other[i] }));
}

function table(race, rows) {
  const cell = p => `<td data-tier="${p.tier}">${p.time.toFixed(3)}${p.speed ? ` <span>(${p.speed.toFixed(1)})</span>` : ''}
    <small>${tierName[p.tier]}</small></td>`;
  return `<table><thead><tr><th scope="col">距离</th><th scope="col">你</th><th scope="col">${race.opponent.name}</th></tr></thead>
    <tbody>${rows.map(({you,other},i) => `<tr><th scope="row"><button data-segment="${i}">${i ? i*10 + ' m' : '反应时'}</button></th>
    ${cell(you)}${cell(other)}</tr>`).join('')}</tbody></table>`;
}

function plot(rows) {
  const max = Math.max(...rows.flatMap(({ you, other }) => [you.speed, other.speed]));
  return rows.slice(1).map(({ you, other }) => `<div>
    <b style="height:${100 * other.speed / max}%"></b><i style="height:${100 * you.speed / max}%"></i>
    <span>${you.distance}</span></div>`).join('');
}

async function readLocalTimes() {
  const [{ getTraining }, { validatePB }] = await Promise.all([
    import('../training-log.js'), import('./pb.js')
  ]);
  let records;
  try { records = JSON.parse(storageGet('hlgdw25:pb', '[]')); } catch { records = []; }
  const training = getTraining().map(r => ({ ...r, source: '训练日' }));
  const best = validatePB(records) ? records.map(r => ({ ...r, source: '个人成绩' })) : [];
  return [...training, ...best]
    .filter(row => row.distance === 100 && row.cs >= 500 && row.cs <= 6000)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export default function render(page, { params = new URLSearchParams(), signal }) {
  page.innerHTML = markup;
  const $ = selector => page.querySelector(selector);
  const $$ = selector => [...page.querySelectorAll(selector)];
  const form = $('.rl-form');
  const input = key => form.elements.namedItem(key);
  const error = $('#rl-error');
  const hint = $('#rl-hint');
  const stage = $('.rl-stage');
  const seek = $('#rl-seek');
  const clock = $('#rl-clock');
  const play = $('#rl-play');
  const status = $('#rl-status');
  const tracks = ['you', 'other'].map(key => ({
    bar: $('.rl-' + key + ' .rl-way i'), label: $('.rl-' + key + ' output')
  }));
  let race, rows, tableRows, bars, animation = 0, previous = 0;
  let time = 0, rate = 2, mode = 'track', highlighted = -1;

  function stop() {
    if (animation) cancelAnimationFrame(animation);
    animation = 0;
    play.textContent = '播放';
  }

  function paint(t) {
    time = Math.max(0, Math.min(race.duration, t));
    clock.textContent = time.toFixed(3);
    seek.value = time;
    seek.setAttribute('aria-valuetext', time.toFixed(3) + ' 秒');
    const distance = race.you.positionAt(time);
    const other = race.opponent.positionAt(time);
    const startAt = mode === 'finish' ? Math.max(0, Math.floor((race.distance - 4) / 5) * 5) : 0;
    for (const [i, meters] of [distance, other].entries()) {
      const fraction = Math.max(0, (meters - startAt) / (100 - startAt));
      tracks[i].bar.style.transform = 'scaleX(' + fraction + ')';
      tracks[i].label.textContent = meters.toFixed(1) + ' m';
    }
    const idx = Math.min(10, Math.floor(distance / 10 + 1e-8));
    if (idx !== highlighted) {
      tableRows[highlighted]?.classList.remove('is-at');
      bars[highlighted - 1]?.classList.remove('is-at');
      tableRows[idx].classList.add('is-at');
      bars[idx - 1]?.classList.add('is-at');
      highlighted = idx;
    }
  }

  function setView(next) {
    mode = next;
    stage.dataset.mode = next;
    for (const button of $$('[data-view]')) button.setAttribute('aria-pressed', button.dataset.view === next);
    $('#rl-analysis').hidden = mode !== 'analysis';
    $('#rl-track').hidden = mode === 'analysis';
    const start = next === 'finish' ? Math.max(0, Math.floor((race.distance - 4) / 5) * 5) : 0;
    $$('.rl-scale span').forEach((node, i) => { node.textContent = start + i * (100 - start) / 5; });
    if (mode === 'finish') {
      stop();
      paint(race.freeze);
      status.textContent = race.summary;
    } else paint(time);
  }

  function seekTo(t) {
    stop();
    if (mode === 'finish') setView('track');
    paint(t);
  }

  function tick(now) {
    if (signal.aborted) return;
    const next = time + Math.max(0, now - previous) * rate / 1000;
    previous = now;
    const freeze = time < race.freeze && next >= race.freeze;
    paint(freeze ? race.freeze : next);
    if (freeze || time >= race.duration) {
      stop();
      status.textContent = freeze ? race.summary : '双方都已冲线。';
      if (time < race.duration) play.textContent = '继续';
    } else animation = requestAnimationFrame(tick);
  }

  function toggle() {
    if (animation) return stop();
    if (mode === 'finish') setView('track');
    if (time >= race.duration) paint(0);
    previous = performance.now();
    play.textContent = '暂停';
    animation = requestAnimationFrame(tick);
  }

  function scene() {
    const target = $('.rl-scene');
    const place = race.input.vs === 'ghost' ? null : race.input.vs === 'su' ? 'tokyo' : 'berlin';
    const photo = cityPhotos[place];
    if (target.dataset.place === (place || 'ghost')) return;
    target.dataset.place = place || 'ghost';
    target.hidden = !photo;
    target.replaceChildren();
    if (!photo) return;
    const title = place === 'tokyo' ? '东京 2021' : '柏林 2009';
    const picture = document.createElement('img');
    picture.alt = place === 'tokyo' ? '东京城市风景' : '柏林城市风景';
    picture.src = photo.thumb;
    const caption = document.createElement('span');
    caption.textContent = title;
    const credit = document.createElement('a');
    credit.textContent = '摄影 ' + photo.author + ' ↗';
    credit.href = photo.url;
    credit.target = '_blank';
    credit.rel = 'noopener noreferrer';
    target.append(picture, caption, credit);
  }
  function show(result, message) {
    stop();
    race = result;
    scene();
    rows = rowsFor(race);
    hint.textContent = message;
    seek.max = race.duration;
    $('.rl-you strong').textContent = '你';
    $('.rl-other strong').textContent = race.opponent.name;
    $('.rl-you span').textContent = format(race.you.finish) + ' s';
    $('.rl-other span').textContent = format(race.opponent.finish) + ' s';
    $('#rl-table').innerHTML = table(race, rows);
    $('.rl-plot').innerHTML = plot(rows);
    $('.rl-legend').textContent = '白色实柱为你，金色斜纹为' + race.opponent.name + '。横轴为距离（米）。';
    tableRows = $$('#rl-table tbody tr');
    bars = $$('.rl-plot > div');
    highlighted = -1;
    $('.rl-score p').textContent = race.caption;
    $('.rl-score strong').textContent = race.card.value;
    $('.rl-score span').textContent = race.card.subtitle;
    $('.rl-report p').textContent = race.summary;
    $('.rl-report small').textContent = race.card.note;
    $('#rl-save').textContent = '保存对决';
    time = race.freeze;
    setView('track');
  }

  function updateOpponent() {
    const self = input('vs').value === 'ghost';
    input('ghost').parentElement.hidden = !self;
    input('ghost').disabled = !self;
    $('.rl-fields').classList.toggle('has-ghost', self);
  }
  function clearError() {
    error.textContent = '';
    form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
  }
  function submit(event) {
    event.preventDefault();
    clearError();
    let result;
    try { result = compare(new URLSearchParams(new FormData(form))); }
    catch (err) {
      if (!(err instanceof RangeError)) throw err;
      const field = input(err.field);
      error.textContent = err.message;
      const details = field.closest('details');
      if (details) details.open = true;
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      return;
    }
    show(result, '已更新 · 比较用时包含起跑反应');
    history.replaceState(history.state, '', '#/race-lab?' + race.input.query);
    status.textContent = race.summary;
    if (matchMedia('(max-width: 760px)').matches) {
      // Wait for the result to lay out before scrolling to it.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!signal.aborted && race === result) stage.scrollIntoView({ block: 'start', behavior: 'instant' });
      }));
    }
    if (!reducedMotion()) { paint(0); toggle(); }
  }

  function setForm() {
    const incoming = new URLSearchParams(params);
    const demo = !incoming.has('time');
    if (demo) incoming.set('time', '12.00');
    let message = demo ? '示例 12.00 秒 · 可修改为你的成绩' : '来自分享的状态 · 可修改后重新对比';
    let result;
    try { result = compare(incoming); }
    catch (err) {
      if (!(err instanceof RangeError)) throw err;
      result = compare(new URLSearchParams('time=12.00'));
      error.textContent = err.message + ' 已恢复 12 秒示例。';
      message = '示例 12.00 秒 · 可修改为你的成绩';
    }
    const state = new URLSearchParams(result.input.query);
    for (const field of ['time', 'vs', 'reaction', 'ghost', 's30', 's60', 's80']) {
      input(field).value = state.get(field) ?? '';
    }
    $('.rl-optional').open = result.input.splits.length > 0 || !result.input.assumed;
    updateOpponent();
    show(result, message);
  }

  setForm();
  input('time').addEventListener('focus', () => input('time').select());
  input('time').addEventListener('click', () => input('time').select(), { once: true });
  input('vs').addEventListener('change', updateOpponent);
  form.addEventListener('submit', submit);
  form.addEventListener('input', () => {
    clearError();
    stop();
    hint.textContent = '点击「开始对比」更新下方结果。';
  });

  $('#rl-history').addEventListener('click', async () => {
    const area = $('.rl-history');
    if (!area.hidden) { area.hidden = true; return; }
    let entries;
    try { entries = await readLocalTimes(); }
    catch { if (!signal.aborted) toast('暂时无法读取本机记录，可直接输入成绩。'); return; }
    if (signal.aborted) return;
    area.hidden = false;
    if (!entries.length) {
      area.innerHTML = '<p>还没有符合范围的百米记录。可手动输入，或到<a href="#/training">训练日</a>记录。</p>';
      return;
    }
    area.innerHTML = `<label>本机百米记录<select>${entries.map(entry =>
      `<option value="${format(entry.cs / 100)}">${esc(entry.date)} · ${format(entry.cs / 100)} s · ${entry.timing === 'hand' ? '手计' : '电计'} · ${entry.source}</option>`
    ).join('')}</select></label>
    <button type="button" data-apply="time">作为本次成绩</button>
    <button type="button" data-apply="ghost">与这次记录对决</button>`;
  });

  function action(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const { view, rate: speed, segment, apply } = button.dataset;
    if (view) setView(view);
    if (speed) {
      rate = Number(speed);
      for (const b of $$('[data-rate]')) b.setAttribute('aria-pressed', b === button);
    }
    if (segment) {
      seekTo(rows[Number(segment)].you.time);
      stage.scrollIntoView({ block: 'start', behavior: 'instant' });
      seek.focus({ preventScroll: true });
    }
    if (apply) {
      const value = $('.rl-history select').value;
      if (apply === 'ghost') {
        input('vs').value = 'ghost';
        updateOpponent();
      }
      input(apply).value = value;
      input(apply).dispatchEvent(new Event('input', { bubbles: true }));
      $('.rl-history').hidden = true;
      input(apply).focus();
    }
  }
  page.addEventListener('click', action, { signal });
  play.addEventListener('click', toggle);
  $('#rl-restart').addEventListener('click', () => { seekTo(0); toggle(); });
  $('#rl-finish').addEventListener('click', () => setView('finish'));
  $('#rl-studio').addEventListener('click', async () => {
    const {makePoster} = await import('../poster.js');
    if (signal.aborted) return;
    const vs = race.input.vs;
    await makePoster({
      url: publicLink('#/race-lab'+(['bolt','su'].includes(vs)?'?vs='+vs:'')),
      tag:'第九道', action:'扫码进入第九道', title:race.card.title, lead:'模拟对决，分段为估算。扫码进入第九道。',
      date:new Date().toISOString().slice(0,10),
      race:{ time:format(race.you.finish), gap:race.card.value, summary:race.summary }
    });
  }, {signal});
  $('#rl-copy').addEventListener('click', event => copyText(race.card.url, event.currentTarget));
  $('#rl-save').addEventListener('click', async event => {
    const button = event.currentTarget;
    const url = '#/race-lab?' + race.input.query;
    try {
      const { saveDuel } = await import('../space/duels.js');
      if (signal.aborted) return;
      if (!saveDuel(url)) throw new Error('storage');
      if (url.endsWith(race.input.query)) button.textContent = '已保存';
      toast('已保存到我的空间');
    } catch { if (!signal.aborted) toast('未能保存，请检查本机可用空间。'); }
  });
  seek.addEventListener('input', () => seekTo(Number(seek.value)));
  stage.addEventListener('keydown', e => {
    if (activeLayer() || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === ' ' && !e.target.closest('button')) {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
    const keys = { ArrowLeft: time - 0.05, ArrowRight: time + 0.05, Home: 0, End: race.duration };
    if (Object.hasOwn(keys, e.key)) { e.preventDefault(); seekTo(keys[e.key]); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, { signal });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', stop, { signal });
  signal.addEventListener('abort', stop, { once: true });
}
