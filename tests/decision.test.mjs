import test from 'node:test';
import assert from 'node:assert/strict';
import { beijingDate, comparison, estimate, freshness, markdown, measurements, sampleOf } from '../js/decision.js';
import { makeCatalog } from '../js/pages/ai.js';
import { shortlist, workflowsFor } from '../js/pages/ai-assistant.js';

test('北京时间跨日，旧日期按日展示，未来或无效日期不算当天', () => {
  const today = beijingDate(new Date('2026-12-31T16:00:00.000Z'));
  assert.equal(today, '2027-01-01');
  assert.equal(freshness(today, today), '今天');
  assert.equal(freshness('2026-12-31', today), '昨天');
  assert.equal(freshness('2026-12-29', today), '3 天前');
  assert.match(freshness('2027-01-02', today), /核实/);
  assert.match(freshness('2026-02-29', today), /核实/);
  assert.match(freshness(undefined, today), /核实/);
});

test('首字与成本可单独填写，未填、零成本及非法数字严格区分', () => {
  for (const [seconds, cost] of [['', ''], [null, ' '], ['0', ''], ['Infinity', ''],
    ['.0009', ''], ['3601', ''], ['1', '-1'], ['', '1e-7'], ['', '1000001']]) {
    assert.equal(sampleOf(seconds, cost), null);
  }
  assert.deepEqual(sampleOf('', '0', '2026-12-30'), { seconds: null, cost: 0, date: '2026-12-30' });
  assert.deepEqual(sampleOf('0.001', '', '2026-12-30'), { seconds: .001, cost: null, date: '2026-12-30' });
  assert.equal(estimate(.01, 7), '0.07');
  assert.equal(estimate(.000001, 1), '0.000001');
  assert.equal(estimate(999999.999999, 999999), '999998999999.000001');
  for (const count of [null, 0, -1, 1.1, 1000001]) assert.equal(estimate(.5, count), '—');
});

test('只在同任务下比较实测，价格与速度独立排序，未测排后', () => {
  const catalog = makeCatalog({
    aa: { models: ['A', 'B', 'C'].map((name, i) => ({ name, rank: i + 1, tags: ['编程'] })) },
    arena: { models: [{ name: 'D', tags: ['多模态'] }] }
  });
  const samples = new Map([['b', sampleOf('0.4', '.9')], ['c', sampleOf('1', '0')]]);
  const timings = new Map([...samples].map(([key, row]) => [key, row.seconds]));
  const match = filters => shortlist(catalog, { task: 'code', ...filters }, timings, samples);
  assert.deepEqual(match({ budget: 'cheap' }).map(p => p.item.id), ['c', 'b', 'a']);
  assert.deepEqual(match({ speed: 'fast' }).map(p => p.item.id), ['b', 'c', 'a']);
  const rows = measurements(match({}), samples);
  assert.equal(rows[1].total, '—');
  assert.equal(rows[2].cost, '0');
  assert.doesNotMatch(comparison(rows), /最低|最快/);
  assert.match(comparison(rows.slice(1)), /最低 · C.*最快 · B/);
  assert.match(comparison([rows[1], { ...rows[1], name: 'C' }]), /并列/);
});

test('Markdown 保留来源、已选模型与适配流程，过滤危险链接和未选择材料', () => {
  const sample = sampleOf('0.567', '0.123456', '2026-12-30');
  const picked = [{ item: { name: '<b>A|B</b>', id: 'a', ranks: { aa: { rank: 4 } } }, matches: ['编程'] }];
  const rows = measurements(picked, new Map([['a', sample], ['other', sampleOf('1.234', '88888')]]), 100);
  const report = {
    rows, choice: rows[0], label: '写代码', filters: '不限预算', flows: workflowsFor('code'),
    date: '2026-12-29', created: '2026-12-30', hint: '运行用例', runs: 100,
    boards: {
      aa: { sourceName: 'AA', sourceUrl: 'https://artificialanalysis.ai/test' },
      arena: { sourceName: 'Arena', sourceUrl: 'https://wrong.example/test' }
    }
  };
  const output = markdown(report);
  assert.ok(output.includes('我的选择 · \\<b\\>A\\|B\\</b\\>'));
  for (const text of ['12.3456', '0.567', '2026-12-30', '2026-12-29', '#/workflows?id=scope',
    'https://artificialanalysis.ai/test', '#/ai?compare=a']) assert.ok(output.includes(text));
  assert.doesNotMatch(output, /<b>|88888|wrong\.example/);
});
