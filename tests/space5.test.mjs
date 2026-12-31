import { test } from 'node:test';
import assert from 'node:assert/strict';
import { envelope, validBackup, replaceData, restoreGroups } from '../js/pages/space.js';
import { emptyPassport, readPassport, toggleStamp, validPassport } from '../js/space/passport.js';
import { saveDuel, savedCard, validDuels } from '../js/space/duels.js';
import { localKey, managedKeys, spaceKeys } from '../js/library.js';
import { initialState } from '../js/studio/registry.js';
import { annualFields } from '../js/space/annual.js';

function storage(failOn = 0) {
  const records = new Map();
  let writes = 0;
  const save = (key, value) => {
    if (failOn && ++writes === failOn) throw new Error('quota');
    if (value === null) records.delete(key);
    else records.set(key, value);
  };
  return {
    getItem: key => records.get(key) ?? null,
    setItem: save,
    removeItem: key => save(key, null),
    snapshot: (groups = spaceKeys) => Object.fromEntries(groups.map(n => [n, records.get(localKey(n)) ?? null]))
  };
}
const duel = '#/race-lab?v=1&time=12.00&vs=bolt&assumed=1';
const draft = { ...initialState('city'), id: 'draft-0001', updatedAt: '2026-12-30T12:00:00.000Z', photo: 'local-0001' };
const city = { kind: '城市', title: '合肥', href: '#/region/hefei' };
const progress = { href: '#/features/clock', title: '计时', done: false, percent: 30, pixel: 200,
  width: 390, anchor: 1, offset: 4, at: 10 };

test('年度回顾按本地日期统计天数与组距，不含未来训练、城市名称或其他个人内容', () => {
  const now = new Date(2026, 9, 10, 12);
  const store = storage();
  assert.equal(annualFields(store, now), null);
  const training = { date: '2026-10-10', event: 'sprint', distance: 100, sets: 2, cs: 1432,
    wind: null, timing: 'auto', note: '不进入海报' };
  store.setItem(localKey('training'), JSON.stringify([
    { ...training, id: 'a' }, { ...training, id: 'b' },
    { ...training, id: 'c', date: '2026-10-11' }, { ...training, id: 'd', date: '2025-12-31' }
  ]));
  store.setItem(localKey('passport'), JSON.stringify({ ...emptyPassport(),
    cities: [{ slug: 'berlin', stampId: 'berlin', at: now.getTime() }] }));
  const fields = annualFields(store, now);
  assert.equal(fields.value, '2026');
  assert.equal(fields.detail, '训练 1 天，累计 400 米 · 记录 1 座城市');
  assert.doesNotMatch(JSON.stringify(fields), /不进入海报|berlin/);
});

test('城市护照仅主动记录，撤销、格式损坏和配额不足均保护其他数据', () => {
  const store = storage();
  assert.deepEqual(readPassport(store), emptyPassport());
  assert.equal(store.snapshot().passport, null);
  assert.equal(toggleStamp('hefei', 'city-hefei', store), 'added');
  assert.equal(readPassport(store).cities[0].stampId, 'city-hefei');
  assert.equal(toggleStamp('hefei', undefined, store), 'removed');
  assert.equal(readPassport(store).cities.length, 0);
  assert.equal(toggleStamp('invalid/path', undefined, store), 'error');
  assert.equal(toggleStamp('hefei', undefined, storage(1)), 'error');
  assert.equal(validPassport({ ...emptyPassport(), latitude: 1 }), false);
  store.setItem(localKey('passport'), '{');
  assert.equal(toggleStamp('hefei', undefined, store), 'error');
  assert.equal(store.snapshot().passport, '{');
});

test('第九道只接受可重现同一结果的本机链接，按 URL 排重并限制 50 条', () => {
  const store = storage();
  assert.equal(savedCard(duel).value, '76.7 m');
  for (const url of ['#/space', 'https://example.org/', duel + '&unknown=1', duel + '#', duel.repeat(8)]) {
    assert.equal(saveDuel(url, store), false);
  }
  assert.equal(saveDuel(duel, store), true);
  assert.equal(saveDuel(duel, store), true);
  assert.equal(JSON.parse(store.snapshot().duels).length, 1);
  for (let i = 0; i < 55; i++) assert.ok(saveDuel(duel.replace('12.00', '12.' + String(i).padStart(2, '0')), store));
  const rows = JSON.parse(store.snapshot().duels);
  assert.equal(rows.length, 50);
  assert.ok(validDuels(rows));
  assert.match(rows[0].url, /12\.54/);
});

test('v3 十组往返，照片引用与无关键不进入文件；兼容文件按旧格式筛除新分组和新类型', async () => {
  const store = storage();
  toggleStamp('hefei', undefined, store);
  saveDuel(duel, store);
  store.setItem(localKey('studio'), JSON.stringify([draft]));
  store.setItem(localKey('saved'), JSON.stringify([city]));
  store.setItem(localKey('reading'), JSON.stringify([progress]));
  const backup = envelope({ ...store.snapshot(), extra: '[1]' }, 3);
  assert.equal(backup.version, 3);
  assert.equal(await validBackup(backup), true);
  assert.deepEqual(Object.keys(backup.data), spaceKeys);
  assert.equal(backup.data.studio[0].photo, null);
  assert.equal(JSON.stringify(backup).includes(draft.photo), false);
  const other = storage();
  replaceData(other.snapshot(), backup.data, other);
  assert.deepEqual(envelope(other.snapshot(), 3).data, backup.data);
  const old = envelope(store.snapshot(), 2);
  assert.deepEqual(Object.keys(old.data), managedKeys);
  assert.equal(await validBackup(old), true);
  assert.deepEqual(old.data.saved, []);
  assert.deepEqual(old.data.reading, []);
  const original = store.snapshot();
  const previous = store.snapshot(managedKeys);
  replaceData(previous, restoreGroups(old, previous), store);
  assert.deepEqual(JSON.parse(store.snapshot().saved), [city]);
  assert.deepEqual(JSON.parse(store.snapshot().reading), [progress]);
  for (const name of ['passport','studio','duels']) assert.equal(store.snapshot()[name], original[name]);
});

test('旧备份可以恢复本机损坏的分组，新增类别合并超容量时拒绝覆盖', async () => {
  const item = { kind: '文章', href: '#/post/test', title: '测试' };
  const old = envelope({ saved: JSON.stringify([item]) }, 2);
  const previous = { saved: '{', reading: JSON.stringify([progress]) };
  const restored = restoreGroups(old, previous);
  assert.deepEqual(restored.saved, [item]);
  assert.deepEqual(restored.reading, [progress]);
  old.data.saved = Array.from({ length: 500 }, (_, i) => ({ ...item, href: '#/post/item-' + i }));
  assert.equal(await validBackup(old), true);
  assert.throws(() => restoreGroups(old, { saved: JSON.stringify([city]) }), RangeError);
  assert.equal(old.data.saved.length, 500);
});

test('v3 拒绝错组、未知版本、伪造对决、重复印章及注入本地照片引用', async () => {
  const backup = envelope({}, 3);
  const stamp = { slug: 'hefei', stampId: 'hefei', at: 1 };
  for (const extra of [
    { passport: { ...emptyPassport(), cities: [stamp, stamp] } },
    { passport: { ...emptyPassport(), version: 2 } },
    { passport: { ...emptyPassport(), cities: [{ ...stamp, at: -1 }] } },
    { passport: [] }, { studio: [draft] }, { duels: [{ url: 'fake', at: 1 }] },
    { studio: null }, { extra: [] }
  ]) assert.equal(await validBackup({ ...backup, data: { ...backup.data, ...extra } }), false);
  assert.equal(await validBackup({ ...backup, version: 4 }), false);
  assert.equal(await validBackup({ ...backup, created: {} }), false);
  assert.equal(await validBackup({ ...backup, unexpected: {} }), false);
});

test('v3 写入中断时，连同对象型护照一并恢复，预览后改动则停止', () => {
  const file = envelope({}, 3);
  for (let step = 1; step <= spaceKeys.length; step++) {
    const store = storage(step);
    const original = store.snapshot();
    assert.throws(() => replaceData(original, file.data, store), /已恢复原记录/);
    assert.deepEqual(store.snapshot(), original);
  }
  const store = storage();
  const previous = store.snapshot();
  toggleStamp('london', undefined, store);
  assert.throws(() => replaceData(previous, file.data, store), /重新确认/);
  assert.equal(readPassport(store).cities[0].slug, 'london');
});
