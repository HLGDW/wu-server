// Race Lab v1. Reuse the verified 4.0 opponent curves without changing classic links.
import { parseRaceTime, boltDistance, suDistance } from '../pages/track-lab.js';

export const VERSION = '1';
export const METHOD = 'monotone-cubic-hermite/v1';
const base = 'https://hlgdw.pages.dev/';
const source = (title, url, kind) => ({ title, url, kind, accessState: 'inherited-v4' });
export const sources = {
  berlin: source('世界田联 · 柏林男子百米决赛', 'https://worldathletics.org/download/competition?filename=AT-100-M-F--1--.RS1.pdf&path=%5Cpdf%5C3658%5C&updatedOn=11%2F09%2F2012+12%3A59%3A40&urlslug=100-metres-Official+Results#page=1', 'official-result'),
  berlinStudy: source('柏林世锦赛生物力学报告 · 表 4', 'https://worldathletics.org/download/downloadnsa?filename=31514203-6724-455e-906c-ef931384c656.pdf&urlslug=biomechanical-analysis-of-the-sprint-and-hurd#page=5', 'study-fit'),
  tokyo: source('世界田联 · 东京男子百米半决赛', 'https://worldathletics.org/download/competition?filename=AT-100-M-sf----.RS6.pdf&path=%5Cpdf%5C7132391%5C&updatedOn=08%2F01%2F2021+10%3A42%3A02&urlslug=100-metres-Official+Results#page=1', 'official-result'),
  tokyoStudy: source('刘嘉伟等 · 《体育科学》2022 年第 2 期，表 3', 'https://tykx.xml-journal.net/cn/article/pdf/preview/10.16469/j.css.202202007.pdf#page=4', 'study-fit')
};
function reference(name, slug, meeting, date, times, positionAt, sourceId) {
  const anchors = times.map((time, i) => {
    const official = i === 0 || i === times.length - 1;
    return {
      distance: i * 100 / (times.length - 1), time,
      tier: official ? 'official-result' : 'study-fit',
      sourceIds: [official ? sourceId : sourceId + 'Study']
    };
  });
  return { name, slug, meeting, date, anchors, positionAt, reaction: times[0], finish: times.at(-1) };
}
export const references = {
  bolt: reference('博尔特', 'usain-bolt', '柏林 · 世锦赛决赛', '2009-08-16',
    [0.146, 2.88, 4.64, 6.31, 7.92, 9.58], boltDistance, 'berlin'),
  su: reference('苏炳添', 'su-bingtian', '东京 · 奥运会半决赛第 3 组', '2021-08-01',
    [0.142, 1.652, 2.738, 3.674, 4.554, 5.416, 6.279, 7.153, 8.047, 8.955, 9.83], suDistance, 'tokyo')
};
const optionalTime = raw => /^\d{1,2}(?:[.,]\d{1,3})?$/.test(raw) ? Number(raw.replace(',', '.')) : NaN;

function invalid(field, message) {
  throw Object.assign(new RangeError(message), { field });
}

function parse(params) {
  if (params.has('v') && params.get('v') !== VERSION) invalid('time', '不支持此模拟版本。');
  if (params.has('d') && params.get('d') !== '100') invalid('time', '目前仅支持 100 米。');
  const vs = params.get('vs') ?? 'bolt';
  if (!['bolt', 'su', 'ghost'].includes(vs)) invalid('vs', '请选择对手。');
  const time = parseRaceTime(params.get('time'));
  if (time == null) invalid('time', '请输入 5.00 至 60.00 秒的成绩，最多两位小数。');
  const ghost = vs === 'ghost' ? parseRaceTime(params.get('ghost')) : null;
  if (vs === 'ghost' && ghost == null) invalid('ghost', '请输入 5.00 至 60.00 秒的历史成绩。');
  const input = params.get('reaction')?.trim();
  const assumed = !input;
  const reaction = assumed ? 0.150 : optionalTime(input);
  if (!(reaction >= 0.080 && reaction <= 0.500)) invalid('reaction', '反应时范围为 0.080 至 0.500 秒，最多三位小数。');
  const splits = [];
  for (const distance of [30, 60, 80]) {
    const key = 's' + distance;
    const raw = params.get(key)?.trim();
    if (!raw) continue;
    const split = optionalTime(raw);
    if (!(split > (splits.at(-1)?.time ?? reaction) && split < time)) {
      invalid(key, distance + ' 米累计时间应晚于上一计时点，早于冲线成绩，最多三位小数。');
    }
    splits.push({ distance, time: split, tier: 'user-input' });
  }
  const query = new URLSearchParams({ v: VERSION, time: time.toFixed(2), vs });
  if (assumed) query.set('assumed', '1');
  else query.set('reaction', reaction.toFixed(3));
  if (ghost != null) query.set('ghost', ghost.toFixed(2));
  for (const anchor of splits) query.set('s' + anchor.distance, anchor.time.toFixed(3));
  return { vs, time, reaction, assumed, ghost, splits, query: query.toString() };
}

// Personal checkpoints need not be evenly spaced. The weighted harmonic derivatives
// keep the interpolant monotone and give identical left and right speeds at a knot.
function measured(anchors) {
  const widths = anchors.slice(1).map((p, i) => p.time - anchors[i].time);
  const slopes = widths.map((h, i) => (anchors[i + 1].distance - anchors[i].distance) / h);
  const speed = anchors.map((_, i) => {
    if (!i) return 0;
    if (i === widths.length) return slopes[i - 1];
    const l = 2 * widths[i] + widths[i - 1], r = widths[i] + 2 * widths[i - 1];
    return (l + r) / (l / slopes[i - 1] + r / slopes[i]);
  });
  return t => {
    if (t <= anchors[0].time) return 0;
    if (t >= anchors.at(-1).time) return 100;
    const i = anchors.findIndex(a => a.time > t) - 1;
    const u = (t - anchors[i].time) / widths[i];
    return anchors[i].distance + (anchors[i + 1].distance - anchors[i].distance) * u * u * (3 - 2 * u)
      + widths[i] * u * (1 - u) * ((1 - u) * speed[i] - u * speed[i + 1]);
  };
}

function scaled(ref, finish, reaction) {
  return t => {
    if (t <= reaction) return 0;
    if (t >= finish) return 100;
    const phase = (t - reaction) / (finish - reaction);
    return ref.positionAt(ref.reaction + phase * (ref.finish - ref.reaction));
  };
}

export function atDistance(runner, distance) {
  const anchor = runner.anchors.find(point => point.distance === distance);
  if (anchor) return anchor;
  let low = runner.reaction, high = runner.finish;
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    if (runner.positionAt(mid) < distance) low = mid;
    else high = mid;
  }
  return { distance, time: high, tier: runner.model ? 'simulation' : 'model-interpolation' };
}

export function compare(params) {
  const input = parse(params);
  const { vs, time, reaction, assumed, ghost, splits, query } = input;
  const ref = references[vs] ?? references.bolt;
  const opponent = ghost == null ? ref : {
    name: '过去的我', meeting: '历史成绩 · 模拟', finish: ghost, reaction: 0.150, model: true,
    anchors: [{ distance: 0, time: 0.150, tier: 'simulation' }, { distance: 100, time: ghost, tier: 'user-input' }],
    positionAt: scaled(ref, ghost, 0.150)
  };
  const anchors = [{ distance: 0, time: reaction, tier: assumed ? 'simulation' : 'user-input' },
    ...splits, { distance: 100, time, tier: 'user-input' }];
  const you = { name: '你', finish: time, reaction, anchors, model: true,
    positionAt: splits.length ? measured(anchors) : scaled(ref, time, reaction) };
  const freeze = Math.min(time, opponent.finish);
  const delta = opponent.finish - time;
  const behind = delta < 0;
  const distance = (behind ? you : opponent).positionAt(freeze);
  const gap = 100 - distance;
  const name = opponent.name;
  const value = !delta ? '同时冲线' : behind ? distance.toFixed(1) + ' m' : '+' + delta.toFixed(2) + ' s';
  const caption = !delta ? '同一时间到达终点' : behind ? name + '冲线时，你跑到' : '你先冲线，领先';
  const summary = !delta ? '你和' + name + '同时冲线' : behind
    ? name + '冲线时，你约在 ' + distance.toFixed(1) + ' 米处，距终点约 ' + gap.toFixed(1) + ' 米'
    : '你领先 ' + delta.toFixed(2) + ' 秒，冲线时' + name + '约在 ' + distance.toFixed(1) + ' 米处';
  const note = '模拟 · ' + (assumed ? '未填反应时，按 0.150 s 假设' : '反应时 ' + reaction.toFixed(3) + ' s')
    + (splits.length ? ' · 自填分段插值' : ' · 按' + ref.name + '节奏估算')
    + (ghost == null ? '' : ' · 历史反应时假设 0.150 s');
  const url = base + '#/race-lab?' + query;
  const card = { title: '第九道 · ' + (ghost == null ? '我与' + name : '与过去的自己'),
    subtitle: '我 ' + time.toFixed(2) + ' s  /  ' + name + ' ' + opponent.finish.toFixed(2) + ' s',
    value, detail: '我 ' + time.toFixed(2) + ' s · ' + name + ' ' + opponent.finish.toFixed(2) + ' s。' + summary,
    note, url };
  return { input, you, opponent, freeze, duration: Math.max(time, opponent.finish), distance, gap, delta, caption, summary, card };
}

export function duelCard(params) {
  try { return compare(params).card; }
  catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
