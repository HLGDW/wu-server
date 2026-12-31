import test from 'node:test';
import assert from 'node:assert/strict';
import { modeParams, addRep, restClock } from '../js/pages/track-mode.js';
import { validTraining, TRAINING_LIMIT, weeklyTraining, trainingCSV, importTrainingCSV } from '../js/training-log.js';

const today = '2026-12-31';
const sprint = { event:'sprint', timing:'hand', distance:'100', seconds:'12,48' };

test('跑道模式默认快记，赛场视图可直达，非法 view 不进入渲染', () => {
  const mode = query => modeParams(new URLSearchParams(query));
  assert.deepEqual(mode(''), { tab:'log', meet:'' });
  assert.equal(mode('view=__proto__').tab, 'log');
  assert.equal(mode('view=calendar').tab, 'calendar');
  assert.equal(mode('meet=doha').tab, 'calendar');
  assert.deepEqual(mode('view=results&meet=beijing'), { tab:'results', meet:'beijing' });
});

test('同日同成绩的独立组次可分别导出和恢复，训练日统计一致', () => {
  const first = addRep('[]', sprint, 'rep1', today);
  const second = addRep(JSON.stringify(first.rows), sprint, 'rep2', today);
  assert.equal(second.row.cs, 1248);
  assert.equal(second.row.timing, 'hand');
  assert.equal(second.row.wind, null);
  assert.notEqual(first.row.note, second.row.note);
  assert.ok(validTraining(second.rows));
  assert.equal(weeklyTraining(second.rows, today).meters, 200);
  const imported = importTrainingCSV(trainingCSV(second.rows), [], today);
  assert.equal(imported.duplicates, 0);
  assert.equal(imported.added.length, 2);
});

test('不覆盖损坏档案，不接收非法数值、重复 ID 和超量记录', () => {
  assert.throws(() => addRep('{', sprint, 'rep', today));
  for (const data of [{ seconds:'' }, { seconds:'1e1' }, { seconds:'4.99' }, { distance:'0' }, { event:'x' }]) {
    assert.throws(() => addRep('[]', { ...sprint, ...data }, 'rep', today));
  }
  const first = addRep('[]', sprint, 'rep', today);
  assert.throws(() => addRep(JSON.stringify(first.rows), sprint, 'rep', today));
  const full = Array.from({length:TRAINING_LIMIT}, (_,i) => ({ ...first.row, id:'rep-' + i }));
  assert.throws(() => addRep(JSON.stringify(full), sprint, 'new', today), /已满/);
});

test('计时器显示剩余完整秒数，后台唤醒后到期显示零', () => {
  assert.equal(restClock(90000), '01:30');
  assert.equal(restClock(60001), '01:01');
  assert.equal(restClock(1), '00:01');
  assert.equal(restClock(0), '00:00');
  assert.equal(restClock(-5000), '00:00');
});
