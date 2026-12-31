// Only compare complete, versioned samples. Never turn an unknown measurement into zero.
export const base = '#/ai/real-test';
export const perPage = 6;
const sortKeys = ['auto', 'latency', 'cost'];
const clean = (value, allowed) => allowed.includes(value) ? value : '';

export function parseFilters(params, domains, samples, tasks) {
  const domain = clean(params.get('domain'), domains);
  const model = clean(params.get('model'), samples.map(m => m.id));
  const sort = clean(params.get('sort'), sortKeys) || 'auto';
  const list = domain ? tasks.filter(t => t.domain === domain) : tasks;
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const page = Number(params.get('page'));
  return { domain, model, sort, list, pages, page: Number.isInteger(page) && page >= 1 && page <= pages ? page : 1 };
}

export function filterURL({ domain, model, sort, page }) {
  const query = new URLSearchParams();
  if (domain) query.set('domain', domain);
  if (model) query.set('model', model);
  if (sort && sort !== 'auto') query.set('sort', sort);
  if (page > 1) query.set('page', page);
  return base + (query.size ? '?' + query : '');
}

const metric = value => Number.isFinite(value) && value >= 0;
const average = (lines, key) => lines.length && lines.every(r => metric(r[key]))
  ? lines.reduce((sum, r) => sum + r[key], 0) / lines.length : null;
const validRun = row => (row.autoScore === 0 || row.autoScore === 1) &&
  (row.costUSD == null || metric(row.costUSD)) && (row.latencyMs == null || metric(row.latencyMs)) &&
  typeof row.outputHash === 'string' && row.outputHash.length > 0;

// Accept exactly one complete set of repeated trials per question, in arbitrary input order.
export function completeSamples(snapshots, runs, tasks, n = 3) {
  if (!tasks.length || !Number.isInteger(n) || n < 1) return [];
  return snapshots.flatMap(snapshot => {
    const lines = runs.filter(r => r.snapshotId === snapshot.id);
    if (!snapshot.id || lines.length !== n * tasks.length || !lines.every(validRun)) return [];
    const byTask = new Map(tasks.map(task => [
      task.id, lines.filter(line => line.taskId === task.id).sort((a, b) => a.run - b.run)
    ]));
    if ([...byTask.values()].some(row => row.length !== n || row.some((r, i) => r.run !== i + 1))) return [];
    return [{ ...snapshot, byTask }];
  });
}

export function scoreRows(samples, { model, sort, list }) {
  return samples.filter(m => !model || model === m.id).map(m => {
    const runs = list.flatMap(t => m.byTask.get(t.id));
    return { ...m, auto: average(runs, 'autoScore'), latency: average(runs, 'latencyMs'), cost: average(runs, 'costUSD') };
  }).sort((a, b) => sort === 'auto'
    ? b.auto - a.auto : (a[sort] ?? Infinity) - (b[sort] ?? Infinity));
}

export function aim(domain) {
  if (/文档|中文|材料/.test(domain)) return 'long';
  if (/DSP|MATLAB|田径|体育|信号/.test(domain)) return 'math';
  return 'code';
}

export function answerPair(task, random = Math.random) {
  const pair = [...task.choices];
  return random() < .5 ? pair : pair.reverse();
}

export function cardLink(template, title, value, detail, note) {
  const fields = new URLSearchParams({ title, value, detail, note });
  return '#/studio/' + template + '?' + fields;
}
