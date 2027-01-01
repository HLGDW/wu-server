import { esc } from '../../utils.js';
import { controls, source } from './format.js';
import { scopes, marks, resultArchive, filterMarks } from './marks.js';

function line(row) {
  const wind = row.wind == null ? '风速未收录' : `风速 ${row.wind > 0 ? '+' : ''}${row.wind.toFixed(1)} m/s`;
  const athlete = row.slug ? `<a href="#/athletes/${row.slug}">${esc(row.name)} ↗</a>` : esc(row.name);
  return `<li class="mt-result" tabindex="-1" data-mt-item>
    <div><b>${esc(row.event)}</b><small>${esc(row.scope ? scopes[row.scope] + '纪录' : row.note)}</small></div>
    <strong>${esc(row.mark)} <small>${row.unit}</small></strong>
    <div>${athlete}<small>${row.unit === '秒' ? wind : '投掷项目'}</small></div>
    <div>${esc(row.city)}<small>${row.date}</small></div>
    <div>${source(row.source.url,row.source.label)}<small>${row.verify} · ${row.verifiedAt} 核对</small></div>
  </li>`;
}

export function archive(root, route, people) {
  const records = route.key === 'track/records';
  const rows = records ? marks : resultArchive(people);
  const unique = fn => [...new Set(rows.map(fn))].map(option=>[option, option]);
  root.insertAdjacentHTML('beforeend',`<div class="mt-row"><p class="mt-mute">${records ?
    '按创造日期回看纪录。各来源的统计截止日不同，仅展示当时的历史节点。' :
    '收录选手的代表场次，保留轮次及原始出处。未记载的风速留空。'}</p>
    <a href="${records ? '#/track/results' : '#/track/records'}">${records ? '赛果回顾' : '纪录档案'} →</a></div>`);
  const fields = [['sex','全部性别',[['男子','男子'],['女子','女子']]],
    ['event','全部项目',unique(r=>r.event.slice(2).trim())],['year','全部年份',unique(r=>r.date.slice(0,4))]];
  if (records) fields.unshift(['scope','全部范围',Object.entries(scopes)]);
  controls(root,route,fields,'搜姓名、成绩或城市',v=>filterMarks(rows,v),
    (current,_,count)=>`<p class="mt-mute" role="status">共 ${count} 项 · 按比赛日期倒序</p>
      <ul class="mt-list" role="list">${current.map(line).join('')}</ul>`);
}
