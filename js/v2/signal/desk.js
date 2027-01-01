// Source data remains plain text. Do not infer confirmation or corroboration from engagement.
export const statusNames = Object.freeze({
  official: '官方发布', confirmed: '已确认', reported: '媒体报道', community: '社区讨论',
  opinion: '观点', unconfirmed: '未证实', estimated: '估算', academic: '预印本', archive: '资料存档'
});
export const deskNames = Object.freeze({ ai: 'AI', track: '田径', journal: '期刊' });
export const isID = id => typeof id === 'string' && /^[a-z0-9][a-z0-9._-]{0,179}$/i.test(id);
const str = x => typeof x === 'string' ? x.trim() : '';
const number = x => Number.isSafeInteger(x) && x >= 0 ? x : null;

export function external(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value)) return '';
  try {
    const url = new URL(value);
    return url.username || url.password || !url.hostname ? '' : url.href;
  } catch { return ''; }
}

export function day(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return '';
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? value : '';
}

// Display actual source time in China Standard Time. Day-only archives have no invented midnight.
export function stamp(value) {
  if (day(value)) return value;
  if (typeof value !== 'string' || !day(value.slice(0, 10)) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)$/i.test(value)) return '';
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms + 28800000).toISOString().slice(0, 16).replace('T', ' ') : '';
}
export const today = (now = Date.now()) => new Date(now + 28800000).toISOString().slice(0, 10);

function references(item) {
  const url = external(item.url) || external(item.source?.url);
  if (!url) return [];
  const sources = [{ ...item.source, url }, ...(Array.isArray(item.sources) ? item.sources : [])];
  const urls = new Set();
  return sources.flatMap(source => {
    const link = external(source?.url);
    if (!link || urls.has(link)) return [];
    urls.add(link);
    return [{ name: str(source.name) || new URL(link).hostname, url: link, type: str(source.type),
      note: str(source.note), published: stamp(source.published_at) }];
  });
}

export function normalize(item) {
  if (!isID(item?.id) || !Object.hasOwn(deskNames, item.desk) ||
      (item.status && !['published', 'corrected', 'link_dead'].includes(item.status))) return null;
  const title = str(item.title_zh) || str(item.title);
  const refs = references(item);
  const clock = stamp(item.published_at);
  if (!refs.length || !title || (!clock && (item.desk === 'ai' || item.published_at))) return null;
  const source = refs[0];
  const discussion = item.confidence === 'community' || source.type === 'community' || item.kind === 'discussion';
  let status = Object.hasOwn(statusNames, item.confidence) ? item.confidence : 'archive';
  if (discussion) status = 'community';
  else if (source.name.toLowerCase() === 'arxiv') status = 'academic';
  else if (status === 'confirmed' && refs.length < 2) status = 'unconfirmed';
  const tags = [...new Set((Array.isArray(item.tags) ? item.tags : []).map(str).filter(Boolean))];
  const category = str(item.category) || tags[0] || deskNames[item.desk];
  const history = [...(Array.isArray(item.history) ? item.history : []),
    ...(Array.isArray(item.corrections) ? item.corrections.map(c => ({ ...c, action: 'correction' })) : [])]
    .filter(row => row && typeof row === 'object');
  const corrected = !!item.corrected_at || item.status === 'corrected' ||
    history.some(row => ['correction','correct','corrected','更正'].includes(row.action));
  const topic = str(item.topic) || str(item.vendor) || (discussion && tags.length ? tags[0] : source.name);
  return { ...item, title, original: str(item.title) !== title ? str(item.title) : '',
    summary: str(item.summary), refs, source, tags, category, topic, history, corrected, discussion, status, unavailable: !!item.source_unavailable_at || item.status === 'link_dead',
    clock, day: clock.slice(0, 10), snapshot: stamp(item.snapshot_at),
    score: number(item.score), comments: number(item.comments), cluster: str(item.cluster_id) || item.id };
}

export function stories(items) {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).map(normalize).filter(item => {
    if (!item || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  }).sort((a,b) => b.clock.localeCompare(a.clock));
}

export function distinct(rows) {
  const ids = new Set(), urls = new Set();
  return rows.filter(row => {
    if (ids.has(row.cluster) || urls.has(row.source.url)) return false;
    ids.add(row.cluster);
    urls.add(row.source.url);
    return true;
  });
}

export const canLead = item => !item.discussion && !item.unavailable &&
  ['reported','confirmed','official'].includes(item.status) && item.kind !== 'archive' && !item.id.startsWith('ai-legacy-');

export function pulse(rows) {
  // Only compare figures from one discussion platform. Never add HN scores to other networks.
  const threads = distinct(rows.filter(row => row.discussion));
  const ranked = threads.filter(row => row.source.name === 'Hacker News' && row.snapshot && row.comments != null);
  ranked.sort((a,b) => b.comments - a.comments || b.clock.localeCompare(a.clock));
  const selected = new Set(ranked);
  return { ranked: ranked.length, rows: [...ranked, ...threads.filter(row => !selected.has(row))] };
}

export function filterRows(rows, state) {
  const terms = (state.q || '').trim().toLowerCase().split(/\s+/);
  return rows.filter(item => {
    if (state.desk && item.desk !== state.desk) return false;
    if (state.status && (state.status === 'corrected' ? !item.corrected : state.status !== item.status)) return false;
    if (state.category && state.category !== item.category) return false;
    if (state.when && !item.day.startsWith(state.when)) return false;
    if (state.source && !item.refs.some(ref => ref.name === state.source)) return false;
    if (state.tag && !item.tags.includes(state.tag)) return false;
    const search = [item.title, item.original, item.summary, item.category, item.topic, ...item.tags,
      ...item.refs.map(ref => ref.name)].join(' ').toLowerCase();
    return terms.every(term => search.includes(term));
  });
}
