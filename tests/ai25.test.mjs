import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCatalog, modelId } from '../js/pages/ai.js';
import { shortlist } from '../js/pages/ai-assistant.js';
import { historyFor, movement, recordRanks, validateRanks } from '../js/ranks.js';

const models = prefix => Array.from({ length: 20 }, (_, n) => prefix + (n + 1));
const snapshot = (date = '2026-01-01') => ({ date, aa: models('a'), arena: models('b') });
const data = row => {
  const list = ids => ({ models: ids.map((slug, i) => ({ slug, rank: i + 1 })) });
  return { updatedAt: row.date, boards: { aa: list(row.aa), arena: list(row.arena) } };
};

test('模型档位和明确 ID 稳定，合并同一档位的标签', () => {
  const a = { name: 'Alpha 3 (Max)', tags: ['编程'] };
  const b = { name: 'Alpha 3 (max)', tags: ['推理'] };
  assert.equal(modelId(a), modelId(b));
  assert.notEqual(modelId(a), modelId({ name: 'Alpha 3' }));
  assert.equal(modelId({ ...a, model_id: 'a3', slug: 'prev' }), 'a3');
  const catalog = makeCatalog({ aa: { models: [a] }, arena: { models: [b] } });
  assert.equal(catalog.size, 1);
  assert.deepEqual([...catalog.get(modelId(a)).tags], ['编程', '推理']);
});

test('按日期和榜单校验备份，拒绝残缺、乱序、重复、无效 ID', () => {
  const a = snapshot();
  assert.ok(validateRanks([]));
  assert.ok(validateRanks([a]));
  for (const rows of [
    [a, a], [a, snapshot('2025-10-11')], [snapshot('2025-02-29')],
    [{ ...a, aa: a.aa.slice(1) }], [{ ...a, arena: Array(20).fill('xy') }],
    [{ ...a, aa: ['<i>', ...a.aa.slice(1)] }], [{ ...a, extra: true }], [{}], [null], null
  ]) assert.equal(validateRanks(rows), false);
});

test('同榜变化不混用另一榜或榜外名次，初访无对照时不标新', () => {
  const a = snapshot();
  const b = snapshot('2026-01-03');
  b.aa = ['z', ...a.aa.slice(0, 19)];
  b.arena = [...a.arena].reverse();
  const rows = [a, b];
  assert.equal(movement([a], 'aa', 'a1', { rank: 1 }).kind, 'unknown');
  assert.equal(movement([a], 'aa', 'a1', { rank: 1, previousRank: 2 }).text, '↑ 1');
  assert.equal(movement(rows, 'aa', 'a1').text, '↓ 1');
  assert.equal(movement(rows, 'arena', 'b20').text, '↑ 19');
  assert.equal(movement(rows, 'aa', 'a20').text, '移出前 20');
  assert.equal(movement(rows, 'aa', 'z').kind, 'new');
  assert.equal(movement(rows, 'arena', 'z').kind, 'out');
  assert.deepEqual(historyFor(rows, 'aa', 'a20').map(r => r.rank), [20, null]);
});

test('同日去重、保留最近 26 期、离线旧数据和错误期不覆盖本机', t => {
  const current = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (current === undefined) delete globalThis.localStorage;
    else Object.defineProperty(globalThis, 'localStorage', current);
  });
  let log = '[]';
  Object.defineProperty(globalThis, 'localStorage', { configurable: true,
    value: { getItem: () => log, setItem: (_, value) => { log = value; } } });
  for (let i = 1; i <= 30; i++) {
    const row = snapshot('2026-01-' + String(i).padStart(2, '0'));
    recordRanks(data(row), modelId);
    assert.equal(recordRanks(data(row), modelId).rows.length, Math.min(i, 26));
  }
  const saved = log;
  assert.equal(JSON.parse(log)[0].date, '2026-01-05');
  assert.match(recordRanks(data(snapshot()), modelId).message, /早于/);
  const incomplete = data(snapshot());
  incomplete.boards.aa.models[0].rank = 2;
  assert.match(recordRanks(incomplete, modelId).message, /不完整/);
  assert.equal(log, saved);
});

test('场景必须有标签，缺测不虚构，价格和速度单独处理', () => {
  const items = [
    { name: 'Alpha', tags: ['编程', '性价比'] },
    { name: 'Beta', tags: ['编程'], license: '开源' },
    { name: 'Gamma', tags: ['写作'] }
  ];
  const catalog = makeCatalog({ aa: { models: items }, arena: { models: [] } });
  const ids = (args, times) => shortlist(catalog, { task: 'code', ...args }, new Map(times)).map(pick => pick.item.id);
  assert.deepEqual(ids({}), ['alpha', 'beta']);
  assert.deepEqual(ids({ budget: 'value' }), ['alpha']);
  assert.deepEqual(ids({ ability: 'open' }), ['beta']);
  assert.deepEqual(ids({ task: 'image' }), []);
  assert.deepEqual(ids({ speed: 'two' }), []);
  assert.deepEqual(ids({ speed: 'fast' }, [['beta', 5]]), ['beta', 'alpha']);
  assert.deepEqual(ids({ speed: 'two' }, [['beta', 2], ['alpha', 2.001]]), ['beta']);
});
