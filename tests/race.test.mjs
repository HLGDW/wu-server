import test from 'node:test';
import assert from 'node:assert/strict';
import { suDistance, boltDistance, parseRaceTime, createRace, raceShare } from '../js/pages/track-lab.js';

test('成绩输入接受两位小数和假设场景，拒绝越界、非数字及多余精度', () => {
  for (const [raw, expected] of [['5', 5], ['9.58', 9.58], ['12,4', 12.4], [' 60.00 ', 60]]) {
    assert.equal(parseRaceTime(raw), expected);
  }
  for (const raw of [null, undefined, '', '4.99', '60.01', Infinity, NaN, '1e1', '1.234', '9.830', '<img>', '-11']) {
    assert.equal(parseRaceTime(raw), null);
    assert.throws(() => createRace(raw), RangeError);
  }
});

test('东京半决赛采用论文表 3 的 10–90 米分段与官方反应、冲线成绩', () => {
  const split = [0.142, 1.652, 2.738, 3.674, 4.554, 5.416, 6.279, 7.153, 8.047, 8.955, 9.83];
  split.forEach((t, i) => assert.equal(suDistance(t), i * 10));
  assert.ok(suDistance(9.826) < 100);
  assert.equal(suDistance(0.14), 0);
});

test('柏林决赛仅使用表 4 的 20 米视频分段，反应和终点与官方计时一致', () => {
  [0.146, 2.88, 4.64, 6.31, 7.92, 9.58].forEach((t, i) => assert.equal(boltDistance(t), i * 20));
  assert.ok(boltDistance(6.29) < 60);
  assert.equal((suDistance(6.279) - boltDistance(6.279)).toFixed(1), '0.4');
  assert.equal(boltDistance(0.145), 0);
});

test('插值全程单调、不越界、越线后固定 100 米，个人曲线覆盖输入边界', () => {
  for (const f of [suDistance, boltDistance, ...[5, 9.58, 9.83, 12.8, 60].map(t => createRace(t).personal)]) {
    let prev = 0;
    for (let i = -10; i <= 60010; i++) {
      const distance = f(i / 1000);
      assert.ok(distance >= prev && distance <= 100);
      prev = distance;
    }
    assert.equal(prev, 100);
  }
});

test('曲线在内部分段点连续可微，起步处不瞬移', () => {
  for (const [curve, knots] of [[suDistance, [0.142, 1.652, 4.554, 6.279, 8.955]], [boltDistance, [0.146, 2.88, 4.64, 6.31, 7.92]]]) {
    for (const t of knots) {
      const h = 1e-6;
      const left = (curve(t) - curve(t - h)) / h;
      const right = (curve(t + h) - curve(t)) / h;
      assert.ok(Math.abs(left - right) < 0.0001);
    }
  }
});

test('快于、等于和慢于参照组时均以较快一方冲线瞬间计算差距', () => {
  const fast = createRace(7.92);
  assert.deepEqual(fast.vsBolt, { t: 7.92, gap: 20 });
  assert.equal(fast.duration, 9.83);
  assert.ok(fast.vsSu.gap > 0);
  assert.equal(createRace(9.58).vsBolt.gap, 0);
  assert.equal(createRace(9.83).vsSu.gap, 0);
  assert.equal(createRace(9.83).at60, 0);
  const slow = createRace(12);
  assert.equal(slow.vsBolt.t, 9.58);
  assert.equal(slow.vsSu.t, 9.83);
  assert.equal(slow.duration, 12);
  assert.ok(slow.vsBolt.gap < slow.vsSu.gap && slow.vsSu.gap < 0);
  assert.equal(slow.personal(12), 100);
  assert.ok(Math.abs(slow.personal(12 * 6.279 / 9.83) - 60) < 1e-8);
});

test('海报与链接绑定同一成绩和时刻，区分 60 米、冲线、假设和并列', () => {
  for (const time of [5, 9.58, 9.83, 12, 60]) {
    for (const moment of ['split', 'su', 'bolt']) {
      const result = raceShare(createRace(time), moment);
      const hash = new URL(result.url).hash;
      assert.equal(hash, '#/track-lab?time=' + time.toFixed(2) + '&moment=' + moment);
      assert.equal(result.race.time, time.toFixed(2));
      assert.equal(result.title.includes('假设'), time < 9.58);
      assert.match(result.race.summary, moment === 'split' ? /60 米/ : moment === 'su' ? /苏炳添/ : /博尔特/);
    }
  }
  assert.equal(raceShare(createRace(7.92), 'bolt').race.gap, '领先约 20.0 米');
  assert.equal(raceShare(createRace(9.83), 'su').race.gap, '同时冲线');
  assert.equal(raceShare(createRace(9.83), 'split').race.gap, '并肩');
  assert.equal(raceShare(createRace(12), 'split').race.gap, '落后约 13.2 米');
  assert.equal(raceShare(createRace(12), 'bolt').race.gap, '落后约 22.2 米');
});
