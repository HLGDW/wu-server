import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stories, stamp, normalize, distinct, pulse, canLead, filterRows, external } from '../../../js/v2/signal/desk.js';
import { evidencePanel, row, refURL } from '../../../js/v2/signal/ui.js';

const sample = (id, mods = {}) => ({
  id, desk: 'ai', title: 'Example', title_zh: '测试标题', status:'published', kind:'release',
  url:'https://example.org/' + id, source: {name:'发布方',type:'official'},
  confidence:'official', published_at:'2026-12-31T16:10:00Z', tags:['测试'], ...mods
});
test('CST dates cross year boundaries, never invent time for a day-only archive', () => {
  assert.equal(stamp('2026-12-31T16:10:00Z'),'2027-01-01 00:10');
  assert.equal(stamp('2026-12-31T19:10:00+03:00'),'2027-01-01 00:10');
  assert.equal(stamp('2026-12-31'),'2026-12-31');
  for (const bad of ['', '2026-02-29','2026-01-01T15:00','2027-02-29T12:00:00Z']) assert.equal(stamp(bad),'');
});
test('only published, dated AI messages with a usable source are accepted', () => {
  for (const changes of [{url:'javascript:alert(0)'}, {id:'bad/id'}, {status:'review'},
    {status:'suppressed'}, {desk:'other'}, {published_at:'not-a-date'}]) {
    assert.equal(normalize(sample('invalid',changes)),null);
  }
  for (const bad of ['http://example.org/','//example.org/','https://user@example.org/','file:///local']) {
    assert.equal(external(bad),'');
  }
  const journal = normalize(sample('article',{desk:'journal',published_at:''}));
  assert.equal(journal.clock,'');
  assert.match(row(journal),/日期待核/);
});
test('deduplication uses the stable ID, then cluster and primary source', () => {
  const rows = stories([sample('a'),sample('a'),sample('b',{url:'https://example.org/a'}),
    sample('c',{cluster_id:'a'}),sample('d')]);
  assert.equal(rows.length,4);
  assert.deepEqual(distinct(rows).map(r=>r.id),['a','d']);
});
test('community discussion and unverified statements never become headline material', () => {
  for (const attrs of [{confidence:'community'},{source:{name:'HN',type:'community'}},
    {kind:'discussion'},{confidence:'unconfirmed'},{confidence:'confirmed'},
    {status:'link_dead'},{id:'ai-legacy-test'},{source:{name:'arXiv'}}]) {
    assert.equal(canLead(normalize(sample('a',attrs))),false);
  }
  assert.equal(canLead(normalize(sample('a'))),true);
});
test('pulse uses observed comments only and discloses zero instead of making up engagement', () => {
  const discussion = {kind:'discussion',snapshot_at:'2027-01-01T05:10:00Z',source:{name:'Hacker News'}};
  const rows = stories([sample('a',{...discussion,comments:0}),sample('b',{...discussion,comments:20}),
    sample('c',{...discussion,comments:500,snapshot_at:''}),sample('d',{...discussion,comments:-1}),sample('e')]);
  const result = pulse(rows);
  assert.equal(result.ranked,2);
  assert.deepEqual(result.rows.map(r=>r.id),['b','a','c','d']);
  assert.match(row(result.rows[1]),/0 条评论/);
  assert.doesNotMatch(row(result.rows[2]),/500 条评论/);
});
test('filtering matches source names, original titles, tags, dates and corrections', () => {
  const rows = stories([sample('a',{history:[{action:'correction',note:'更新'}]}),sample('b')]);
  assert.equal(filterRows(rows,{q:'EXAMple 发布方 测试',status:'corrected',when:'2027-01'})[0].id,'a');
  assert.equal(filterRows(rows,{when:'2026-12'}).length,0);
  assert.equal(filterRows(rows,{source:'发布方'}).length,2);
  assert.equal(filterRows(rows,{desk:'journal'}).length,0);
});
test('links retain an edition for old items, while archive-only records remain reachable', () => {
  const entry = normalize(sample('a',{edition:'2027-01-01'}));
  assert.equal(refURL(entry),'#/ai/item/a?date=2027-01-01');
  assert.equal(refURL(entry,true),'#/ledger/a?date=2027-01-01');
  assert.equal(refURL({...entry,kind:'archive'}),'#/ai/item/a');
});
test('source and correction records render as text with deduplicated HTTPS links', () => {
  const entry=normalize(sample('a',{title_zh:'<em>标题</em>',
    sources:[{name:'同源',url:'https://example.org/a'},{name:'<b>补充</b>',url:'https://example.org/extra'}],
    history:[{action:'correction',at:'2027-01-01T11:23:00Z',note:'<i>改正</i>',source_url:'javascript:bad()'}]}));
  const html = row(entry)+evidencePanel(entry);
  assert.equal(entry.refs.length,2);
  assert.match(html,/已更正/);
  assert.match(html,/&lt;i&gt;改正&lt;\/i&gt;/);
  assert.match(html,/&lt;em&gt;标题&lt;\/em&gt;/);
  assert.doesNotMatch(html,/<em>|<i>|javascript:|<b>补充/);
});
