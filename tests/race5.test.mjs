import test from 'node:test';
import assert from 'node:assert/strict';
import { references, sources, compare, duelCard, atDistance } from '../js/race/compare.js';
import { createRace } from '../js/pages/track-lab.js';

const simulate = query => compare(new URLSearchParams(query));
const card = query => duelCard(new URLSearchParams(query));

test('第九道 v1 在反应结束后映射参考节奏，经典 4.0 距离不变', () => {
  const race = simulate('time=12');
  assert.equal(race.freeze, 9.58);
  assert.equal(race.duration, 12);
  assert.equal(race.gap.toFixed(1), '23.3');
  assert.equal(race.distance.toFixed(2), '76.71');
  assert.equal(createRace(12).personal(9.58).toFixed(2), '77.78');
  assert.equal(race.you.positionAt(0.150), 0);
  assert.equal(race.you.positionAt(12), 100);
  assert.match(race.card.note, /假设/);
  assert.match(race.card.note, /0.150/);
});

test('源数据区分官方终点、视频研究与补点，曲线保留所有已知位置', () => {
  for (const ref of Object.values(references)) {
    for (const point of ref.anchors) {
      assert.equal(point.tier, point.distance > 0 && point.distance < 100 ? 'study-fit' : 'official-result');
      assert.equal(sources[point.sourceIds[0]].kind, point.tier);
      assert.match(sources[point.sourceIds[0]].url, /^https:/);
      assert.equal(ref.positionAt(point.time), point.distance);
    }
  }
  assert.equal(atDistance(references.su, 60).time, 6.279);
  assert.equal(atDistance(references.bolt, 60).time, 6.31);
  assert.equal(atDistance(references.bolt, 30).tier, 'model-interpolation');
  assert.equal(atDistance(simulate('time=12').you, 30).tier, 'simulation');
});

test('个人分段原值优先，补点单调且不越过终点', () => {
  for (const query of ['time=5', 'time=12&vs=su', 'time=60&reaction=0.080',
    'time=13&reaction=0.500&s30=4.11&s60=8.1&s80=10.1', 'time=13&s60=6.1',
    'time=5&s30=0.151&s80=4.999']) {
    const race = simulate(query);
    for (const point of race.you.anchors) {
      assert.equal(race.you.positionAt(point.time), point.distance);
    }
    for (let i = 0, prev = 0; i <= 60000; i++) {
      const next = race.you.positionAt(i / 1000);
      assert.ok(next >= prev && next <= 100);
      prev = next;
    }
  }
  const race = simulate('time=12&s60=6.707');
  assert.deepEqual(atDistance(race.you, 60), { distance: 60, time: 6.707, tier: 'user-input' });
  assert.equal(atDistance(race.you, 80).tier, 'simulation');
});

test('胜负、同时冲线、过去的自己均取先冲线时刻', () => {
  const early = simulate('time=7.92');
  assert.equal(early.freeze, 7.92);
  assert.equal(early.distance, 80);
  assert.match(early.card.detail, /领先 1.66 秒/);
  assert.equal(simulate('time=9.83&vs=su').card.value, '同时冲线');
  const ghost = simulate('time=12.60&vs=ghost&ghost=13.20');
  assert.equal(ghost.opponent.finish, 13.20);
  assert.equal(ghost.duration, 13.20);
  assert.match(ghost.card.detail, /领先 0.60 秒/);
  assert.match(ghost.card.note, /历史反应时假设/);
});

test('对决卡与链接能精确复原，区分手填与假设，未许可的参数不进入输出', () => {
  for (const query of ['time=12,4&vs=su', 'time=12.40&reaction=0.150', 'time=60&vs=ghost&ghost=12&s80=20', 'time=5&name=who']) {
    const data = card(query);
    const roundTrip = card(data.url.split('?')[1]);
    assert.deepEqual(roundTrip, data);
    assert.doesNotMatch(data.url, /who|name/);
  }
  assert.notEqual(card('time=12').url, card('time=12&reaction=0.150').url);
  assert.doesNotMatch(card('time=12&reaction=0.150').note, /假设/);
});

test('拒绝篡改、越界、错序、重复分段与未知项目', () => {
  for (const value of ['4.99','60.01','1.234','9.830','1e1','-11','','<img>']) assert.equal(card('time=' + value), null);
  for (const extra of ['reaction=0.079','reaction=0.501','reaction=无','vs=none','vs=constructor',
    'vs=ghost','d=200','s60=12','s80=2&s30=3','s30=0.10','s60=5&s30=5','v=9']) {
    assert.equal(card('time=12&' + extra), null);
  }
});
