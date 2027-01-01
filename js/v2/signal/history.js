import { esc } from '../../utils.js';
import { pageTitle, linkOut } from './ui.js';

const labels = new Map([['aa-v5.1.1','AA · 综合能力'],['arena-overall','Arena · 总榜'],
  ['arena-style-controlled','Arena · 风格控制']]);

// Treat a missing week as a gap. Never join different ranking methods or infer prior ranks.
export function series(snapshots,selected,id) {
  return snapshots.filter(s => s.board === selected.board && s.method === selected.method)
    .sort((a,b) => a.date.localeCompare(b.date)).map(s => ({
      date:s.date,rank:s.models.find(m => m.id === id)?.rank ?? null
    }));
}

function chart(snapshots,selected,model) {
  const points = series(snapshots,selected,model.id);
  const start = Date.parse(points[0].date);
  const span = Date.parse(points.at(-1).date) - start;
  const pos = point => [span ? 8 + 84 * (Date.parse(point.date) - start) / span : 50, (point.rank-1) * 4 + 12];
  const marks = points.map((p,i) => {
    if (!p.rank) return '';
    const [x,y] = pos(p);
    const prev = points[i-1];
    const connect = prev?.rank && Date.parse(p.date)-Date.parse(prev.date) <= 7*86400000;
    const [lastX,lastY] = connect ? pos(prev) : [];
    return (connect ? `<line x1="${lastX}" y1="${lastY}" x2="${x}" y2="${y}" vector-effect="non-scaling-stroke"/>` : '') +
      `<ellipse cx="${x}" cy="${y}" rx="1.1" ry="2.7"><title>${p.date}　第 ${p.rank} 名</title></ellipse>`;
  }).join('');
  return `<div class="sx-chart"><div class="sx-eyebrow">${esc(labels.get(selected.method) || selected.method)}　/　${selected.date}</div>
    <h2>${esc(model.name)}</h2><p><b>${String(model.rank).padStart(2,'0')}</b> / 20</p>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${marks}</svg>
    <ul>${points.map(p => `<li><time>${p.date}</time>　${p.rank ? '第 ' + p.rank + ' 名' : '未入榜'}</li>`).join('')}</ul>
    <p class="sig-disclaimer">${points.length < 2 ? '仅有一期同口径记录，暂不计算升降。' : '排名越高，点位越靠上。缺少记录的周留空。'}</p>
    <div class="sig-actions">${linkOut(selected.sourceUrl,'查看原榜')}
      ${linkOut('https://github.com/HLGDW/wu-server/blob/' + selected.sourceCommit + '/data/llm-top20.json',
        '快照 ' + selected.sourceCommit.slice(0,7))}</div></div>`;
}

export function historyPage(data,params) {
  const snapshots = data.history;
  const title = pageTitle('模型竞争史','每份快照保留当时的榜单口径。Arena 总榜与风格控制榜分开阅读，跨榜不计算涨跌。');
  if (!snapshots.length) return title + '<p class="sig-empty">没有可核实的快照。</p>';
  const options = [...snapshots].sort((a,b) => b.date.localeCompare(a.date));
  const selected = options.find(s => s.method === params.get('method') && s.date === params.get('date')) || options[0];
  const active = selected.models.find(m => m.id === params.get('id')) || selected.models[0];
  return title +
    `<nav class="sx-pills" aria-label="切换榜单快照">${options.map(s => `<a
      href="#/ai/history?method=${encodeURIComponent(s.method)}&amp;date=${s.date}"${s === selected ? ' aria-current="page"' : ''}>
      ${s.date}　${esc(labels.get(s.method) || s.method)}</a>`).join('')}</nav>
      <p class="sig-disclaimer">${esc(selected.sourceName)}　·　选一个模型查看名次。</p>
      <div class="sx-history">
        <div><label class="sx-select">模型<select name="sx-model">${selected.models.map(m => `<option value="${esc(m.id)}"${active === m ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
        <div role="status" data-sx-chart>${chart(snapshots,selected,active)}</div></div>
        <ol>${selected.models.map(m => `<li><button type="button" data-sx-rank="${esc(m.id)}" aria-pressed="${m === active}">
          <span>${String(m.rank).padStart(2,'0')}</span>${esc(m.name)}</button></li>`).join('')}</ol>
      </div>`;
}

export function bindChart(view,data,route) {
  const field = view.querySelector('[name=sx-model]');
  if (!field) return;
  const selected = data.history.find(s => s.method === route.params.get('method') && s.date === route.params.get('date')) ||
    [...data.history].sort((a,b) => b.date.localeCompare(a.date))[0];
  function update(id) {
    const model = selected.models.find(m => m.id === id);
    if (!model) return;
    field.value = model.id;
    view.querySelector('[data-sx-chart]').innerHTML = chart(data.history,selected,model);
    for (const button of view.querySelectorAll('[data-sx-rank]'))
      button.setAttribute('aria-pressed',String(button.dataset.sxRank === id));
  }
  field.addEventListener('change',() => update(field.value),{signal:route.signal});
  view.addEventListener('click',event => {
    const button = event.target.closest('[data-sx-rank]');
    if (!button) return;
    update(button.dataset.sxRank);
    if (matchMedia('(max-width:767px)').matches) {
      field.focus({preventScroll:true});
      field.scrollIntoView({block:'start',behavior:'instant'});
    }
  },{signal:route.signal});
}
