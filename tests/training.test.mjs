import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validTraining, readTraining, weeklyTraining, seasonTraining, groupKey, parseTraining,
  trainingCSV, importTrainingCSV, fingerprint, TRAINING_LIMIT
} from '../js/training-log.js';
import { buildTrainingWorkbook, buildWorkbook } from '../js/pb-export.js';

const today = '2026-12-31';
const raw = { date: today, event: 'sprint', distance: '100', sets: '3', seconds: '12.34',
  timing: 'hand', wind: '+1.2', note: '' };
const row = { id: 'entry1', date: today, event: 'sprint', distance: 100, sets: 3,
  cs: 1234, timing: 'hand', wind: 1.2, note: '' };

test('训练日使用整数百分秒，保留无风速与实测 0 风速的区别', () => {
  assert.deepEqual(parseTraining(raw, row.id, today), row);
  const parse = values => parseTraining({ ...raw, ...values }, row.id, today);
  assert.equal(parse({ wind: '' }).wind, null);
  assert.equal(parse({ wind: '0' }).wind, 0);
  assert.equal(parse({ wind: '−0.3' }).wind, -.3);
  assert.equal(parse({ seconds: '12,35' }).cs, 1235);
  assert.equal(parse({ date: '2024-02-29' }).date, '2024-02-29');
  for (const bad of [
    { date: '2026-02-29' }, { date: '2027-01-01' }, { event: '__proto__' }, { timing: 'unknown' },
    { distance: '1e2' }, { sets: '2.5' }, { distance: '0' }, { seconds: '0.1' },
    { seconds: '12.342' }, { seconds: '' }, { wind: '2.03' }, { wind: '1x' }, { note: 'a\nb' }
  ]) assert.throws(() => parse(bad));
});

test('训练存储与备份使用同一个校验器，损坏数据不能按空数组处理', () => {
  assert.equal(validTraining([]), true);
  assert.deepEqual(readTraining(JSON.stringify([row])), [row]);
  for (const broken of [null, '{', '{}', 'null', '[{}]']) assert.equal(readTraining(broken), null);
  for (const invalid of [
    [row, row], [{ ...row, id: '<b>' }], [{ ...row, event: 'constructor' }],
    [{ ...row, timing: null }], [{ ...row, note: 'a'.repeat(121) }],
    [{ ...row, cs: 12.34 }], [{ ...row, wind: '1.2' }], [{ ...row, extra: 1 }]
  ]) assert.equal(validTraining(invalid), false);
  const full = Array.from({ length: TRAINING_LIMIT }, (_, i) => ({ ...row, id: 'r-' + i }));
  assert.equal(validTraining(full), true);
  assert.equal(validTraining([...full, row]), false);
});

test('周一到周日跨年统计，组数只乘距离，训练日去重', () => {
  const dates = ['2026-12-27', '2026-12-28', '2026-12-28', '2027-01-03', '2027-01-04'];
  const rows = dates.map((date, i) => ({ ...row, id: 'r-' + i, date }));
  const total = { start: '2026-12-28', end: '2027-01-03', days: 2, meters: 900, sets: 9 };
  assert.deepEqual(weeklyTraining(rows, today), total);
  assert.deepEqual(weeklyTraining(rows, total.start), total);
  assert.deepEqual(weeklyTraining(rows, total.end), total);
});

test('同季同项目同距离同计时方式的每日最快一组参与趋势，风速仅作标注', () => {
  const prior = { ...row, date: '2026-04-10', cs: 1268 };
  const fastest = { ...row, cs: 1232, wind: 2.7 };
  const mixed = [{ timing: 'auto' }, { distance: 60 }, { event: 'test' }, { date: '2025-12-31' }]
    .map(part => ({ ...row, cs: 1150, ...part }));
  const result = seasonTraining([row, fastest, prior, ...mixed], groupKey(row));
  assert.deepEqual(result, { best: fastest, trend: [prior, fastest] });
  assert.deepEqual(seasonTraining([], ''), { best: null, trend: [] });
});

test('CSV 模板兼容中文标头、BOM、引号和逗号，电子表格公式样文本往返不变', () => {
  for (const note of ['含,半角逗号及"引号"', '=1+1', "'+15", '@note', '-5', '＝2', '<b>标签</b>']) {
    const draft = { ...row, note };
    const text = trainingCSV([draft]);
    assert.ok(text.startsWith('\ufeff'));
    if (note.startsWith('=')) assert.ok(text.includes('"\u0027=1+1"'));
    const { added } = importTrainingCSV(text, [], today);
    assert.equal(added.length, 1);
    assert.equal(fingerprint(added[0]), fingerprint(draft));
    assert.equal(validTraining(added), true);
  }
});

test('CSV 整批验证，库内及文件内去重，任一坏行均不修改原数组', () => {
  const existing = [{ ...row, id: 'prior' }];
  const next = { ...row, cs: 1254, note: '第二组' };
  const text = trainingCSV([row, next, next]);
  const result = importTrainingCSV(text, existing, today);
  assert.equal(result.duplicates, 2);
  assert.equal(result.added.length, 1);
  assert.equal(result.added[0].note, '第二组');
  assert.throws(() => importTrainingCSV(text + '"bad,row', existing, today), /第 5 行/);
  assert.throws(() => importTrainingCSV('bad,header', existing, today), /表头/);
  assert.throws(() => importTrainingCSV(trainingCSV([]), existing, today), /只有表头/);
  assert.deepEqual(existing, [{ ...row, id: 'prior' }]);
});

test('训练 Excel 复用原档案工作簿，保留八列，备注写为文本，原七列不变', async () => {
  const xlsx = await buildTrainingWorkbook([{ ...row, note: '=1+1<&' }]).text();
  assert.match(xlsx, /name="训练日"/);
  assert.match(xlsx, /autoFilter ref="A1:H2"/);
  assert.match(xlsx, /<c r="C2" s="1"><v>12.34<\/v>/);
  assert.match(xlsx, /<c r="E2"><v>3<\/v>/);
  assert.match(xlsx, /<c r="H2" t="inlineStr">/);
  assert.match(xlsx, /=1\+1&lt;&amp;/);
  assert.doesNotMatch(xlsx, /<f>/);
  const pb = await buildWorkbook([]).text();
  assert.match(pb, /name="个人成绩"/);
  assert.match(pb, /autoFilter ref="A1:G1"/);
});
