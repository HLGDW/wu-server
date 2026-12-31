// 发布仅追加已审阅的完整批次。只写指定的 JS 模块，不接受目标路径参数。
import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { snapshots, runs } from '../../js/data/real-test-results.js';
import { reviews } from '../../js/data/real-test-editorial.js';
import { isEntry, requireThat, validatePublished } from './validate.mjs';
import { readBatch } from './run.mjs';

const destination = new URL('../../js/data/real-test-results.js', import.meta.url);
export function merge(current, incoming) {
  requireThat(incoming.snapshots.length > 0, '不得空写');
  const all = {
    snapshots: [...current.snapshots, ...incoming.snapshots],
    runs: [...current.runs, ...incoming.runs]
  };
  validatePublished(all.snapshots, all.runs, reviews);
  requireThat(new Set(all.snapshots.map(s => s.modelId)).size >= 5, '公开实测至少覆盖五个模型');
  return all;
}
export function render({ snapshots, runs }) {
  return '// 只有通过离线校验、经人工核实的三次运行快照才会写入此处。\n' +
    'export const snapshots = ' + JSON.stringify(snapshots, null, 2) + ';\n' +
    'export const runs = ' + JSON.stringify(runs, null, 2) + ';\n';
}

if (isEntry(import.meta.url)) {
  const [option, source, extra] = process.argv.slice(2);
  requireThat(option === '--reviewed' && source && !extra, '仅可使用 --reviewed 和已核实记录的路径');
  const batch = await readBatch(source);
  const previous = { snapshots, runs };
  const next = merge(previous, batch);
  const lock = new URL('./real-test-results.js.tmp', destination);
  await writeFile(lock, render(next), { flag: 'wx' });
  try {
    const prior = (await readFile(destination, 'utf8')).replace(/\r\n/g, '\n');
    requireThat(prior === render(previous), '原快照已被修改，停止写入');
    await rename(lock, destination);
  } catch (error) {
    await unlink(lock);
    throw error;
  }
  console.log('追加快照 ' + batch.snapshots.length + '，通过校验的运行记录共 ' + next.runs.length);
}
