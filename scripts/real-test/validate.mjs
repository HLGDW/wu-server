import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { tasks, checkAnswer } from '../../js/data/real-test-tasks.js';
import { methodology, reviews } from '../../js/data/real-test-editorial.js';
import { snapshots, runs } from '../../js/data/real-test-results.js';

export const harnessVersion = '0.1.0';
export const digest = text => createHash('sha256').update(text).digest('hex');
export const questions = tasks.map(({ id, promptVersion, prompt, format }) => {
  const input = prompt + '\n\n只输出答案，不写单位或解释。格式为' + format + '。';
  return { taskId: id, promptVersion, input, promptHash: digest(input) };
});
export const isEntry = url => process.argv[1] && pathToFileURL(process.argv[1]).href === url;
export function requireThat(ok, label) {
  if (!ok) throw new Error('REAL TEST 校验失败 · ' + label);
}
export function schema(row, fields, label) {
  const names = fields.split(' ');
  requireThat(row && typeof row === 'object' && !Array.isArray(row) &&
    Object.keys(row).length === names.length && names.every(name => Object.hasOwn(row, name)), label);
}
const validDate = day => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
  Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day) &&
  day <= new Date(Date.now() + 28800000).toISOString().slice(0, 10);
const number = n => Number.isFinite(n) && n >= 0;
const count = n => n === null || (number(n) && Number.isSafeInteger(n));
const safe = s => typeof s === 'string' && s.trim() === s && s.length > 0 && s.length <= 100 &&
  !/[<>\p{C}@]|(?:bearer |sk-|gh[pousr]_|AIza|AKIA|api[-_]?key|cookie|token=)/iu.test(s);
const validPrice = source => {
  if (!safe(source) || !URL.canParse(source)) return false;
  const u = new URL(source);
  return u.protocol === 'https:' && !u.search && !u.hash && !u.username && !u.password;
};

export function validateTasks() {
  const quotas = { verilog: 3, 'digital-fpga': 2, 'dsp-matlab': 2, android: 1, 'zh-longdoc': 2, 'sports-frontend': 2 };
  requireThat(tasks.length === 12 && new Set(tasks.map(t => t.id)).size === 12 && methodology.sampleSize === 3, '题数或重复次数');
  for (const [domain, n] of Object.entries(quotas)) {
    requireThat(tasks.filter(t => t.domainId === domain).length === n, '题目配额');
  }
  for (const task of tasks) {
    requireThat(task.promptVersion === 'v0.1.0' && task.title && task.rubric && task.format &&
      task.choices.length === 2 && task.choices.filter(c => c.correct).length === 1 &&
      task.choices.every(c => c.text && c.feedback) && checkAnswer(task, task.answer), '题库内容');
  }
  const core = tasks.map(({ id, prompt, format, answer }) => [id, prompt, format, answer]);
  requireThat(digest(JSON.stringify(core)) === '181a20b2cc6ddb87f3a124a3da2dfb69be2712fb8ec23b48a732b8408f1c1246',
    'v0.1 题目已封版，修改题面须先升版');
}

function validateSnapshot(s) {
  schema(s, 'id modelId name version provider runDate params harnessVersion priceSource priceDate', '快照字段');
  requireThat([s.id, s.modelId, s.name, s.version, s.provider].every(safe) &&
    /^[a-z0-9][a-z0-9-]{0,79}$/.test(s.id) && validDate(s.runDate) &&
    s.harnessVersion === harnessVersion, '快照标识、日期或版本');
  schema(s.params, 'temperature topP maxTokens', '参数字段');
  const { temperature, topP, maxTokens } = s.params;
  requireThat((temperature === null || (number(temperature) && temperature <= 2)) &&
    (topP === null || (number(topP) && topP <= 1)) &&
    Number.isSafeInteger(maxTokens) && maxTokens > 0, '模型参数');
  requireThat(s.priceSource === null && s.priceDate === null ||
    validPrice(s.priceSource) && validDate(s.priceDate) && s.priceDate <= s.runDate, '价格来源与核验日');
}

export const runKeys = 'taskId run promptHash runAt latencyMs ttftMs inputTokens outputTokens costUSD costBasis';
function validateRun(run, snapshot) {
  schema(run, runKeys + ' snapshotId autoScore outputHash', '运行字段');
  const q = questions.find(t => t.taskId === run.taskId);
  requireThat(q && q.promptHash === run.promptHash && [1, 2, 3].includes(run.run), '题面摘要或运行序号');
  requireThat((run.autoScore === 0 || run.autoScore === 1) &&
    typeof run.outputHash === 'string' && /^[0-9a-f]{64}$/.test(run.outputHash), '自动分或原始输出摘要');
  requireThat(typeof run.runAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?(?:Z|[+-]\d\d:\d\d)$/.test(run.runAt) &&
    Date.parse(run.runAt) <= Date.now() && new Date(Date.parse(run.runAt) + 28800000).toISOString().slice(0, 10) === snapshot.runDate,
    '运行时刻须匹配快照日期（北京时间）');
  requireThat(number(run.latencyMs) && (run.ttftMs === null || number(run.ttftMs) && run.ttftMs <= run.latencyMs) &&
    count(run.inputTokens) && count(run.outputTokens), '延迟与用量');
  requireThat(run.costUSD === null && run.costBasis === null ||
    number(run.costUSD) && ['billed', 'estimated'].includes(run.costBasis) && snapshot.priceSource, '费用及依据');
}

export function validatePublished(models, lines, editorial = []) {
  validateTasks();
  requireThat(Array.isArray(models) && Array.isArray(lines) && Array.isArray(editorial), '数据分区');
  const ids = new Map();
  for (const snapshot of models) {
    validateSnapshot(snapshot);
    requireThat(!ids.has(snapshot.id), '快照标识重复');
    ids.set(snapshot.id, snapshot);
  }
  const seen = new Set();
  for (const line of lines) {
    requireThat(ids.has(line?.snapshotId), '快照不存在');
    validateRun(line, ids.get(line.snapshotId));
    const key = [line.snapshotId, line.taskId, line.run].join('/');
    requireThat(!seen.has(key), '重复运行');
    seen.add(key);
  }
  requireThat(seen.size === models.length * tasks.length * methodology.sampleSize, '每模型每题必须完整运行三次');
  const reviewed = new Set();
  for (const item of editorial) {
    schema(item, 'taskId snapshotId raterA raterB editorNote publish', '独立点评字段');
    const key = item.snapshotId + '/' + item.taskId;
    const ratings = [item.raterA, item.raterB];
    requireThat(!reviewed.has(key) && seen.has(key + '/1') && safe(item.editorNote) &&
      ratings.every(r => r === null || Number.isInteger(r) && r >= 0 && r <= 4) &&
      typeof item.publish === 'boolean' && (!item.publish || ratings.some(r => r !== null)), '人工复核');
    reviewed.add(key);
  }
  return true;
}

if (isEntry(import.meta.url)) {
  validatePublished(snapshots, runs, reviews);
  console.log('REAL TEST · 12 题 / 6 领域 · 已发布快照 ' + snapshots.length + ' · 有效记录 ' + runs.length);
}
