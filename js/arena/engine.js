import { defaultProfile, getProfile } from './data.js';
import { raceLink } from './storage.js';

function invalid(field, message) {
  throw Object.assign(new RangeError(message), { field });
}
function parse(raw, digits = 3) {
  const text = String(raw ?? '').trim().replace(',', '.');
  const valid = digits === 2 ? /^\d{1,2}(?:\.\d{1,2})?$/ : /^\d{1,2}(?:\.\d{1,3})?$/;
  return valid.test(text) ? Math.round(Number(text) * 10 ** digits) : NaN;
}
export function parseRace(params) {
  const unique = key => {
    if (params.getAll(key).length > 1) invalid(key, '同一参数出现多次，请检查链接。');
    return params.get(key)?.trim();
  };
  if (params.has('vs') || (params.has('v') && unique('v') !== '2')) invalid('perf', '请选择第五道参照，旧版链接请到第九道打开。');
  const ids = (unique('perf') ?? defaultProfile).split(',');
  if (!ids.every(getProfile) || ids.length > 2 || ids[0] === ids[1]) invalid('perf', '请选择一个有效参照，两个参照不能相同。');
  const [perfId, extraId] = ids;
  const timeCs = parse(unique('time'), 2);
  if (!(timeCs >= 500 && timeCs <= 6000)) invalid('time', '请输入 5.00 至 60.00 秒的成绩，最多两位小数。');
  const ghost = unique('ghost');
  const ghostCs = ghost ? parse(ghost, 2) : null;
  if (ghost && !(ghostCs >= 500 && ghostCs <= 6000)) invalid('ghost', '请输入 5.00 至 60.00 秒的历史成绩，最多两位小数。');
  if (ghost && extraId) invalid('ghost', '对比过去的自己时，请清除第二参照。');
  const rt = unique('reaction'), reactionMs = rt ? parse(rt) : null;
  if (rt && !(reactionMs >= 80 && reactionMs <= 500)) invalid('reaction', '反应时范围为 0.080 至 0.500 秒，最多三位小数。');
  const splits = {};
  let previous = reactionMs ?? 150;
  for (const d of [30, 60, 80]) {
    const key = 's' + d, part = unique(key);
    if (!part) continue;
    const ms = parse(part);
    if (!(ms > previous && ms < timeCs * 10)) invalid(key, d + ' 米累计时间应晚于上一计时点，早于冲线，最多三位小数。');
    previous = splits[key] = ms;
  }
  const row = { perfId, timeCs, reactionMs, splits, ghostCs, from: unique('from') === 'chrono' ? 'chrono' : null };
  const link = raceLink(extraId ? { ...row, perfId: ids.join(',') } : row);
  return { row, extraId, link };
}

// Weighted harmonic derivatives keep velocity continuous and distance monotone.
function curve(anchors) {
  const widths = anchors.slice(1).map((p, i) => p.time - anchors[i].time);
  const slopes = widths.map((dt, i) => (anchors[i + 1].distance - anchors[i].distance) / dt);
  const speeds = anchors.map((_, i) => {
    if (!i) return 0;
    if (i === widths.length) return slopes[i - 1];
    const left = 2 * widths[i] + widths[i - 1], right = widths[i] + 2 * widths[i - 1];
    return (left + right) / (left / slopes[i - 1] + right / slopes[i]);
  });
  return t => {
    if (t <= anchors[0].time) return 0;
    if (t >= anchors.at(-1).time) return 100;
    const i = anchors.findIndex(p => p.time > t) - 1;
    const u = (t - anchors[i].time) / widths[i];
    return anchors[i].distance + (anchors[i + 1].distance - anchors[i].distance) * u * u * (3 - 2 * u)
      + widths[i] * u * (1 - u) * ((1 - u) * speeds[i] - u * speeds[i + 1]);
  };
}
function reference(id) {
  const ref = getProfile(id);
  return { ...ref, positionAt: curve(ref.anchors) };
}
function personal(name, timeCs, reactionMs, splits, reference) {
  const finish = timeCs / 100, reaction = (reactionMs ?? 150) / 1000;
  const anchors = [
    { distance: 0, time: reaction, kind: reactionMs == null ? 'assumed' : 'user' },
    ...Object.entries(splits).map(([key, ms]) => ({ distance: +key.slice(1), time: ms / 1000, kind: 'user' })),
    { distance: 100, time: finish, kind: 'user' }
  ];
  const positionAt = anchors.length > 2 ? curve(anchors) : t => {
    if (t <= reaction) return 0;
    if (t >= finish) return 100;
    const phase = (t - reaction) / (finish - reaction);
    return reference.positionAt(reference.reaction + phase * (reference.finish - reference.reaction));
  };
  return { name, finish, reaction, anchors, positionAt };
}
export function atDistance(runner, distance) {
  const point = runner.anchors.find(p => p.distance === distance);
  if (point) return point;
  let low = runner.reaction, high = runner.finish;
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    if (runner.positionAt(mid) < distance) low = mid;
    else high = mid;
  }
  return { distance, time: high, kind: 'model' };
}
export function simulate({ row, extraId, link }, relay) {
  const ref = reference(row.perfId);
  const you = personal(relay?.current || '我', row.timeCs, row.reactionMs, row.splits, ref);
  const opponent = row.ghostCs == null ? ref : personal(relay?.previous || '过去的我', row.ghostCs, relay?.rt, {}, ref);
  const extra = extraId ? reference(extraId) : null;
  const freeze = Math.min(you.finish, opponent.finish);
  const duration = Math.max(you.finish, opponent.finish, extra?.finish || 0);
  const deltaCs = Math.round(opponent.finish * 100) - row.timeCs;
  const gap = 100 - (deltaCs < 0 ? you : opponent).positionAt(freeze);
  const value = !deltaCs ? '同时冲线' : deltaCs < 0 ? (100 - gap).toFixed(1) + ' m' : '+' + (deltaCs / 100).toFixed(2) + ' s';
  const caption = !deltaCs ? '冲线判定' : deltaCs < 0 ? opponent.name + '冲线时，' + you.name + '跑到' : you.name + '先冲线，领先';
  const summary = !deltaCs ? '两道同时到达终点。' : deltaCs < 0
    ? `距终点约 ${gap.toFixed(1)} 米，完赛用时相差 ${(-deltaCs / 100).toFixed(2)} 秒。`
    : `此时${opponent.name}约在 ${(100 - gap).toFixed(1)} 米处，距终点约 ${gap.toFixed(1)} 米。`;
  const note = '模拟 · ' + (row.reactionMs == null ? '反应时假设 0.150 秒' : '反应时 ' + you.reaction.toFixed(3) + ' 秒')
    + (you.anchors.length > 2 ? ' · 自填分段插值' : ' · 按' + ref.name + '节奏估算')
    + (row.ghostCs == null ? '' : relay?.rt != null ? ' · 上一棒反应时自填' : ' · 对手反应时假设 0.150 秒');
  return { row, link, ref, you, opponent, extra, freeze, duration, deltaCs, gap, value, caption, summary, note };
}
export function relayRace(chain) {
  const prev = chain.e.at(-2), current = chain.e.at(-1);
  const row = { perfId: chain.r, timeCs: current[1], reactionMs: current[2] ?? null, ghostCs: prev?.[1] ?? null, splits: {}, from: null };
  return simulate({ row }, { current: '第 ' + (chain.o + chain.e.length) + ' 棒', previous: '上一棒', rt: prev?.[2] });
}
export function studioLink(result, baton = false) {
  const { you, opponent, caption, value, summary, note } = result;
  const row = person => person.name + '|' + person.finish.toFixed(2) + ' s';
  const params = new URLSearchParams({
    title: baton ? '接力模拟 · ' + you.name : '第五道 · 我和' + opponent.name,
    value, detail: caption + ' ' + value + '。' + summary, note, rows: [row(you), row(opponent)].join(';')
  });
  return '#/studio/templates/duel?' + params;
}
