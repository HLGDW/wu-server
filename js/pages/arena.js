import { esc, publicLink, storageGet, toast } from '../utils.js';
import { defaultProfile, getProfile, profiles, sources } from '../arena/data.js';
import { appendLeg, batonPath, compactBaton, decodeBaton, encodeBaton } from '../arena/baton.js';
import { atDistance, parseRace, relayRace, simulate, studioLink } from '../arena/engine.js';
import { saveBaton, saveRace } from '../arena/storage.js';
import { mountTrack } from '../arena/track.js';

const format = t => t.toFixed(2);
const ordinal = c => c.o + c.e.length;
const total = profiles.length, women = profiles.filter(p => p.gender === 'women').length;
const archive = `已核实 ${total} 场 · 女子 ${women} 场 · 含至少 3 个中间分段 ${profiles.filter(p => p.anchors.length >= 5).length} 场`;
const options = ['men', 'women'].map(gender =>
  `<optgroup label="${gender === 'men' ? '男子' : '女子'} 100 米">${profiles.filter(p => p.gender === gender).map(p =>
    `<option value="${p.id}">${p.name} · ${p.meeting.slice(-4)} · ${format(p.finish)}</option>`).join('')}</optgroup>`).join('');
const field = (name, label, placeholder, mode = 'decimal') => `<label>${label}
  <input name="${name}" type="text" autocomplete="off" inputmode="${mode}" placeholder="${placeholder}" aria-describedby="ar-error"></label>`;
function entry(baton, chain) {
  return `<form class="ar-form" novalidate>
    ${baton ? `<h2>${chain ? '接第 ' + (ordinal(chain) + 1) + ' 棒' : '发起接力'}</h2>` : ''}
    <label class="ar-entry">我的百米成绩<span><input type="text" inputmode="decimal" name="time" autocomplete="off" required placeholder="12.00" aria-describedby="ar-error ar-hint"> s</span></label>
    ${chain ? '' : `<label>${baton ? '接力节奏参照' : '对手 / 节奏参照'}<select name="perf" aria-describedby="ar-error">${options}</select></label>`}
    <div class="ar-note">
      <p id="ar-hint"><span hidden>来自 CHRONO 的基准用时。<br></span>5.00–60.00 秒，含起跑反应</p>
      <button class="ar-local" type="button" aria-expanded="false" aria-controls="ar-history" aria-label="带入成绩，来自训练日或个人成绩">带入成绩</button>
    </div>
    <div class="ar-history" id="ar-history" hidden></div>
    ${baton ? `<div class="ar-baton-fields">${field('nick', '昵称 · 可匿名', '最多 12 字', 'text')}${chain ? '' : field('challenge', '挑战 · 可选', '给下一棒留言', 'text')}</div>` : ''}
    <details class="ar-options"><summary>${baton ? '反应时' : '反应时、分段与更多对手'}</summary>
      <p>从发令开始计时，单位为秒。反应时留空按 0.150 秒模拟。</p>
      <div>${field('reaction', '反应时', '0.150')}${baton ? '' : [30, 60, 80].map(d => field('s' + d, d + ' 米累计', '可选')).join('')}</div>
      ${baton ? '' : `<label>第二参照 · 仅同屏显示<select name="extra" aria-describedby="ar-error"><option value="">不添加</option>${options}</select></label>
       ${field('ghost', '与过去的我对比 · 替换主对手', '填入过去的百米用时')}`}
    </details>
    ${baton ? '<p>接力者自填，链接持有人可查看。请勿填写真实身份信息。</p>' : ''}
    <p id="ar-error" role="alert" hidden></p>
    <button class="ar-primary" type="submit">${baton ? chain ? '接棒并生成新链接' : '生成第一棒链接' : '计算我的位置'} <span aria-hidden="true">↗</span></button>
  </form>`;
}
function stage(race) {
  const people = [race.you, race.opponent, race.extra].filter(Boolean);
  return `<section class="ar-stage" aria-label="百米模拟回放">
    <div class="ar-hud">
      <div><span class="ar-clock"></span> <span>s</span></div>
      <div class="ar-angles" role="group" aria-label="选择视角">
        <button data-angle="broadcast">转播</button><button data-angle="first">迎面</button><button data-angle="photo">侧视</button>
      </div>
    </div>
    <canvas role="img" aria-label="百米位置模拟。${esc(race.caption + race.value + '。' + race.summary)}"></canvas>
    <div class="ar-stats">${people.map((person, i) => `<div>
      <span class="ar-lane">0${[5, 4, 6][i]}</span>
      <strong>${esc(person.name)}</strong><span>${format(person.finish)} s</span>
      <span class="ar-distance"><i></i></span><span class="ar-pos"></span>
    </div>`).join('')}</div>
    <div class="ar-controls">
      <button class="ar-play">播放</button>
      <input type="range" aria-label="模拟时间，左右键步进 0.05 秒，按住 Shift 步进 0.01 秒" min="0" step="0.001" class="ar-scrub">
      <span class="ar-gap"></span>
      <details class="ar-playback"><summary>播放选项</summary>
        <div><button class="ar-replay">从头跑</button><button class="ar-freeze">冲线定格</button>
          <select class="ar-speed" aria-label="回放倍速">${[.1, .25, .5, 1, 2].map(n => `<option value="${n}"${n === 1 ? ' selected' : ''}>${n}×</option>`).join('')}</select>
        </div>
      </details>
      <small class="ar-light" hidden>已切换轻量画面</small>
    </div>
  </section>`;
}
function splits(race) {
  const rows = Array.from({ length: 10 }, (_, i) => {
    const d = (i + 1) * 10, me = atDistance(race.you, d), ref = atDistance(race.opponent, d);
    const previous = i ? atDistance(race.you, d - 10).time : 0;
    const speed = 10 / (me.time - previous);
    return { d, me, ref, speed };
  });
  const top = Math.max(...rows.map(r => r.speed));
  const stamp = p => {
    if (p.kind === 'model') return '≈' + p.time.toFixed(3);
    if (p.distance === 100) return format(p.time);
    return p.kind === 'user' ? String(p.time) : p.time.toFixed(race.ref.source === 'tokyo' ? 3 : 2);
  };
  return `<details class="ar-detail">
    <summary>每 10 米分析 <span>分段 · 速度</span></summary>
    <p>点距离可定位到第五道经过该点的时刻。累计时间单位为秒，≈ 表示模型插值。平均速度按每 10 米耗时计算，首段含反应时。</p>
    <table><thead><tr><th scope="col">米</th><th scope="col">${esc(race.you.name)}</th><th scope="col">${esc(race.opponent.name)}</th><th scope="col">均速 m/s</th></tr></thead>
      <tbody>${rows.map(r => `<tr><th scope="row"><button data-when="${r.me.time}" aria-label="定位到 ${r.d} 米">${r.d}</button></th>
      <td>${stamp(r.me)}</td><td>${stamp(r.ref)}</td><td><meter min="0" max="${top}" value="${r.speed}" aria-label="此段速度"></meter>${r.speed.toFixed(2)}</td></tr>`).join('')}</tbody>
    </table></details>`;
}
function citations(race) {
  const references = [race.ref, race.extra].filter(Boolean);
  return `<details class="ar-detail"><summary>参照档案与模拟方法 <span>${total} 场</span></summary>
    <p>${archive}。距离为模拟估计。反应时与冲线时间采用官方成绩，途中按研究分段做单调三次 Hermite 插值。跨赛场条件不同，结果仅供体验。</p>
    ${references.map(p => `<h3>${p.name} · ${p.meeting}</h3>
      <p>反应 ${p.reaction.toFixed(3)} 秒 · 完赛 ${format(p.finish)} 秒 · 研究分段每 ${p.anchors[1].distance} 米。
      ${p.source === 'berlin' ? '60 米采用报告第 5 页的 6.31 秒。' : p.source === 'tokyo' ? '60 米采用论文拟合值 6.279 秒。' : '分段来自报告表 2.2，含起跑反应。'}</p>
      ${[p.source, p.source + 'Study'].map(k => `<a href="${esc(sources[k][1])}" target="_blank" rel="noopener noreferrer">${sources[k][0]} ↗</a>`).join('')}`).join('')}
    <p>未填写分段时，从起跑反应结束到冲线，按主参照的节奏等比缩放。填写分段后按实际输入插值。差距以第五道和主对手中更快一方冲线时计算。第二参照仅供观察。</p>
  </details>`;
}

function chainList(chain) {
  return `<section class="ar-legs"><h2>接力记录 · 共 ${ordinal(chain)} 棒</h2>
    ${chain.c ? `<p dir="auto">${esc(chain.c)}</p>` : ''}
    <p>${getProfile(chain.r).name}节奏 · ${chain.o ? '另有 ' + chain.o + ' 棒已折叠。' : ''} 每条链接保留最近 8 棒，旧链接可独立接棒。</p>
    <ol>${chain.e.map(([nick, cs, rt], i) => `<li><span>第 ${chain.o + i + 1} 棒</span><bdi>${esc(nick || '匿名跑者')}</bdi><span>${rt ? (rt / 1000).toFixed(3) + ' s' : '假设 0.150 s'}</span><strong>${format(cs / 100)} s</strong></li>`).reverse().join('')}</ol>
    <p>链上昵称与成绩均为接力者自行填写，非官方认证。校验码仅用于识别复制错误。</p>
  </section>`;
}
function results(race, chain, sample) {
  const url = chain ? batonPath + encodeBaton(chain) : race.link;
  return `<div class="ar-finish" tabindex="-1">
    <div><small>${sample ? '示例 · ' : ''}模拟结果</small><h2>${esc(race.caption)}</h2><strong>${esc(race.value)}</strong></div>
    <div><p>${esc(race.summary)}</p><p>${esc(race.note)}</p>
    ${race.extra ? '<p>保存到 MY 时仅保留主参照，分享链接可恢复全部参照。</p>' : ''}
    <div class="ar-actions">
      <button class="ar-copy">${chain ? '复制接力链接' : '复制对决链接'}</button>
      ${typeof navigator.share === 'function' ? '<button class="ar-share">分享</button>' : ''}
      <button class="ar-save">保存到 MY</button>
      <a href="${esc(studioLink(race, !!chain))}">制作海报 ↗</a>
      ${chain ? '<button class="ar-compat" hidden>复制兼容链接</button>' : ''}
    </div>
    <label class="ar-manual" hidden>长按或全选复制<input readonly type="text" value="${esc(publicLink(url))}"></label></div>
  </div>
  ${chain ? chainList(chain) : ''}
  ${splits(race)}${citations(race)}`;
}
const demo = () => simulate(parseRace(new URLSearchParams({ time: '12.00' })));
const shortcuts = [
  ['#/arena/race', '第五道', '模拟百米对决'],
  ['#/arena/track-mode', '跑道模式', '训练、赛历与赛果'],
  ['#/arena/training', '训练日', '记录每次训练'],
  ['#/arena/pb', '个人成绩', '查看我的最佳成绩'],
  ['#/lab/chrono', '计时实验', '把成绩带回第五道'],
  ['#/track', '田径频道', '赛历与深度报道']
];
function hub(hash) {
  return `<nav class="ar-hub" aria-label="场内导航">
    ${shortcuts.filter(([path]) => path !== hash).map(([path, title, desc]) =>
      `<a href="${path}" title="${desc}">${title}<span aria-hidden="true">↗</span></a>`).join('')}
    </nav>
    <details class="ar-detail"><summary>经典工具</summary>
      <a href="#/race-lab">经典第九道 ↗</a><a href="#/track-lab">百米实验室 ↗</a>
    </details>`;
}
function header(hash, chain) {
  const baton = hash === '#/arena/baton', home = hash === '#/arena';
  return `<header class="ar-header">
    ${home ? '' : '<a href="#/arena" data-return-list>← 竞技场</a>'}
    <h1>${baton ? 'BATON' : home ? 'ARENA' : 'THE FIFTH LANE'} <span>${baton ? '传下一棒' : home ? '数字田径场' : '第五道'}</span></h1>
    <p>${chain ? `第 ${ordinal(chain)} 棒 · <bdi>${esc(chain.e.at(-1)[0] || '匿名跑者')}</bdi> · ${format(chain.e.at(-1)[1] / 100)} 秒${chain.c ? `<br><bdi>${esc(chain.c)}</bdi>` : ''}` : baton ? '每人跑一次百米。接住朋友的成绩，再把你的传下去。' : '百米模拟 · 并肩起跑，冲线时相差几米？'}</p>
  </header>`;
}
function renderError(form, error, focus = true) {
  const node = form.querySelector('#ar-error');
  node.hidden = false;
  node.textContent = error instanceof RangeError ? error.message : '请检查成绩，再试一次。';
  const target = form.elements.namedItem(error.field) || form.elements.namedItem('time');
  target.setAttribute('aria-invalid', 'true');
  const details = target.closest('details');
  if (details) details.open = true;
  if (focus) target.focus();
}
function clearError(form) {
  form.querySelector('#ar-error').hidden = true;
  form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
}

async function localTimes(form, signal, baton) {
  const area = form.querySelector('.ar-history');
  form.querySelector('.ar-local').setAttribute('aria-expanded', String(area.hidden));
  if (!area.hidden) { area.hidden = true; return; }
  area.hidden = false;
  area.textContent = '正在读取本机成绩…';
  try {
    const [{ getTraining }, { validatePB }] = await Promise.all([import('../training-log.js'), import('./pb.js')]);
    if (signal.aborted) return;
    const pb = JSON.parse(storageGet('hlgdw25:pb', '[]'));
    if (!validatePB(pb)) throw new RangeError();
    const rows = [...getTraining().map(r => ({ ...r, source: '训练日' })), ...pb.map(r => ({ ...r, source: '个人成绩' }))]
      .filter(r => r.distance === 100 && r.cs >= 500 && r.cs <= 6000)
      .sort((a, b) => b.date.localeCompare(a.date));
    if (!rows.length) {
      area.innerHTML = '<p>还没有可用的百米记录。<a href="#/arena/pb">去记录成绩 ↗</a></p>';
      return;
    }
    area.innerHTML = `<label>本机百米成绩<select>${rows.map(r => `<option value="${format(r.cs / 100)}">${esc(r.date)} · ${r.source} · ${format(r.cs / 100)} s</option>`).join('')}</select></label>
      <button type="button" data-fill="time">作为我的成绩</button>${baton ? '' : '<button type="button" data-fill="ghost">作为过去的我</button>'}`;
  } catch { area.textContent = '暂时无法读取成绩，请检查本机数据或手动输入。'; }
}
async function copyLink(path, manual, signal) {
  const url = publicLink(path);
  try {
    if (url.length > 2000) throw new RangeError();
    await navigator.clipboard.writeText(url);
    if (!signal.aborted) toast('已复制链接');
  } catch {
    if (signal.aborted) return;
    manual.hidden = false;
    const input = manual.querySelector('input');
    input.value = url;
    input.focus();
    input.select();
  }
}

export default async function render(page, { hash = '#/arena', params = new URLSearchParams(), signal }) {
  const baton = hash === '#/arena/baton';
  let chain = null;
  if (baton && params.has('r')) {
    try {
      if (Array.from(params).length !== 1 || location.href.length > 2000) throw new RangeError('接力参数有误，请重新打开完整链接。');
      chain = await decodeBaton(params.get('r'));
    } catch (error) {
      if (!signal.aborted) page.innerHTML = `<article class="ar">${header(hash)}<div class="ar-invalid">
        <p role="alert">${esc(error.message)}</p><a href="#/arena/baton">发起新的接力 ↗</a></div>${hub(hash)}</article>`;
      return;
    }
  }
  if (signal.aborted) return;
  const visual = '<div class="ar-visual"></div>', inputs = entry(baton, chain);
  page.innerHTML = `<article class="ar">${header(hash, chain)}
    <div class="ar-board">${baton ? inputs + visual : visual + inputs}</div>
    <div class="ar-status" role="status"></div>
    <nav class="ar-related" aria-label="更多挑战">
      ${baton ? '' : '<a class="ar-pass" href="#/arena/baton">和朋友跑接力 ↗</a>'}
      <a href="#/reaction">练起跑反应 ↗</a>
    </nav>
    <div class="ar-results"></div>${hub(hash)}</article>`;
  const $ = selector => page.querySelector(selector);
  const form = $('.ar-form'), field = k => form.elements.namedItem(k), status = $('.ar-status');
  let active = null, track, current, compatible, preferred;
  signal.addEventListener('abort', () => active?.abort(), { once: true });

  function show(race, sample) {
    active?.abort();
    active = new AbortController();
    current = race;
    if (!baton && !sample) $('.ar-pass').href = '#/arena/baton?time=' + format(race.you.finish) + '&perf=' + race.ref.id;
    $('.ar-visual').innerHTML = stage(race);
    if (sample) $('.ar-hud').classList.add('is-demo');
    track = mountTrack($('.ar-stage'), race, active.signal);
    if (baton && !chain) {
      $('.ar-results').innerHTML = `<p class="ar-example">示例回放 · 12.00 秒对比博尔特。填写你的成绩后，即可把第一棒交给朋友。</p>${citations(race)}`;
      return;
    }
    $('.ar-results').innerHTML = results(race, chain, sample);
    compatible = preferred = chain ? batonPath + encodeBaton(chain) : race.link;
    if (chain) {
      compactBaton(chain).then(token => {
        if (signal.aborted || !token.startsWith('b2.')) return;
        preferred = batonPath + token;
        $('.ar-compat').hidden = false;
      });
    }
  }

  if (chain) {
    show(relayRace(chain), false);
    status.textContent = '第 ' + ordinal(chain) + ' 棒已完成，可继续接棒或复制链接分享。';
  } else {
    const ids = (params.get('perf') ?? defaultProfile).split(',');
    field('perf').value = ids[0];
    if (!baton && !params.has('time')) field('time').value = '12.00';
    for (const key of ['time', 'reaction', 'ghost', 's30', 's60', 's80']) {
      if (field(key) && params.has(key)) field(key).value = params.get(key).slice(0, 32);
    }
    if (!baton && ids[1]) field('extra').value = ids[1];
    if (ids[1] || ['reaction', 'ghost', 's30', 's60', 's80'].some(k => params.has(k))) $('.ar-options').open = true;
    if (!baton && Array.from(params).length) {
      try {
        const input = new URLSearchParams(params);
        if (!input.has('time')) input.set('time', '12.00');
        const parsed = parseRace(input);
        show(simulate(parsed), !params.has('time'));
        if (parsed.row.from === 'chrono') $('#ar-hint span').hidden = false;
      } catch (error) {
        show(demo(), true);
        renderError(form, error, false);
        status.textContent = '链接参数无效，当前显示 12.00 秒示例。';
      }
    } else show(demo(), true);
  }

  field('time').addEventListener('focus', event => event.target.select(), { signal });
  form.addEventListener('input', event => {
    clearError(form);
    if (event.target === field('time')) $('#ar-hint span').hidden = true;
  }, { signal });
  form.addEventListener('submit', event => {
    event.preventDefault();
    clearError(form);
    const fields = new FormData(form);
    const query = new URLSearchParams(fields);
    query.set('perf', chain ? chain.r : fields.get('perf') + (fields.get('extra') ? ',' + fields.get('extra') : ''));
    if (params.get('from') === 'chrono' && fields.get('time') === params.get('time')) query.set('from', 'chrono');
    try {
      const input = parseRace(query);
      if (baton) {
        const next = appendLeg(chain, { ...input.row, nick: fields.get('nick'), challenge: fields.get('challenge') });
        location.hash = batonPath + encodeBaton(next);
        return;
      }
      show(simulate(input), false);
      history.replaceState(history.state, '', input.link);
      status.textContent = current.caption + ' ' + current.value + '。' + current.summary;
      $('#ar-hint span').hidden = current.row.from !== 'chrono';
      if (matchMedia('(max-width: 850px)').matches) $('.ar-finish').focus();
    } catch (error) { renderError(form, error); }
  }, { signal });

  page.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.matches('.ar-local')) localTimes(form, signal, baton);
    if (button.dataset.fill) {
      const input = field(button.dataset.fill);
      input.value = $('.ar-history select').value;
      if (button.dataset.fill === 'time') $('#ar-hint span').hidden = true;
      if (button.dataset.fill === 'ghost') { $('.ar-options').open = true; field('extra').value = ''; }
      $('.ar-history').hidden = true;
      $('.ar-local').setAttribute('aria-expanded', 'false');
      clearError(form);
      input.focus();
    }
    if (button.dataset.when) {
      track.seek(+button.dataset.when);
      $('.ar-scrub').focus();
    }
    if (button.matches('.ar-save')) {
      const ok = chain ? saveBaton(compatible) : saveRace(current.row);
      status.textContent = ok ? '已保存到本机 MY。' : '保存失败，请检查本机存储或在 MY 中备份数据。';
      toast(status.textContent);
    }
    if (button.matches('.ar-share')) {
      const url = publicLink(preferred);
      navigator.share({ title: chain ? 'HLGDW · 百米接力' : 'HLGDW · 第五道', url })
        .catch(error => { if (!signal.aborted && error.name !== 'AbortError') copyLink(preferred, $('.ar-manual'), signal); });
    }
    if (button.matches('.ar-copy, .ar-compat')) {
      copyLink(button.matches('.ar-compat') ? compatible : preferred, $('.ar-manual'), signal);
    }
  }, { signal });
}
