import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeItem, paceChoices, paceContent, sizes } from '../js/pace-card.js';

const compose = (available, include = [], quote = '') => paceContent({
  theme: 'track', format: 'portrait', quote, include
}, available);

test('空节奏卡不补假数据，横竖版保持原始分辨率', () => {
  const { best, items } = paceChoices([], [], [], null);
  assert.equal(best.size, 0);
  assert.deepEqual(compose(items, ['pb', 'saved', 'training', 'models', 'event']).items, {});
  assert.deepEqual(sizes.portrait, [1080, 1440]);
  assert.deepEqual(sizes.wide, [1200, 630]);
});

test('按项目取最快成绩，保留计时方式，排除地点、备注和记录 ID', () => {
  const records = [
    { distance: 60, cs: 890, timing: 'hand' },
    { distance: 100, cs: 1280, timing: 'auto' },
    { distance: 100, cs: 1212, timing: 'hand', id: 'hidden', venue: 'hidden' }
  ];
  const sessions = [
    { date: '2026-11-20', distance: 150, cs: 1888, timing: 'hand', sets: 4, note: 'hidden' },
    { date: '2026-11-18', distance: 100, cs: 1311, timing: 'auto', sets: 3 }
  ];
  const { best, items } = paceChoices(records, sessions, [], null);
  assert.equal(best.size, 2);
  const available = { pb: best.get(100), ...items };
  assert.deepEqual(compose(available).items, {});
  assert.deepEqual(compose(available, ['pb']).items, { pb: { distance: 100, cs: 1212, timing: 'hand' } });
  assert.deepEqual(compose(available, ['training']).items, {
    training: { distance: 150, cs: 1888, timing: 'hand', sets: 4 }
  });
  assert.deepEqual(describeItem('pb', best.get(100)), ['100 米 PB · 手计时', '12.12', '秒']);
});

test('收藏与关注分开计数，仅带出勾选项，赛历仅展示名称和举办日', () => {
  const source = [{ kind: '模型', title: 'hidden' }, { kind: '好物' }, { kind: '文章' }];
  const meet = { name: '测试赛', startDate: '2027-05-21', endDate: '2027-05-23' };
  const { items } = paceChoices([], [], source, { ...meet, location: 'hidden' });
  assert.deepEqual(compose(items, ['models']).items, { models: 1 });
  assert.deepEqual(compose(items, ['saved']).items, { saved: 2 });
  assert.deepEqual(compose(items, ['event', 'unknown']).items, { event: meet });
  assert.deepEqual(describeItem('event', meet), ['测试赛', '2027.05.21–23', '']);
});

test('控制符和双向覆盖符不得进入个人短句，限制长度', () => {
  assert.equal(compose({}, [], ' A\u202e\nB ').quote, 'AB');
  assert.equal(compose({}, [], '走'.repeat(25)).quote, '走'.repeat(24));
});
