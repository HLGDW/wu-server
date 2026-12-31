// 离线重放。只解析 JSON 和比对文本，不联网、不执行模型输出。
import { readFile, stat } from 'node:fs/promises';
import { tasks, checkAnswer } from '../../js/data/real-test-tasks.js';
import { digest, isEntry, questions, requireThat, runKeys, schema, validatePublished, validateTasks } from './validate.mjs';

export function evaluate(dataset) {
  schema(dataset, 'snapshots runs', '输入字段');
  const { snapshots, runs } = dataset;
  requireThat(Array.isArray(snapshots) && snapshots.length > 0 && Array.isArray(runs), '不能导入空记录');
  const lines = runs.map(record => {
    schema(record, runKeys + ' snapshotId status output', '原始运行字段');
    const { status, output, ...meta } = record;
    requireThat(status === 'success' && typeof output === 'string' && output.trim() && output.length <= 16384,
      '缺失、超长或调用失败的回答不得作为错误答案参与计分');
    const task = tasks.find(t => t.id === meta.taskId);
    requireThat(task, '未知题目');
    return { ...meta, autoScore: Number(checkAnswer(task, output)), outputHash: digest(output) };
  });
  validatePublished(snapshots, lines);
  return { snapshots, runs: lines };
}

export async function readBatch(path) {
  const file = await stat(path);
  requireThat(file.isFile() && file.size <= 16 * 1024 * 1024, '只接收 16 MiB 内的 JSON 文件');
  let batch;
  try {
    batch = JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('无法解析输入文件，检查 JSON 格式及编码。');
  }
  return evaluate(batch);
}

export function summarize({ snapshots, runs }) {
  return snapshots.map(s => {
    const own = runs.filter(r => r.snapshotId === s.id);
    const total = key => own.reduce((sum, r) => sum + r[key], 0);
    return {
      snapshotId: s.id, n: own.length, correct: total('autoScore'),
      meanLatencyMs: total('latencyMs') / own.length,
      costUSD: own.some(r => r.costUSD === null) ? null : total('costUSD')
    };
  });
}

if (isEntry(import.meta.url)) {
  validateTasks();
  const [argument, extra] = process.argv.slice(2);
  requireThat(argument && !extra, '使用 --prompts 或提供一份原始 JSON');
  const data = argument === '--prompts' ? questions : summarize(await readBatch(argument));
  console.log(JSON.stringify(data, null, 2));
}
