import test from 'node:test';
import assert from 'node:assert/strict';
import { base, answerPair, cardLink, completeSamples, filterURL, parseFilters, scoreRows } from '../js/real-test/report.js';
import { aiSections } from '../js/pages/ai.js';

const labels = ['数字', '信号'];
const tasks = Array.from({ length: 12 }, (_, index) => ({ id: 'ex-' + index, domain: labels[index % 2] }));
const snapshots = [{ id: 'm0' }, { id: 'm1' }];
function fakeRows() {
  // Tiny in-memory inputs only. No model names, external requests or production scores.
  return snapshots.flatMap((snapshot, i) => tasks.flatMap((task, q) => [1, 2, 3].map(run => ({
    snapshotId: snapshot.id, taskId: task.id, run, outputHash: 'unit-test',
    latencyMs: i ? 2 : 1, costUSD: i ? 0 : null, autoScore: i ? 1 : q % 2
  }))));
}

test('AI 频道只展示行业与模型入口，旧实测仍支持离线校验', () => {
  const nav = aiSections('ai/history');
  assert.match(nav, /href="#\/ai\/history" aria-current="page"/);
  assert.equal(nav.match(/aria-current=/g).length, 1);
  assert.doesNotMatch(nav, /real-test|field-notes|ai-assistant|模板|题库/);
  assert.match(nav, /#\/ai\/people/);
});

test('任务筛选的 URL 只包含白名单字段，页码在过滤后复核', () => {
  const parse = query => parseFilters(new URLSearchParams(query), labels, snapshots, tasks);
  assert.equal(filterURL(parse('model=<img>&domain=bad&sort=rank&page=-3')), base);
  assert.equal(filterURL(parse('page=2&x=1')), base + '?page=2');
  const filtered = parse('domain=信号&page=2&model=m0&sort=latency');
  assert.equal(filtered.page, 1);
  assert.equal(filtered.list.length, 6);
  assert.deepEqual(parse(filterURL(filtered).split('?')[1]), filtered);
});

test('缺测、重复、异常和错题号都不被计入完整快照', () => {
  for (const change of [
    r => r.shift(),
    r => { r[0].run = 2; },
    r => { r[0].taskId = 'unknown'; },
    r => { r[0].outputHash = ''; },
    r => { r[0].autoScore = null; },
    r => { r[0].costUSD = -1; }
  ]) {
    const records = fakeRows();
    change(records);
    const valid = completeSamples(snapshots, records, tasks);
    assert.deepEqual(valid.map(s => s.id), ['m1']);
  }
  assert.deepEqual(completeSamples(snapshots, [], tasks), []);
});

test('自动分、单次耗时及金额分别排序，未知金额保留为缺失，换领域重算', () => {
  const valid = completeSamples(snapshots, fakeRows().reverse(), tasks);
  const sorted = sort => scoreRows(valid, { sort, list: tasks });
  assert.equal(sorted('auto')[0].id, 'm1');
  assert.equal(sorted('latency')[0].id, 'm0');
  assert.equal(sorted('cost')[0].cost, 0);
  assert.equal(sorted('cost')[1].cost, null);
  assert.equal(sorted('cost')[1].auto, .5);
  assert.equal(scoreRows(valid, { model: 'm0', sort: 'auto', list: [tasks[0]] })[0].auto, 0);
  assert.equal(scoreRows(valid, { model: 'm0', sort: 'auto', list: [tasks[1]] })[0].auto, 1);
});

test('盲选不会交换题库原件，创作台收到纯文本参数', () => {
  const t = { choices: ['left', 'right'] };
  assert.deepEqual(answerPair(t, () => 1), ['right', 'left']);
  assert.deepEqual(answerPair(t, () => 0), ['left', 'right']);
  assert.deepEqual(t.choices, ['left', 'right']);
  const link = cardLink('ai-compare', '题&答', '8 / 12', 'a?b', '#');
  assert.ok(link.startsWith('#/studio/ai-compare?'));
  assert.deepEqual(Object.fromEntries(new URLSearchParams(link.split('?')[1])), {
    title: '题&答', value: '8 / 12', detail: 'a?b', note: '#'
  });
});
