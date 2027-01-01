// Raw 10 m results use hundredths. Keep the two independent optical readings for the finish.
const clamp = (value, max) => Math.min(max, Math.max(0, value));
export const distanceLabel = metres => Number(metres.toFixed(1)) + 'm';
export const distances = Array.from({length: 11}, (_, i) => i * 10);

export function readDistance(value, fallback = 90) {
  return /^\d{1,3}(?:\.\d)?m$/.test(value) && parseFloat(value) <= 100 ? parseFloat(value) : fallback;
}
export function readRunners(athletes, value) {
  const valid = new Set(athletes.map(a => a.id));
  const ids = [...new Set((value || '').split(',').filter(id => valid.has(id)))].slice(0, 3);
  return ids.length > 1 ? ids : athletes.slice(0, 2).map(a => a.id);
}
export function seconds(a, index) {
  if (index === 0) return 0;
  if (index === 10 && a.finishMs != null) return a.finishMs / 1000;
  return a.times[index - 1];
}
export function at(a, metres) {
  const index = Math.floor(metres / 10);
  if (metres % 10 === 0) return seconds(a, index);
  const start = index === 0 ? a.rt : seconds(a, index);
  return start + (seconds(a, index + 1) - start) * (metres % 10 / 10);
}

// The clock follows the first athlete to each mark, including the first reaction interval.
export function distanceAt(athletes, elapsed) {
  const lead = Math.min(...athletes.map(a => a.rt));
  if (elapsed <= lead) return 0;
  const crosses = athletes.map(a => {
    if (elapsed <= a.rt) return 0;
    for (let i = 1; i <= 10; i++) {
      const prev = i === 1 ? a.rt : seconds(a, i - 1);
      const next = seconds(a, i);
      if (elapsed <= next) return 10 * (i - 1 + (elapsed - prev) / (next - prev));
    }
    return 100;
  });
  return Math.round(clamp(Math.max(...crosses), 100) * 10) / 10;
}

export function standings(athletes, metres) {
  const official = metres > 0 && metres % 10 === 0;
  const rows = athletes.map(a => ({
    athlete:a, time: metres === 0 ? a.rt : at(a, metres),
    rank: official ? a.ranks[metres / 10 - 1] : null
  }));
  // Only sort by measured rank at official marks. Several rounded times match, and some ranks are shared.
  if (official) rows.sort((a, b) => a.rank - b.rank || a.athlete.lane - b.athlete.lane);
  else rows.sort((a, b) => a.time - b.time || a.athlete.lane - b.athlete.lane);
  return rows.map((entry, i) => ({
    ...entry, gap: Math.max(0, entry.time - rows[0].time),
    rank: official ? entry.rank : metres === 0 ? null : rows.findIndex(other => Math.abs(other.time - entry.time) < 1e-8) + 1,
    index:i
  }));
}
export function series(athletes, athlete, kind) {
  return distances.slice(1).map((_, index) => {
    const t = seconds(athlete, index + 1);
    return kind === 'speed' ? 10 / (t - seconds(athlete, index)) :
      (t - Math.min(...athletes.map(a => seconds(a, index + 1)))) * 1000;
  });
}
const text = value => typeof value === 'string' && value.trim().length > 0;
const iso = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) &&
  new Date(value).toISOString().slice(0,10) === value;
const secure = value => text(value) && /^https:\/\/[^\s]+$/i.test(value);
const basic = (data,id) => data?.id === id && text(data.title) && text(data.latestFrameId) &&
  Number.isInteger(data.revision) && data.revision > 0 && iso(data.verifiedAt);

export function validRace(data) {
  const a = data?.athletes;
  return basic(data,'paris') && secure(data.source) && secure(data.results) && iso(data.date) &&
    Number.isFinite(data.wind) && Array.isArray(a) && a.length === 8 &&
    a.every(row => row && /^[a-z][a-z-]+$/.test(row.id) && text(row.name) && text(row.english) &&
      /^[A-Z]{3}$/.test(row.country) && Number.isInteger(row.lane) && row.lane >= 2 && row.lane <= 9 &&
      Number.isFinite(row.rt) && row.rt > 0 && row.rt < 1 &&
      Array.isArray(row.times) && row.times.length === 10 && Array.isArray(row.ranks) && row.ranks.length === 10 &&
      row.times.every((t,i) => Number.isFinite(t) && t > (row.times[i-1] || row.rt)) &&
      row.ranks.every(n => Number.isInteger(n) && n > 0 && n <= 8) &&
      (row.finishMs === null || Number.isInteger(row.finishMs) && row.finishMs > row.times[8] * 1000 &&
        Math.ceil(row.finishMs / 10) === Math.round(row.times[9] * 100))) &&
    new Set(a.map(r => r.id)).size === 8 && new Set(a.map(r => r.lane)).size === 8 &&
    a.some(r=>r.id === 'lyles' && r.finishMs === 9784) && a.some(r=>r.id === 'thompson' && r.finishMs === 9789);
}

export function validStudy(data) {
  return basic(data,'deepseek') && Array.isArray(data.stages) && data.stages.length === 3 &&
    data.stages.every(s=>text(s?.name) && Number.isInteger(s.hours) && s.hours > 0 && s.cost === s.hours * 2) &&
    data.stages.reduce((n,s)=>n+s.cost,0) === 5576000 &&
    Array.isArray(data.frames) && data.frames.length >= 2 &&
    data.frames.every(f=>f && /^[a-z][a-z0-9-]*$/.test(f.id) && (iso(f.date) || f.date === null) &&
      ['red','orange','gold','teal','blue'].includes(f.channel) &&
      [f.badge,f.headline,f.summary,f.claim,f.evidence].every(text) &&
      Array.isArray(f.terms) && f.terms.every(text) &&
      Array.isArray(f.sources) && f.sources.length && f.sources.every(s=>text(s?.name) && iso(s.date) && secure(s.url))) &&
    new Set(data.frames.map(f=>f.id)).size === data.frames.length &&
    data.frames.some(f=>f.id === 'paper') && data.frames.some(f=>f.id === data.latestFrameId);
}
