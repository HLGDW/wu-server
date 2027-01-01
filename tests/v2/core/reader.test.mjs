import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanItems, cstDay, getFeed } from '../../../js/v2/feed.js';
import { selectFront } from '../../../js/v2/front.js';
import { mergeReading } from '../../../js/v2/personal.js';

const row = (id, props={}) => ({ id, title:'Title '+id, tags:['模型'], source:{name:'Official'},
  url:'https://example.org/'+id, desk:'ai', confidence:'official', kind:'news',
  published_at:'2026-12-31T16:08:00Z', ...props });

test('只收录有编号、来源、站内路径和可信网址的已发布项目', () => {
  const bad = [{id:undefined},{href:'javascript:x'},{source:{}},{status:'draft'},
    {url:'http://example.org/test'},{url:'https://name@example.org/'},{url:'https://example.org/a/'}];
  assert.deepEqual(cleanItems([row('a'),row('a'),...bad.map((x,i)=>row(String(i),x))]),[row('a')]);
});
test('非法日期在联网前被拒绝，北京时间跨年落入正确版次', async () => {
  assert.equal(cstDay(Date.parse('2026-12-31T16:08:00Z')),'2027-01-01');
  await assert.rejects(getFeed(undefined,'2027-02-29'),/没有收录/);
});
test('头版去重且拒绝未证实、过期发布置顶和未来消息', () => {
  const values=[row('old',{kind:'release',published_at:'2026-12-23T10:30:00Z'}),
    row('actual',{cluster_id:'same'}),row('twin',{cluster_id:'same'}),
    row('future',{published_at:'2027-01-02T12:00:00Z'}),row('rumor',{confidence:'unconfirmed'})];
  const result=selectFront(values,'2027-01-01');
  assert.equal(result.lead.id,'actual');
  assert.deepEqual(result.brief.map(r=>r.id),['old']);
  assert.equal(selectFront([...values,row('new',{kind:'release',published_at:'2026-12-31T10:00:00Z'})],'2027-01-01').lead.id,'new');
});
test('讨论按同源评论采样排序，不可成为头条', () => {
  const threads=[3,25,8,0].map(i=>row('hn'+i,{comments:i,source:{name:'Hacker News'},
    confidence:'community',snapshot_at:'2027-01-01T03:00:00Z'}));
  const front=selectFront(threads,'2027-01-01');
  assert.equal(front.lead,undefined);
  assert.deepEqual(front.pulse.map(r=>r.comments),[25,8,3]);
});
test('合并阅读记录保持原始数据，格式错误、超限均拒绝', () => {
  const prev={topics:['A'],read:['news-a']};
  const data={format:'hlgdw-current-1',topics:['B','A'],read:['news-b']};
  assert.deepEqual(mergeReading(data,prev),{topics:['A','B'],read:['news-a','news-b']});
  assert.throws(()=>mergeReading({...data,read:['<img>']},prev));
  assert.throws(()=>mergeReading({...data,topics:Array.from({length:100},(_,i)=>String(i))},prev));
  assert.deepEqual(prev,{topics:['A'],read:['news-a']});
});
