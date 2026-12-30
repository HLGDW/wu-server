import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reactionStats } from '../js/reaction.js';

test('反应统计保留空值，支持单次、奇偶轮和重复成绩', () => {
  assert.deepEqual(reactionStats([]), { count: 0, best: null, median: null });
  assert.deepEqual(reactionStats([200]), { count: 1, best: 200, median: 200 });
  const rounds = [330, 199, 200, 333];
  assert.deepEqual(reactionStats(rounds), { count: 4, best: 199, median: 265 });
  assert.deepEqual(rounds, [330, 199, 200, 333]);
  assert.deepEqual(reactionStats([200, 200, 350]), { count: 3, best: 200, median: 200 });
});

test('只计算最近十轮，先截取再排序，中位数到整毫秒', () => {
  const rounds = [12, 3, 250, 240, 245, 244, 231, 246, 248, 259, 233, 220];
  assert.deepEqual(reactionStats(rounds), { count: 10, best: 220, median: 245 });
});
