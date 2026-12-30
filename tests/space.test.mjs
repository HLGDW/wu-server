import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localKey, managedKeys } from '../js/library.js';
import { TRAINING_KEY } from '../js/training-log.js';
import { envelope, replaceData, validBackup } from '../js/pages/space.js';

const workout = {
  id: 'test-1', date: '2025-01-01', event: 'interval', distance: 400, sets: 4,
  cs: 6450, wind: null, timing: 'hand', note: ''
};

// 仅内存存储。可模拟配额不足或清除失败，永远不连接浏览器数据。
function memory(previous, fail = 0) {
  const records = new Map(Object.entries(previous).filter(([, value]) => value !== null)
    .map(([name, value]) => [localKey(name), value]));
  let attempts = 0;
  const change = (key, value) => {
    if (++attempts === fail) throw new Error('模拟存储中断');
    if (value === null) records.delete(key);
    else records.set(key, value);
  };
  return {
    getItem: key => records.get(key) ?? null, setItem: change,
    removeItem: key => change(key, null),
    read: () => Object.fromEntries(Object.keys(previous).map(name => [name, records.get(localKey(name)) ?? null]))
  };
}

test('空间备份 v2 只包含七组，训练可原样导出并恢复', async () => {
  assert.equal(TRAINING_KEY, localKey('training'));
  assert.deepEqual(managedKeys, ['saved', 'reading', 'recent', 'pb', 'ranks', 'search', 'training']);
  const backup = envelope({ training: JSON.stringify([workout]), other: '[1]' });
  assert.equal(backup.version, 2);
  assert.deepEqual(Object.keys(backup.data), managedKeys);
  assert.equal(await validBackup(backup), true);
  const previous = Object.fromEntries(managedKeys.map(name => [name, null]));
  const storage = memory(previous);
  replaceData(previous, backup.data, storage);
  assert.deepEqual(JSON.parse(storage.getItem(TRAINING_KEY)), [workout]);
  replaceData(storage.read(), undefined, storage);
  assert.deepEqual(storage.read(), previous);
});

test('旧版六组导入仅替换对应记录，训练留在原处', async () => {
  const backup = envelope({ search: '["训练"]' });
  backup.version = 1;
  delete backup.data.training;
  assert.ok(await validBackup(backup));
  const training = JSON.stringify([workout]);
  const previous = Object.fromEntries(Object.keys(backup.data).map(name => [name, null]));
  const storage = memory({ ...previous, training });
  replaceData(previous, backup.data, storage);
  assert.equal(storage.getItem(TRAINING_KEY), training);
  assert.equal(storage.getItem(localKey('search')), '["训练"]');
});

test('拒绝无效版本、错组、额外字段、缺训练组或训练记录损坏的备份', async () => {
  const backup = envelope({});
  const { training, ...six } = backup.data;
  for (const invalid of [
    { ...backup, version: 3 }, { ...backup, version: 1 }, { ...backup, data: six },
    { ...backup, data: { ...six, external: [] } },
    { ...backup, data: { ...backup.data, other: [] } },
    ...[null, {}, [workout, workout], [{ ...workout, sets: 0 }], [{ ...workout, note: '长'.repeat(121) }]]
      .map(rows => ({ ...backup, data: { ...six, training: rows } }))
  ]) assert.equal(await validBackup(invalid), false);
});

test('预览后其他标签页修改了记录，恢复立即停止', () => {
  const previous = { search: '["观察"]', training: '[]' };
  const storage = memory(previous);
  storage.setItem(TRAINING_KEY, JSON.stringify([workout]));
  const current = storage.read();
  assert.throws(() => replaceData(previous, { search: [], training: [] }, storage), /重新确认/);
  assert.deepEqual(storage.read(), current);
});

test('导入或清除写到一半失败，先前改过的键和不存在的键均原样还原', () => {
  const previous = { search: '["观察"]', training: '[]', recent: null, saved: '[]' };
  for (const next of [{ search: [], training: [workout], recent: [], saved: [] }, undefined]) {
    for (const fail of [1, 2, 3]) {
      const storage = memory(previous, fail);
      assert.throws(() => replaceData(previous, next, storage), /已恢复原记录/);
      assert.deepEqual(storage.read(), previous);
    }
  }
});
