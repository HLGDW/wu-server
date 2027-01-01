// X reference files are editorial overlays. The daily feed and the V2 backup schema stay untouched.
import { storageGet, storageSet } from '../utils.js';
import { day, external, isID } from '../v2/signal/desk.js';

const key = 'hlgdw_x_signal_follow';
const followId = /^(?:company|person|model|trace):[a-z0-9][a-z0-9._-]{0,119}$/;
export function followed() {
  try {
    const values = JSON.parse(storageGet(key,'[]'));
    return new Set(Array.isArray(values) ? values.filter(id => typeof id === 'string' && followId.test(id)) : []);
  } catch { return new Set(); }
}

export function toggleSubscription(id) {
  if (!followId.test(id)) return false;
  const ids = followed();
  if (ids.has(id)) ids.delete(id);
  else if (ids.size < 500) ids.add(id);
  else return false;
  if (!storageSet(key,JSON.stringify([...ids]))) return false;
  window.dispatchEvent(new Event('hlgdw-x-follow'));
  return true;
}

const present = value => typeof value === 'string' && Boolean(value.trim());
const validators = {
  companies: v => present(v.name) && Array.isArray(v.aliases) && v.aliases.every(present) && external(v.url),
  people: v => present(v.name) && isID(v.company) && Array.isArray(v.statements) && v.statements.length &&
    v.statements.every(s => s && isID(s.id) && present(s.title) && day(s.date) && external(s.url)),
  concepts: v => [v.term,v.english,v.oneLiner,v.whyItMatters].every(present) && external(v.source?.url) &&
    Array.isArray(v.relatedTraceIds) && v.relatedTraceIds.every(isID),
  models: v => present(v.name) && isID(v.company) && day(v.date) && external(v.url),
  links: v => ['people','models','companies','concepts'].every(k => Array.isArray(v[k]) && v[k].every(isID)),
  calendar: v => present(v.name) && day(v.date) && day(v.end) && v.end >= v.date && external(v.url),
  history: v => day(v.date) && ['aa','arena'].includes(v.board) && isID(v.method) &&
    /^[a-f0-9]{40}$/.test(v.sourceCommit) && external(v.sourceUrl) &&
    Array.isArray(v.models) && v.models.length === 20 &&
    v.models.every((m,i) => present(m?.name) && isID(m.id) && m.rank === i + 1) && new Set(v.models.map(m => m.id)).size === 20
};
async function fetchOne(name, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal.aborted) cancel();
  signal.addEventListener('abort',cancel,{once:true});
  const timer = setTimeout(cancel,5000);
  try {
    const url = name === 'history' ? '/data/x/rankings/history.json' : `/data/x/signal/${name}.json`;
    const response = await fetch(url,{signal:controller.signal,cache:'no-cache'});
    if (!response.ok) throw new Error(name);
    const value = await response.json();
    const items = name === 'history' ? value?.snapshots : value;
    if (!Array.isArray(items) || !items.every(v => v && (name === 'history' || isID(v.id)) && validators[name](v)))
      throw new Error(name);
    return items;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort',cancel);
  }
}

export async function readArchive(mode,signal) {
  const names = ({
    history:['history'], calendar:['calendar'], pulse:['links','companies','models'],
    people:['people','companies','concepts','links','models'], insights:['concepts'],
    timeline:['links','companies','models'], radar:[]
  })[mode] || ['people','companies','models','links','concepts'];
  const archive = {people:[],companies:[],models:[],links:[],concepts:[],history:[],calendar:[],failed:[]};
  await Promise.all(names.map(async name => {
    try { archive[name] = await fetchOne(name,signal); }
    catch { archive.failed.push(name); }
  }));
  return archive;
}

// Never infer a statement or personal endorsement from a company mention.
export function associations(item, archive) {
  const explicit = archive.links?.find(link => link.id === item.id);
  const columns = ['people','companies','models','concepts'];
  const result = Object.fromEntries(columns.map(k => [k,[...(explicit?.[k] || [])]]));
  if (explicit?.traceId) result.traceId = explicit.traceId;
  const text = [item.title,item.title_zh,item.source?.name,...(item.tags || [])].join(' ').toLowerCase();
  for (const c of archive.companies || []) {
    if (!result.companies.includes(c.id) && c.aliases.some(word => {
      const term = String(word).toLowerCase();
      if (!term) return false;
      if (/^[a-z0-9]+$/.test(term)) return new RegExp(`\\b${term}\\b`).test(text);
      return text.includes(term);
    })) result.companies.push(c.id);
  }
  for (const m of archive.models || []) {
    if (!result.models.includes(m.id) && (m.itemId === item.id ||
        (present(m.name) && text.includes(m.name.toLowerCase())))) result.models.push(m.id);
  }
  return result;
}

export function intersects(link, selected) {
  return [['people','person'],['companies','company'],['models','model']].some(([k,type]) =>
    link?.[k]?.some(id => selected.has(type + ':' + id))) || Boolean(link?.traceId && selected.has('trace:' + link.traceId));
}

export function statements(people) {
  return people.flatMap(person => person.statements.map(s => ({...s,person})))
    .sort((a,b) => b.date.localeCompare(a.date));
}
