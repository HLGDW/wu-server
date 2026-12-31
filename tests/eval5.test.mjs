import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { tasks, checkAnswer, domains } from '../js/data/real-test-tasks.js';
import { snapshots, runs } from '../js/data/real-test-results.js';
import { reviews } from '../js/data/real-test-editorial.js';
import { validatePublished, digest, questions, harnessVersion } from '../scripts/real-test/validate.mjs';
import { evaluate, summarize } from '../scripts/real-test/run.mjs';
import { merge, render } from '../scripts/real-test/publish.mjs';

const bank = new Map(tasks.map(t => [t.id, t]));
test('封版题库、评分、人工点评分别校验，公开模块可确定性再生成', async () => {
  assert.equal(validatePublished(snapshots, runs, reviews), true);
  assert.equal(domains.length, 6);
  assert.equal(bank.size, 12);
  for (const task of tasks) {
    assert.notEqual(task.choices[0].feedback, task.choices[1].feedback);
    assert.equal(checkAnswer(task, task.answer), true);
    assert.equal(checkAnswer(task, task.answer + ',0'), false);
  }
  const published = await readFile(new URL('../js/data/real-test-results.js', import.meta.url), 'utf8');
  assert.equal(published.replace(/\r\n/g, '\n'), render({ snapshots, runs }));
});

test('独立推演四拍回绕、拼接、复位、时序、FFT 与滤波结果', () => {
  let c = 14, q = 0, prev = 0;
  const trace = [1, 0, 1, 1].map(en => {
    if (en) [c, q] = [(c + 3) % 16, c];
    return q;
  });
  const x = 0b10110010;
  const bus = (x & 7) << 5 | (x >> 5) << 2 | (((x >> 4) ^ (x >> 3)) & 1) << 1 | Number((x & 7) !== 7);
  const pulse = [...'1101110'].map((d, i) => {
    const next = i === 4 ? 0 : +d;
    const value = next && !prev ? 1 : 0;
    prev = next;
    return value;
  });
  const clocks = 80e6 * 0.0025;
  const slack = [3800, 4100].map(delay => (5000 - 380 - 550 - 210 - delay) / 1000);
  const freq = 3200 - 2250;
  const signal = [2, -1, 0, 3];
  const filtered = signal.map((_, i) => [1, -2, 1].reduce((n, b, j) => n + b * (signal[i - j] ?? 0), 0));
  const expected = [
    trace.join(','), bus.toString(2).padStart(8, '0'), pulse.join(''),
    [clocks - 1, Math.ceil(Math.log2(clocks))].join(','), slack.join(','),
    [freq, freq / (3200 / 64) + 1].join(','), filtered.join(','),
    '0,1,6', '4,5,6,7', '1010', String((10500 - 8340) - (10570 - 8490)),
    [[7,10104],[3,10101],[5,null],[8,10101],[2,10099]].filter(a => a[1] != null)
      .sort((a,b) => a[1] - b[1]).map(a => a[0]).join(',')
  ];
  assert.deepEqual(tasks.map(t => t.answer), expected);
});

test('答案支持全角和多种分隔符，拒绝空值、评语、指数、浮点舍入和前导零丢失', () => {
  const setup = bank.get('rt-fpga-02');
  for (const sample of [' 0.060 , −0.24 ', '.06 -0.240', '０．０６，－０．２４', '+0.06、-0.24']) {
    assert.ok(checkAnswer(setup, sample));
  }
  for (const sample of ['', null, 1, '0.06,,−0.24', '0.06,-0.24ns', '6e-2,-0.24', '0.0600000000000000001,-0.24']) {
    assert.equal(checkAnswer(setup, sample), false);
  }
  assert.ok(checkAnswer(tasks[1], '0101 0111'));
  assert.equal(checkAnswer(tasks[1], '1010111'), false);
});

// 测试用匿名记录在内存中构造，永不执行写入命令。
function batch(size = 1) {
  const snapshots = Array.from({ length: size }, (_, i) => ({
    id: 'sample-' + i, name: 'Sample', version: 'v0', provider: 'Local', modelId: 'demo/' + i,
    runDate: '2024-01-01', harnessVersion, priceSource: null, priceDate: null,
    params: { temperature: 0, topP: 1, maxTokens: 128 }
  }));
  const runs = snapshots.flatMap(({ id }) => questions.flatMap(({ taskId, promptHash }) =>
    [1, 2, 3].map(run => ({
      snapshotId: id, taskId, run, status: 'success', promptHash, output: bank.get(taskId).answer,
      runAt: '2024-01-01T02:12:00Z', latencyMs: 10, ttftMs: null, inputTokens: null, outputTokens: null,
      costUSD: null, costBasis: null
    }))));
  return { snapshots, runs };
}

test('离线重算对错和摘要，原文不写入公开模块，缺失费用不按零计入', () => {
  const raw = batch(5);
  raw.runs[0].output = 'ordinary incorrect answer';
  const result = evaluate(raw);
  assert.equal(result.runs[0].outputHash, digest(raw.runs[0].output));
  assert.ok(!render(result).includes(raw.runs[0].output));
  assert.equal(result.runs[0].autoScore, 0);
  assert.deepEqual(summarize(result)[0], { snapshotId: 'sample-0', n: 36, correct: 35, meanLatencyMs: 10, costUSD: null });
  assert.equal(merge({ snapshots: [], runs: [] }, result).runs.length, 180);
  assert.throws(() => merge(result, result), /重复/);
  assert.throws(() => merge({ snapshots: [], runs: [] }, evaluate(batch(4))), /五个/);
});

test('拦截缺测、重复、失败、来源不明的费用、未知字段、时延冲突、题面漂移与日期异常', () => {
  for (const mutate of [
    b => b.runs.pop(), b => { b.runs[1].run = 1; }, b => { b.runs[0].status = 'timeout'; },
    b => { b.runs[0].costUSD = 0; b.runs[0].costBasis = 'billed'; },
    b => { b.snapshots[0].editorNote = 'invalid'; }, b => { b.runs[0].raterA = 4; },
    b => { b.runs[0].ttftMs = 11; }, b => { b.runs[0].promptHash = '0'.repeat(64); },
    b => { b.runs[0].runAt = '2099-01-01T01:00:00Z'; }, b => { b.runs[0].output = ''; }
  ]) {
    const bad = batch();
    mutate(bad);
    assert.throws(() => evaluate(bad), /校验失败/);
  }
});

test('费用需有日期和来源，未评分不能公布人工评价', () => {
  const raw = batch();
  Object.assign(raw.snapshots[0], { priceSource: 'https://example.org/cost', priceDate: '2024-01-01' });
  raw.runs.forEach(r => Object.assign(r, { costUSD: 0.125, costBasis: 'estimated' }));
  const result = evaluate(raw);
  assert.equal(summarize(result)[0].costUSD, 4.5);
  const item = { snapshotId: 'sample-0', taskId: tasks[0].id, raterA: null, raterB: null, editorNote: '校验', publish: true };
  assert.throws(() => validatePublished(result.snapshots, result.runs, [item]), /人工复核/);
  assert.ok(validatePublished(result.snapshots, result.runs, [{ ...item, raterA: 4 }]));
});
