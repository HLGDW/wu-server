import {activeLayer, esc, reducedMotion, safeURL, toast} from '../utils.js';
import {at, distanceAt, distanceLabel, distances, readDistance, readRunners, series, standings, validRace, validStudy} from './trace-model.js';

async function load(path, signal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 9500);
  signal.addEventListener('abort', abort, {once:true});
  try {
    const response = await fetch('/data/x/' + path + '.json', {signal:controller.signal});
    if (!response.ok) throw new Error();
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

const mark = '<span class="xt-mark" lang="en">TRACE<i>.</i></span>';
const line = '<span class="xt-spectrum" aria-hidden="true"></span>';
const colors = ['#f2c230', '#43d4c0', '#ff865e'];
const link = (label, url) => `<a href="${esc(safeURL(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
const actions = `<div class="xt-actions">
  <button type="button" data-source>核对信源</button>
  <button type="button" data-pin aria-pressed="false">钉住</button>
  <button type="button" data-share>分享这一帧 ↗</button>
</div>`;
function nav(shared) {
  return `<div class="xt-nav"><a href="#/trace" aria-label="返回 TRACE 专题目录">← ${mark}</a>
    <a href="#/home">${shared ? '进入品牌首页' : '返回品牌首页'} ↗</a></div>`;
}

function dock(race, ticks) {
  const end = race ? 100 : ticks.length - 1;
  return `<div class="xt-dock" role="group" aria-label="判读标尺">
    <div class="xt-transport">
      <a class="xt-exit" href="#/trace" data-route-back>← 返回</a>
      ${race ? `<button type="button" data-play>播放</button>
      <button type="button" data-speed aria-label="播放速度" title="切换播放速度">0.5×</button>` : ''}
      <button type="button" data-step="-1" aria-label="${race?'前一个 10 米节点':'上一条证据'}">←</button>
      <output class="xt-distance" aria-live="off" for="xt-slider"></output>
      <button type="button" data-step="1" aria-label="${race?'后一个 10 米节点':'下一条证据'}">→</button>
    </div>
    <div class="xt-scrub">
      <input id="xt-slider" type="range" min="0" max="${end}" step="${race ? '0.1' : '1'}"
        aria-label="${race?'比赛距离，单位米':'事件时间线'}">
      <div class="xt-ticks">${ticks.map((t,i)=>`<button type="button" data-tick="${race ? i*10 : i}" aria-label="${esc(t)}${race?' 米':''}">${esc(t)}</button>`).join('')}</div>
    </div>
  </div>`;
}

function modal(view, signal) {
  const panel = view.querySelector('dialog');
  panel.addEventListener('click', e => {
    if (e.target === panel || e.target.closest('[data-close]')) panel.close();
  }, {signal});
  signal.addEventListener('abort', () => panel.close(), {once:true});
  return (label, content, button) => {
    panel.innerHTML = `<article>
      <div class="xt-nav">${mark}<button data-close aria-label="关闭抽屉" autofocus>关闭 ×</button></div>
      <h2 id="xt-source-title">${esc(label)}</h2>${content}</article>`;
    panel.addEventListener('close', () => {if (!signal.aborted) button.focus({preventScroll:true});}, {once:true});
    panel.showModal();
  };
}

function controls(view, route, config) {
  const {signal, params} = route;
  const $ = selector => view.querySelector(selector);
  const {id, end, step, render, state, sources, advance, title} = config;
  const slider = $('#xt-slider'), pin = $('[data-pin]'), play = $('[data-play]');
  const shared = params.get('view') === 'share';
  let current = config.initial, running = false, rate = .5, playFrame, inputFrame, save;
  const frameUrl = () => {
    const {at, compare} = state(current);
    return '#/trace/' + id + '?at=' + encodeURIComponent(at) + (compare?.length ? '&compare=' + compare.join(',') : '');
  };
  function updatePin() {
    const saved = save?.hasFrame(frameUrl()) || false;
    pin.setAttribute('aria-pressed', String(saved));
    pin.textContent = saved ? '已钉住' : '钉住';
  }
  function commit() {
    if (signal.aborted) return;
    const url = frameUrl() + (shared ? '&view=share' : '');
    if (location.hash !== url && location.hash.split('?')[0] === '#/trace/' + id) history.replaceState(history.state, '', url);
    updatePin();
  }
  const output = $('.xt-distance');
  const left = $('[data-step="-1"]'), right = $('[data-step="1"]');
  function paint(value, sync = true) {
    current = Math.max(0, Math.min(end, value));
    slider.value = String(current);
    const label = render(current);
    output.textContent = label;
    slider.setAttribute('aria-valuetext', id === 'deepseek' ? label + '，' + title(current) : label);
    left.disabled = current === 0;
    right.disabled = current === end;
    if (play) play.textContent = running ? '暂停' : current === end ? '重播' : '播放';
    if (sync) commit();
  }
  function stop() {
    cancelAnimationFrame(inputFrame);
    if (!running) return;
    running = false;
    cancelAnimationFrame(playFrame);
    if (!signal.aborted) paint(current);
  }
  function go(value) {
    stop();
    paint(value);
  }
  function stepBy(dir) {
    go((dir < 0 ? Math.ceil(current/step)-1 : Math.floor(current/step)+1) * step);
  }
  function start() {
    if (current === end) paint(0);
    running = true;
    const initial = current, now = performance.now();
    let lastCommit = now;
    function tick(stamp) {
      if (signal.aborted || !running) return;
      if (document.hidden || activeLayer()) {stop();return;}
      const next = advance(initial, Math.max(0, stamp-now) * rate / 1000);
      if (next >= end) { go(end); return; }
      const value = reducedMotion() ? Math.max(initial, Math.floor(next/step)*step) : next;
      if (value !== current) {
        const sync = stamp-lastCommit > 250;
        paint(value, sync);
        if (sync) lastCommit = stamp;
      }
      playFrame = requestAnimationFrame(tick);
    }
    play.textContent = '暂停';
    playFrame = requestAnimationFrame(tick);
  }
  slider.addEventListener('input', () => {
    const value = slider.valueAsNumber;
    stop();
    inputFrame = requestAnimationFrame(() => paint(value, false));
  }, {signal});
  slider.addEventListener('change', () => go(slider.valueAsNumber), {signal});
  slider.addEventListener('pointerdown', stop, {signal});
  slider.addEventListener('keydown', event => {
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    switch (event.key) {
      case 'ArrowLeft': stepBy(-1); break;
      case 'ArrowRight': stepBy(1); break;
      case 'Home': go(0); break;
      case 'End': go(end); break;
      case 'Enter': stop(); sources(current,slider); break;
      default: return;
    }
    event.preventDefault();
  }, {signal});
  view.addEventListener('click', async event => {
    const b = event.target.closest('button');
    if (!b || b.closest('dialog')) return;
    if (b === play) {running ? stop() : start();return;}
    if ('speed' in b.dataset) {
      const resume = running;
      stop();
      rate = rate === .5 ? 1 : rate === 1 ? .25 : .5;
      b.textContent = rate + '×';
      if (resume) start();
      return;
    }
    stop();
    if ('step' in b.dataset) stepBy(+b.dataset.step);
    if ('tick' in b.dataset) go(+b.dataset.tick);
    if ('source' in b.dataset) sources(current, b);
    if ('share' in b.dataset) {
      try {
        const {openTraceShare} = await import('./share.js');
        if (!signal.aborted) await openTraceShare({id, ...state(current)}, b);
      } catch { if (!signal.aborted) toast('分享暂不可用，请稍后重试。'); }
    }
    if (b === pin) {
      try {
        save ??= await import('./delta.js');
        if (signal.aborted) return;
        const result = save.toggleFrame(frameUrl(), title(current));
        updatePin();
        toast(result === 'failed' ? '本机暂时无法保存' : result === 'saved' ? '已存入我的空间' : '已取消钉住');
      } catch { toast('本机暂时无法保存'); }
    }
    if (config.interact) config.interact(b, current, () => go(current));
  }, {signal});
  signal.addEventListener('abort', stop, {once:true});
  document.addEventListener('visibilitychange', stop, {signal});
  paint(current, false);
  import('./delta.js').then(mod => {save = mod; if (!signal.aborted) updatePin();}).catch(()=>{});
}

// Charts compare only published intervals. No claim of instantaneous velocity or interpolated split times.
function chart(all, racers, kind) {
  const curves = racers.map(a=>series(all, a, kind));
  const speed = kind === 'speed';
  const cap = speed ? 13 : 150;
  const title = speed ? '区间均速' : '落后该段第一名';
  const unit = speed ? 'm/s' : 'ms';
  const x = i => 2 + i * (316 / 9);
  const y = value => 100 - value / cap * 94;
  const lines = curves.map((curve,k) => {
    const pairs = curve.map((value,i) => [x(i), y(value)]);
    return `<g stroke="${colors[k]}" fill="${colors[k]}">
      <polyline points="${pairs.join(' ')}" stroke-dasharray="3 3" opacity=".7" stroke-width="1.5" fill="none"/>
      ${pairs.map(([u,v])=>`<circle cx="${u}" cy="${v}" r="2"/>`).join('')}
    </g>`;
  }).join('');
  return `<figure>
    <figcaption>${title}<small>${unit}</small></figcaption>
    <div class="xt-plot">
      <span>${cap}</span>
      <svg viewBox="0 0 320 104" preserveAspectRatio="none" role="img" aria-label="${title}，下方列出各段数值">${lines}</svg>
      <span>0</span>
    </div>
    <div class="xt-xaxis"><span>10 m</span><span>40 m</span><span>70 m</span><span>100 m</span></div>
    <details><summary>查看逐段数值</summary>
      <table><thead><tr><th>米</th>${racers.map(a=>`<th>${esc(a.name)}</th>`).join('')}</tr></thead>
      <tbody>${distances.slice(1).map((d,i)=>`<tr><th>${d}</th>${curves.map(c=>`<td>${c[i].toFixed(speed ? 2 : 0)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </details>
  </figure>`;
}
function comparison(all, selected) {
  const people = selected.map(id=>all.find(a=>a.id === id));
  return `<div class="xt-key">${people.map((a,i)=>`<span style="--ink:${colors[i]}">${esc(a.name)}　${a.rt.toFixed(3)} s</span>`).join('')}</div>
    <div class="xt-pair">${chart(all,people,'speed')}${chart(all,people,'gap')}</div>
    <p class="xt-note">均速由每 10 米累计用时相减后换算，首段含起跑反应。终点前两名按千分秒计算，其余读数精确至百分秒。虚线仅帮助比较相邻读数。</p>`;
}
function analysis(runners) {
  return `<section class="xt-analysis">
    <div class="xt-section"><div><p class="xt-meta">01　/　FINISH</p><h2>终点的五毫秒</h2></div>
    <p>90 米时，莱尔斯还差 0.01 秒。终点两人都报 9.79 秒，千分秒读数分出了先后。</p></div>
    <div class="xt-finish">
      <div><strong>9.78<span>4</span></strong>第 7 道 · 莱尔斯</div>
      <div class="xt-mag"><b>+ 5 ms</b><i aria-hidden="true"></i></div>
      <div><strong>9.78<span>9</span></strong>第 4 道 · 汤普森</div>
    </div>
    <p class="xt-note">时间差示意，每格 1 毫秒。图中没有使用终点摄影，无法据此推断准确的反超位置。</p>
    <div class="xt-section"><div><p class="xt-meta">02　/　COMPARE</p><h2>谁的后程更快？</h2></div>
    <p>选 2–3 人比较起跑反应、区间均速和与领先者的差距。点击已选选手可取消。</p></div>
    <div class="xt-switches" role="group" aria-label="选择对比运动员">${runners.map(a=>`<button type="button" data-runner="${a.id}" title="${esc(a.english)}">${esc(a.name)}</button>`).join('')}</div>
    <div class="xt-plots"></div>
  </section>`;
}

function paris(view, route, data) {
  const {athletes} = data;
  const shared = route.params.get('view') === 'share';
  let selection = readRunners(athletes, route.params.get('compare'));
  const runners = [...athletes].sort((a, b) => a.lane - b.lane);
  view.innerHTML = `<article class="xt xt-race">
    ${nav(shared)}
    <header class="xt-title">
      <div><p class="xt-meta">PARIS 2024 &nbsp; / &nbsp; 04 AUG &nbsp; · &nbsp; +1.0 m/s</p>
        <h1>男子百米决赛</h1></div>
      ${actions}
    </header>
    <section class="xt-race-stage" aria-label="巴黎男子 100 米决赛">
      <div class="xt-lead">
        <div><span class="xt-tag"></span><strong class="xt-read"></strong></div>
        <div><h2 class="xt-story"></h2><p class="xt-sub"></p></div>
      </div>
      <div class="xt-axis"><span>道次 · 选手</span><span>落后 0.15 秒　　　　　　领先</span><button type="button" data-order aria-pressed="false" title="切换按名次或道次排列">按名次 ↓</button></div>
      <div class="xt-lanes">${runners.map(a=>`<div class="xt-lane" data-lane="${a.lane}">
        <span class="xt-name"><b>${a.lane}</b> ${esc(a.name)} <small>${esc(a.country)}</small></span>
        <span class="xt-strip" aria-hidden="true"><i></i></span>
        <span class="xt-rank" title="排名"></span><span class="xt-time" title="用时（秒）"></span>
      </div>`).join('')}</div>
      <p class="xt-note">单位为秒。10 米节点间为插值示意。<span>亮点越靠右，用时越短。</span></p>
    </section>
    ${dock(true, distances)}
    ${shared ? `<div class="xt-next"><button data-tick="90">回到 90 米</button><button data-tick="100">查看终点判读 →</button><button data-source>核对官方原表 ↗</button></div>` : ''}
    ${analysis(runners)}
    <div class="xt-next"><a href="#/track">浏览田径赛场 →</a><a href="#/trace/deepseek">下一篇 · DeepSeek 到底花了多少钱？ ↗</a></div>
    <dialog class="xt-drawer" aria-labelledby="xt-source-title"></dialog>
  </article>`;
  const open = modal(view, route.signal);
  const $ = selector => view.querySelector(selector);
  const nodes = new Map(runners.map(a=>{
    const node = $('[data-lane="'+a.lane+'"]');
    return [a.id, {node, strip:node.querySelector('i'), rank:node.querySelector('.xt-rank'),time:node.querySelector('.xt-time')}];
  }));
  function redraw() {
    for (const b of view.querySelectorAll('[data-runner]')) {
      const i = selection.indexOf(b.dataset.runner);
      b.setAttribute('aria-pressed', String(i >= 0));
      b.style.setProperty('--ink', colors[i] || 'var(--muted-xt)');
    }
    $('.xt-plots').innerHTML = comparison(athletes,selection);
  }
  redraw();
  const read = $('.xt-read'), tag = $('.xt-tag'), story = $('.xt-story'), sub = $('.xt-sub');
  const axis = $('.xt-axis span:nth-child(2)');
  let lastSet, lastHeading, ordered = false;
  function render(m) {
    const calc = m % 10 !== 0;
    const rows = standings(athletes,m);
    const lyles = rows.find(r => r.athlete.id === 'lyles');
    const gap = Math.round(lyles.gap*100) / 100;
    const group = m === 0 ? 'rt' : calc ? 'approx' : 'split';
    if (lastHeading !== group) {
      lastHeading = group;
      $('.xt-race-stage').classList.toggle('is-model',calc);
      tag.textContent = calc ? '插值示意' : m ? '官方分段' : '官方反应时';
      axis.textContent = m ? '落后 0.15 秒　→　领先' : '反应时间长　→　短';
    }
    read.textContent = distanceLabel(m);
    const headline = m===0 ? '枪响后的第一步' : m===100 ? '仅差 0.005 秒' :
      calc ? '此处为推算位置' : '莱尔斯 · 第 ' + lyles.rank + ' 名';
    const info = m===0 ? '科尔利反应最快，0.108 秒。' :
      m===100 ? '同为 9.79 秒，莱尔斯率先撞线。' :
      calc ? '两点间按匀速估算，不判定实际反超位置。' :
      '用时 ' + lyles.time.toFixed(2) + ' 秒，落后' + rows[0].athlete.name + ' ' + gap.toFixed(2) + ' 秒。';
    if (story.textContent !== headline) story.textContent = headline;
    if (sub.textContent !== info) sub.textContent = info;
    const scale = .15;
    for (const {athlete:a, rank, gap, time, index} of rows) {
      const {node, strip, rank:rankNode, time:timeNode} = nodes.get(a.id);
      const color = colors[selection.indexOf(a.id)] || '#94949f';
      const order = ordered ? index-(a.lane-2) : 0;
      const transform = 'translate3d(0,' + order*100 + '%,0)';
      if (node.style.transform !== transform) node.style.transform = transform;
      if (lastSet !== selection) node.style.setProperty('--ink', color);
      strip.style.transform = 'translate3d(' + (-100 * Math.min(1, gap/scale)) + '%,0,0)';
      const shown = (calc ? '≈' : '') + time.toFixed(m===0 || (m===100 && a.finishMs) ? 3 : 2);
      const place = rank ?? '—';
      if (timeNode.textContent !== shown) timeNode.textContent = shown;
      if (rankNode.textContent !== String(place)) rankNode.textContent = place;
    }
    lastSet=selection;
    return distanceLabel(m);
  }
  controls(view,route,{
    id:'paris', end:100, step:10, initial:readDistance(route.params.get('at')), render,
    state:m=>({at:distanceLabel(m),compare:selection.slice()}),
    interact(b,m,refresh) {
      if ('order' in b.dataset) {
        ordered = !ordered;
        b.textContent = ordered ? '按道次 ↓' : '按名次 ↓';
        b.setAttribute('aria-pressed',String(ordered));
        refresh();
        return;
      }
      const id = b.dataset.runner;
      if (!id) return;
      if (selection.includes(id)) {
        if (selection.length === 2) return toast('至少保留两人。选入一名新选手后，即可取消原有选手。');
        selection = selection.filter(other=>id !== other);
      } else {
        if (selection.length === 3) return toast('最多选择三人，请先取消一人。');
        selection = [...selection,id];
      }
      redraw();
      refresh();
    },
    title:m=>'巴黎百米 · ' + distanceLabel(m),
    advance:(m,t)=>distanceAt(athletes,(m ? Math.min(...athletes.map(a=>at(a,m))) : 0)+t),
    sources:(m,b)=>open('巴黎奥运会官方成绩册', `<p>男子 100 米决赛　${esc(data.date)}</p>
      <p>${link('决赛成绩与反应时 · 第 3 页', data.results)}</p>
      <p>${link('Race Analysis 分段与名次 · 第 5 页',data.source)}</p>
      <p>每 10 米沿用官方表列名次。显示的百分秒相同，名次也可能不同。发令后的反应时不参与名次排序。</p>
      <p>连续距离按相邻节点匀速推算。最初 10 米从起跑反应后开始估算，无法精确判断超越发生的位置。终点仅前两名列出千分秒。</p>
      <p>核对日期　${esc(data.verifiedAt)}</p>`,b)
  });
}

const amount = n => n.toLocaleString('en-US');
const fallbackTerms = {'moe':'混合专家','gpu-hours':'GPU 小时','pre-training':'预训练','context-extension':'上下文扩展',
  'post-training':'后训练','ablation':'消融实验','capex':'资本性支出','reinforcement-learning':'强化学习',
  'open-weights':'开放权重','distillation':'蒸馏'};
function deepseek(view, route, data) {
  const shared = route.params.get('view') === 'share';
  const {frames, stages} = data;
  const total = stages.reduce((sum,stage)=>sum+stage.cost,0);
  const hours = stages.reduce((sum,stage)=>sum+stage.hours,0);
  const initial = Math.max(0, frames.findIndex(f=>f.id === route.params.get('at')));
  const number = n => String(n).padStart(2,'0');
  view.innerHTML = `<article class="xt xt-ai">
    ${nav(shared)}
    <header class="xt-title">
      <div><p class="xt-meta">DEEPSEEK　/　V3 ≠ R1</p><h1>DeepSeek 到底花了多少钱？</h1></div>
      ${actions}
    </header>
    <section class="xt-proof">
      <div class="xt-total">
        <p class="xt-meta">V3　/　正式训练费用估算</p>
        <strong>${amount(total)}</strong>
        <p>${amount(hours)} H800 GPU 小时 × 2 美元</p>
        <p class="xt-note">按报告假设折算，不含前期试验。</p>
      </div>
      <div class="xt-caption"></div>
    </section>
    ${dock(false,frames.map((_,i)=>number(i+1)))}
    <div class="xt-question"></div>
    <div class="xt-next">
      <button data-tick="0">拨回 V3 发布</button><button data-tick="${frames.length-1}">哪些事情仍不确定？</button>
      <button data-source>核对这一帧的出处 ↗</button>
    </div>
    <section class="xt-invoice">
      <div class="xt-section"><div><p class="xt-meta">TABLE　01　/　DEEPSEEK-V3</p><h2>三段训练，三笔估算</h2></div>
      <p>成本来自同一份 V3 技术报告。先看训练用时，再看折算的美元金额。</p></div>
      <table><thead><tr><th>训练阶段</th><th>GPU 小时</th><th>美元</th></tr></thead>
      <tbody>${stages.map(s=>`<tr><th>${esc(s.name)}</th><td>${amount(s.hours)}</td><td>${amount(s.cost)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th>合计</th><td>${amount(hours)}</td><td>${amount(total)}</td></tr></tfoot></table>
      <p class="xt-note">${link('查阅技术报告表 1',frames.find(f=>f.id==='paper').sources[0].url)}</p>
    </section>
    <div class="xt-next"><a href="#/ai/primer">打开 AI 知识库 ↗</a><a href="#/trace/paris?at=90m">另一篇 · 巴黎的五毫秒 →</a></div>
    <dialog class="xt-drawer" aria-labelledby="xt-source-title"></dialog>
  </article>`;
  const open = modal(view, route.signal);
  const caption = view.querySelector('.xt-caption'), question = view.querySelector('.xt-question');
  const ticks = [...view.querySelectorAll('.xt-ticks button')];
  let previous = -1;
  function render(i) {
    if (previous !== i) {
      previous = i;
      const f = frames[i];
      const tag = ['red','orange','gold','teal','blue'].includes(f.channel) ? f.channel : 'blue';
      const frame = number(i+1) + ' / ' + number(frames.length);
      caption.dataset.tone = tag;
      caption.innerHTML = `<p class="xt-meta">${frame}　·　${esc(f.badge)}　${esc(f.date || '')}</p>
        <h2>${esc(f.headline)}</h2><p>${esc(f.summary)}</p>`;
      question.innerHTML = `<div><h3>${esc(f.claim)}</h3></div>
        <div><p>${esc(f.evidence)}</p>
        <div class="xt-terms">${f.terms.map(t=>`<button data-term="${esc(t)}">${esc(fallbackTerms[t] || t)}</button>`).join('')}</div></div>`;
      ticks.forEach((t,index)=> {
        t.setAttribute('aria-label', frames[index].headline);
        t.setAttribute('aria-pressed', String(index===i));
      });
    }
    return number(i+1) + ' / ' + number(frames.length);
  }
  let concepts;
  controls(view,route,{
    id:'deepseek', end:frames.length-1, step:1, initial, render,
    state:i=>({at:frames[i].id,compare:[]}),
    title:i=>'DeepSeek · ' + frames[i].headline,
    sources:(i,b)=>open('来源与核对范围', `<p>${esc(frames[i].headline)}</p>
      ${frames[i].sources.map(s=>`<p>${link(s.name,s.url)}<br><small>${esc(s.date)}</small></p>`).join('')}
      <p>${esc(frames[i].evidence)}</p>
      <p>编辑核对　${esc(data.verifiedAt)}</p>`,b),
    async interact(b) {
      const term = b.dataset.term;
      if (!term) return;
      const href = '#/ai/primer?term=' + encodeURIComponent(term);
      const label = fallbackTerms[term] || term;
      open(label,'<p role="status">正在读取释义…</p>',b);
      const status = view.querySelector('dialog [role="status"]');
      try {
        concepts ??= await load('signal/concepts', route.signal);
        const c = concepts.find(row=>row.id===term);
        if (!c) throw new Error();
        status.innerHTML = `<b>${esc(c.english)}</b><br>${esc(c.oneLiner)}<br><br>${esc(c.whyItMatters)}
          <br><br>${link(c.source.name,c.source.url)}<br><a href="${esc(href)}">到知识库继续阅读 →</a>`;
      } catch {
        status.innerHTML = `词条暂时无法读取。请联网后重新点开，或<a href="${esc(href)}">访问 AI 知识库</a>。`;
      }
    }
  });
}

export default async function trace(view,route) {
  const id = route.key.split('/')[1];
  if (!id || !['paris','deepseek'].includes(id)) return directory(view);
  try {
    const data = await load('traces/' + id,route.signal);
    if (route.signal.aborted) return;
    if (id === 'paris' && validRace(data)) return paris(view,route,data);
    if (id === 'deepseek' && validStudy(data)) return deepseek(view,route,data);
  } catch (error) { if (route.signal.aborted) return; }
  const root = document.documentElement;
  root.removeAttribute('data-x-trace');
  root.removeAttribute('data-x-share');
  view.innerHTML = `<section class="xt" role="alert"><h1>专题暂时无法载入</h1><div class="xt-next"><button data-retry>重新加载</button><a href="#/trace">查看专题目录</a></div></section>`;
  const retry = view.querySelector('[data-retry]');
  retry.addEventListener('click', async () => {
    retry.disabled = true;
    retry.textContent = '正在重试…';
    await trace(view,route);
    if (route.signal.aborted) return;
    const again = view.querySelector('[data-retry]');
    if (again) return again.focus();
    root.setAttribute('data-x-trace','');
    root.toggleAttribute('data-x-share', route.params.get('view') === 'share');
    document.title = view.querySelector('h1').textContent.trim() + ' · HLGDW';
    view.querySelector('#xt-slider').focus({preventScroll:true});
  },{signal:route.signal,once:true});
}

function directory(view) {
  view.innerHTML = `<section class="xt xt-directory"><h1>${mark} 深度判读</h1>${line}
    <a href="#/trace/paris?at=90m"><b>0.005</b><div><p class="xt-meta">01 / PARIS 2024</p>从第八名到奥运冠军 ↗<p>终点只有五毫秒的差距。回到 90 米，谁还在前面？</p></div></a>
    <a href="#/trace/deepseek"><b>$5,576,000</b><div><p class="xt-meta">02 / DEEPSEEK</p>DeepSeek 到底花了多少钱？ ↗<p>拨回模型发布时刻，看看哪一份报告写下了这个数字。</p></div></a>
  </section>`;
}
