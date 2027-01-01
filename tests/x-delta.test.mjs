import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareDelta, backupX, importX, framePath, hasFrame, toggleFrame, frames, radar, markSeen } from '../js/x/delta.js';
import { season } from '../js/v2/motion/season.js';
import { displayRecord, liveRecord } from '../js/x/visibility.js';
import { radarPanel } from '../js/my/panels.js';
import { essentials, isGood } from '../js/x/catalog.js';

const files = {
  daily:'v2/daily/latest', links:'x/signal/links', companies:'x/signal/companies',
  models:'x/signal/models', people:'x/signal/people', ranks:'llm-top20',
  track:'x/track/discussions', trace:'x/traces/index'
};
function fixture() {
  const data = Object.fromEntries(Object.entries(files).map(([k,p])=>[k,JSON.parse(readFileSync(new URL('../data/'+p+'.json',import.meta.url)))]));
  data.calendar = structuredClone(season);
  return data;
}
const empty = {checked:0, pending:[], sources:{}};
const subscriptions = new Set(['company:deepseek','topic:v2-sample']);
const db = new Map();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>db.get(k)??null, setItem:(k,v)=>db.set(k,v)}});

test('Delta 首访无假更新，四组差异按稳定 ID 捕获且刷新不丢未读', () => {
  const input = fixture();
  const start = compareDelta(empty,input,subscriptions,1);
  assert.deepEqual(start.failed,[]);
  assert.deepEqual(start.pending,[]);
  const models = input.ranks.boards.aa.models;
  [models[0],models[1]] = [{...models[1],rank:1},{...models[0],rank:2}];
  models[19] = {rank:20,name:'Test model',model_id:'sample-new-model'};
  input.daily.items.push({desk:'ai',title:'DeepSeek sample',id:'sample-news'},{desk:'ai',title:'Other',id:'sample-other'},
    {desk:'ai',title:'Legacy topic',topic:'v2-sample',id:'sample-topic'});
  input.people.push({id:'sample-person',name:'X',company:'deepseek',statements:[{id:'statement',title:'sample',date:'2026-12-12'}]});
  input.calendar[0].startDate = '2027-01-12';
  input.track.items.push({id:'sample-track',title:'sample discussion',date:'2027-01-01'});
  input.trace[0].revision++;
  const next = compareDelta(start,input,subscriptions,2);
  assert.deepEqual(next.failed,[]);
  assert.equal(next.checked,2);
  assert.deepEqual(['ranks','track','trace','ai'].map(k=>next.pending.filter(r=>r.desk===k).length),[4,2,1,3]);
  assert.ok(!next.pending.some(r=>r.key==='daily:sample-other'));
  assert.deepEqual(compareDelta(next,input,subscriptions,3).pending,next.pending);
  const without = compareDelta(next,input,new Set());
  assert.ok(!without.pending.some(r=>r.desk==='ai'));
  const selected = compareDelta(start,input,new Set(['trace:'+input.trace[1].id]));
  assert.ok(!selected.pending.some(r=>r.desk==='trace'));
});

test('Delta 失效或过期单源保持上次可用版本，恢复后只补实际差异', () => {
  const input = fixture();
  const start = compareDelta(empty,input,subscriptions,1);
  input.ranks.boards.arena.models.length = 2;
  input.daily.date = '2001-01-01';
  input.trace[0].revision++;
  const failed = compareDelta(start,{...input, people:null, track:null},subscriptions,2);
  assert.equal(failed.checked,1);
  assert.equal(failed.failed.length,4);
  assert.equal(failed.pending.length,1);
  for (const key of ['daily','people','track','ranks']) assert.deepEqual(failed.sources[key],start.sources[key]);
  const restored = fixture();
  restored.trace = input.trace;
  const retry = compareDelta(failed,restored,subscriptions,3);
  assert.deepEqual(retry.failed,[]);
  assert.deepEqual(retry.pending,failed.pending);
});

test('X 钉帧复用公开参数白名单，导入合并且不改动 V2 本机数据', () => {
  db.clear();
  db.set('hlgdw25:current:topics','["legacy"]');
  const url = '#/trace/paris?at=89.8m&compare=lyles,thompson';
  assert.equal(framePath(url+',unknown&view=share&pb=private'),url);
  assert.equal(toggleFrame(url,'Paris'),'saved');
  assert.equal(hasFrame(url+'&view=share'),true);
  const source = backupX();
  assert.equal(toggleFrame(url),'removed');
  assert.equal(toggleFrame('#/trace/deepseek?at=paper','Paper'),'saved');
  importX({...source,follows:['company:deepseek']});
  importX(source);
  assert.equal(frames().length,2);
  assert.deepEqual(backupX().follows,['company:deepseek']);
  assert.equal(db.get('hlgdw25:current:topics'),'["legacy"]');
  assert.throws(()=>importX({...source,frames:[{title:'X',url:'javascript:sample'}]}));
  assert.equal(frames().length,2);
});

test('雷达剔除异常外链、转义标题，逐条和批量已读互不混淆', () => {
  const row = {desk:'track',title:'<b>示例</b>',url:'#/track/calendar'};
  db.set('hlgdw_x_delta',JSON.stringify({checked:1,pending:[{...row,key:'a'},{...row,key:'b'},{...row,key:'c',url:'javascript:sample'}]}));
  assert.equal(radar().pending.length,2);
  assert.match(radarPanel(),/&lt;b&gt;示例&lt;\/b&gt;/);
  assert.ok(markSeen('a'));
  assert.deepEqual(radar().pending.map(r=>r.key),['b']);
  assert.ok(markSeen());
  assert.deepEqual(radar().pending,[]);
});

test('旧版离场条目只在前台过滤，城市、海报、AI 榜单与田径互动可用', () => {
  for (const href of ['#/lab/chrono','#/lab/logic','#/lab/scope','#/studio/templates/a','#/studio/annual','#/ai/real-test','#/lab/intelligence/benchmark']) {
    assert.equal(liveRecord({href}),false,href);
  }
  for (const href of ['#/world/cities/hefei','#/studio/posters?p=001','#/studio/collection','#/lab/intelligence/models','#/arena/race','#/track']) {
    assert.equal(liveRecord({href}),true,href);
  }
  const item = {href:'#/track-lab',title:'百米实验室',kind:'工具'};
  assert.ok(liveRecord(item));
  assert.equal(displayRecord(item).title,'百米模拟');
  assert.equal(item.title,'百米实验室');
  assert.ok(!liveRecord({kind:'工具',href:'#/lab/tools/adc'}));
});

test('精选好物可用白名单与 JSON 同步，城市周边仍能打开', () => {
  const data = JSON.parse(readFileSync(new URL('../data/x/goods/catalogue.json',import.meta.url)));
  assert.deepEqual(data.items.map(r=>r.id),essentials);
  for (const id of [...essentials,'city-hefei']) assert.ok(isGood(id));
  for (const id of ['pcb-ruler','posters','slides','lab-notes']) {
    assert.equal(isGood(id),false);
    assert.equal(liveRecord({href:'#/store/'+id}),false);
    assert.equal(liveRecord({href:'#/studio/collection/'+id}),false);
  }
});
