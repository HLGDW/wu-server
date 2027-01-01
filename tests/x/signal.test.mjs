import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AI_NEWS } from '../../js/ai-desk.js';
import { modelId } from '../../js/ranks.js';
import { annotate, hrefFor } from '../../js/v2/signal/context.js';
import { day, external, isID } from '../../js/v2/signal/desk.js';
import { series } from '../../js/v2/signal/history.js';
import { associations, intersects, statements, readArchive } from '../../js/x/signal-data.js';

const root = new URL('../../',import.meta.url);
const read = path => readFileSync(new URL(path,root),'utf8');
const json = path => JSON.parse(read(path));
const files = ['companies','models','people','links','concepts','calendar'];
const data = Object.fromEntries(files.map(k => [k,json('data/x/signal/' + k + '.json')]));
const { snapshots } = json('data/x/rankings/history.json');
const items = new Map(AI_NEWS.map(r => ['ai-legacy-'+r.id,r]));
for (const file of readdirSync(new URL('data/v2/daily/',root)).filter(s => /^\d{4}-\d{2}-\d{2}\.json$/.test(s))) {
  for (const item of json('data/v2/daily/'+file).items.filter(i=>i.desk==='ai')) items.set(item.id,item);
}
const has = (field,id) => data[field].some(v=>v.id===id);
const unique = (list,fn) => assert.equal(new Set(list.map(fn)).size,list.length);
const words = (...values) => values.forEach(value => assert.ok(typeof value === 'string' && value.trim()));
const official = new Set(['deepmind.google','blog.google','openai.com','www.anthropic.com','about.fb.com',
  'api-docs.deepseek.com','www.alibabacloud.com','qwen.ai','qwenlm.github.io','x.ai','www.microsoft.com',
  'aws.amazon.com','huggingface.co','abc.xyz','arxiv.org','www.nvidia.com','aaai.org','icml.cc','iclr.cc']);
function source(url) {
  assert.ok(external(url),url);
  assert.ok(official.has(new URL(url).hostname),url);
}

test('SIGNAL reference files have unique stable identifiers and resolvable sources',()=>{
  for (const field of files) {
    assert.ok(data[field].length);
    unique(data[field],v=>v.id);
    for (const row of data[field]) assert.ok(isID(row.id));
  }
  for (const co of data.companies) {
    words(co.name,co.summary,...co.aliases);
    source(co.url);
  }
  for (const m of data.models) {
    assert.ok(has('companies',m.company) && day(m.date),m.id);
    words(m.name,m.summary);
    source(m.url);
    if (m.itemId) assert.equal(items.get(m.itemId)?.url,m.url);
    if (m.traceId) assert.equal(m.traceId,'deepseek');
  }
  const voices = statements(data.people);
  unique(voices,s=>s.id);
  for (const p of data.people) {
    assert.ok(has('companies',p.company) && p.statements.length);
    words(p.name,p.role,...p.focus);
  }
  for (const s of voices) {
    assert.ok(day(s.date) && isID(s.id));
    words(s.title,s.type,s.summary);
    source(s.url);
    if (s.itemId) assert.equal(items.get(s.itemId)?.url,s.url);
  }
  for (const event of data.calendar) {
    assert.ok(day(event.date) && day(event.end) && event.date <= event.end);
    words(event.name,event.city,event.summary); source(event.url);
  }
});

test('manual associations only point to a published item, model, company, person or concept',()=>{
  for (const link of data.links) {
    const item = items.get(link.id);
    assert.ok(item,link.id);
    if (item.status) assert.ok(['published','corrected'].includes(item.status));
    for (const field of ['models','companies','people','concepts']) {
      assert.ok(Array.isArray(link[field]));
      unique(link[field],id => id);
      for (const id of link[field]) assert.ok(has(field,id),field+'/'+id);
    }
    for (const id of link.people)
      assert.ok(data.people.find(p => p.id === id).statements.some(s => s.itemId === link.id));
  }
  const release = associations({id:'future',title:'通义更新 Qwen 模型',tags:[]},data);
  assert.deepEqual(release.companies,['qwen']);
  assert.deepEqual(release.people,[]);
  assert.ok(intersects(release,new Set(['company:qwen'])));
  assert.ok(!intersects(release,new Set(['person:eddie-wu'])));
  assert.ok(!intersects(undefined,new Set(['person:eddie-wu'])));
  assert.deepEqual(associations({id:'future',title:'metadata'},data).companies,[]);
});

test('Primer contains all TRACE anchors and annotates mixed-language text once without injecting HTML',()=>{
  for (const id of ['pre-training','context-extension','post-training','ablation','capex','gpu-hours','moe','distillation','reinforcement-learning']) {
    assert.ok(data.concepts.find(c => c.id === id)?.relatedTraceIds.includes('deepseek'),id);
  }
  for (const c of data.concepts) {
    words(c.term,c.english,c.oneLiner,c.whyItMatters,c.source.name);
    source(c.source.url);
    assert.ok(annotate(c.term,data.concepts).includes('data-sx-term="'+c.id+'"'),c.id);
  }
  const html = annotate('<tag>KV 缓存和预训练再次预训练 RL 模型 URL',data.concepts);
  assert.ok(html.includes('&lt;tag&gt;') && !html.includes('<tag>'));
  assert.equal(html.match(/data-sx-term=/g).length,3);
  assert.ok(html.includes('data-sx-term="kv-cache"'));
  assert.ok(!annotate('URL and CTRL',data.concepts).includes('<button'));
  assert.equal(hrefFor('term','gpu-hours'),'#/ai/primer?term=gpu-hours');
});

test('each archived ranking matches the exact Git blob, order, method and 20 original names',()=>{
  assert.ok(snapshots.length >= 3);
  unique(snapshots,s=>s.method+'-'+s.date);
  for (const s of snapshots) {
    assert.match(s.sourceCommit,/^[a-f0-9]{40}$/);
    const source = JSON.parse(execFileSync('git',['show',s.sourceCommit+':data/llm-top20.json'],{
      encoding:'utf8',cwd:fileURLToPath(root)
    }));
    const board = source.boards ? source.boards[s.board] : source;
    assert.equal(s.date,source.updatedAt);
    assert.equal(s.sourceName,board.sourceName);
    assert.equal(s.sourceUrl,board.sourceUrl);
    assert.ok(external(s.sourceUrl));
    assert.equal(s.method,s.board === 'aa' ? 'aa-v5.1.1' : /Style-Controlled/.test(board.sourceName) ? 'arena-style-controlled' : 'arena-overall');
    assert.equal(s.models.length,20);
    assert.deepEqual(s.models,board.models.map(m=>({id:modelId(m),name:m.name,rank:m.rank})));
    unique(s.models,m=>m.id);
    assert.deepEqual(s.models.map(m=>m.rank),Array.from({length:20},(_,i)=>i+1));
  }
});

test('history separates methodologies and leaves unknown model ranks blank',()=>{
  const arena = snapshots.find(s=>s.method === 'arena-overall');
  const samples = [arena,...snapshots.filter(s => s.method !== arena.method)];
  assert.deepEqual(series(samples,arena,arena.models[0].id),[{date:arena.date,rank:1}]);
  assert.deepEqual(series(samples,arena,'unlisted'),[{date:arena.date,rank:null}]);
});

test('bad source only removes its own panel and all original contracts load',async t=>{
  let offline = '';
  t.mock.method(globalThis,'fetch',async url => ({
    ok:!offline || !url.endsWith(offline),json:async () => json(url.slice(1))
  }));
  for (const mode of ['front','history','calendar']) {
    const archive = await readArchive(mode,new AbortController().signal);
    assert.deepEqual(archive.failed,[]);
  }
  offline = 'companies.json';
  const archive = await readArchive('people',new AbortController().signal);
  assert.deepEqual(archive.failed,['companies']);
  assert.equal(archive.people.length,data.people.length);
  assert.deepEqual(archive.companies,[]);
});

test('signal navigation no longer offers retired engineering or template destinations',()=>{
  const files = ['js/v2/ai.js',...readdirSync(new URL('js/v2/signal/',root)).filter(n => n.endsWith('.js')).map(n=>'js/v2/signal/'+n)];
  for (const file of files) assert.doesNotMatch(read(file),/#\/(?:ai\/real-test|studio\/|lab\/chrono|workflows)|工程实测|解法盲选|模板创作台|数字逻辑与电路|示波与信号|工程题库/);
});
