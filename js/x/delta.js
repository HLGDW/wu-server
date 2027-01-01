// SPACE keeps public TRACE positions and X follows separate from every V2 key.
import {storageGet, storageSet} from '../utils.js';
import {traceRoute} from './trace-links.js';
import {associations, followed} from './signal-data.js';
import {modelId, validateRanks} from '../ranks.js';
import {following} from '../v2/personal.js';
import {season, eventLink} from '../v2/motion/season.js';

const PINS = 'hlgdw_x_frames', FOLLOW = 'hlgdw_x_signal_follow', DELTA = 'hlgdw_x_delta';
const get = (key, fallback) => {
  try { return JSON.parse(storageGet(key, 'null')) ?? fallback; }
  catch { return fallback; }
};
const put = (key, value) => storageSet(key, JSON.stringify(value));
const isFollow = value => typeof value === 'string' && /^(?:person|company|model|trace):[a-z0-9][a-z0-9._-]{0,119}$/.test(value);
export function followsX() {
  return [...followed()];
}
// Reconstruct from the same public allow-list as share links. No page query,
// visitor identifier, custom field or view=share flag travels with a pin.
export function framePath(url) {
  const m = typeof url === 'string' && /^#\/trace\/(paris|deepseek)\?([^#]+)$/.exec(url);
  if (!m) return '';
  const p = new URLSearchParams(m[2]);
  return traceRoute({id:m[1], at:p.get('at'), compare:p.get('compare')?.split(',')}).split('&view=')[0];
}
const validPin = row => row && typeof row.url === 'string' && row.url && framePath(row.url) === row.url &&
  typeof row.title === 'string' && row.title.length > 0 && row.title.length <= 160;
export function frames() {
  const values = get(PINS, []);
  return Array.isArray(values) ? values.filter(validPin) : [];
}
export function hasFrame(url) {
  const path = framePath(url);
  return frames().some(r => r.url === path);
}
export function toggleFrame(url, title) {
  url = framePath(url);
  if (!url) return 'failed';
  const rows = frames(), remaining = rows.filter(r => r.url !== url);
  if (remaining.length < rows.length) return put(PINS, remaining) ? 'removed' : 'failed';
  const pin = {url, title:String(title || '').trim().slice(0, 160)};
  return validPin(pin) && rows.length < 200 && put(PINS, [pin, ...rows]) ? 'saved' : 'failed';
}
export function backupX() {
  return {format:'hlgdw-x-1', frames:frames(), follows:followsX()};
}
export function importX(value) {
  if (value?.format !== 'hlgdw-x-1' || !Array.isArray(value.frames) || value.frames.length > 200 ||
    !value.frames.every(validPin) || !Array.isArray(value.follows) || value.follows.length > 500 ||
    !value.follows.every(isFollow)) throw new Error('请选择有效的 HLGDW X 关注与钉帧备份。');
  const before = backupX();
  const pins = new Map([...value.frames, ...before.frames].map(({url,title}) => [url,{url,title}]));
  const follows = [...new Set([...before.follows, ...value.follows])];
  if (pins.size > 200 || follows.length > 500) throw new Error('合并后超出本机容量，未导入。');
  if (!put(PINS,[...pins.values()])) throw new Error('浏览器无法保存钉帧。');
  if (!put(FOLLOW,follows)) {
    put(PINS,before.frames);
    throw new Error('浏览器无法保存关注。');
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('hlgdw-x-follow'));
}

export const desks = {ai:'关注动态', ranks:'双榜排名', track:'赛历与讨论', trace:'专题证据'};
const cleanId = id => typeof id === 'string' && /^[a-z0-9._-]{1,180}$/i.test(id);
const day = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const label = value => typeof value === 'string' && value.trim() && value.length <= 360;
// Show all TRACE corrections until the reader limits alerts to chosen topics.
const active = (item, follows) => !item.tags || item.tags.some(key => follows.has(key)) ||
  item.desk === 'trace' && ![...follows].some(tag=>tag.startsWith('trace:'));
const interests = () => new Set([...followsX(), ...following().map(t => 'topic:' + t)]);
const validNotice = r => r && label(r.key) && label(r.title) && Object.hasOwn(desks,r.desk) &&
  typeof r.url === 'string' && /^#\/(?:ai|track|meets|trace)(?:[/?][a-z0-9._/?&=,-]+)?$/i.test(r.url) &&
  (!r.tags || Array.isArray(r.tags) && r.tags.every(t => typeof t === 'string'));
function stored() {
  const data = get(DELTA,{});
  return {
    checked: Number.isFinite(data.checked) ? data.checked : 0,
    sources: data.sources && typeof data.sources === 'object' ? data.sources : {},
    pending: Array.isArray(data.pending) ? data.pending.filter(validNotice) : []
  };
}
const files = {
  daily:'v2/daily/latest', links:'x/signal/links', people:'x/signal/people', ranks:'llm-top20',
  companies:'x/signal/companies', models:'x/signal/models',
  track:'x/track/discussions', trace:'x/traces/index'
};
const categories = {daily:'快讯', links:'关联索引', people:'人物', ranks:'榜单', track:'讨论', trace:'专题', calendar:'赛历'};
// Each feed has an independent baseline. A stale snapshot, outage or damaged
// feed must never produce a false departure, nor erase a valid prior version.
export function compareDelta(before, input, follows, now = Date.now()) {
  const sources = {...before.sources}, notices = [], failed = [];
  function scan(key, rows, revision = '') {
    const prior = sources[key];
    if (!rows?.length || !rows.every(row => cleanId(row.id) && validNotice({...row,key:key + ':' + row.id})) ||
        new Set(rows.map(r=>r.id)).size !== rows.length || (revision && prior?.revision > revision)) {
      failed.push(categories[key]);
      return;
    }
    const last = new Map(Array.isArray(prior?.rows) ? prior.rows.filter(Array.isArray) : []);
    const next = new Map(rows.map(r => [r.id,r.version || 1]));
    if (last.size) {
      for (const {id,version=1,...entry} of rows) {
        if (last.get(id) !== version && active(entry, follows)) notices.push({key:key+':'+id, ...entry});
      }
    }
    // A story can remain in the next edition or reappear a few days later.
    if (key === 'daily') for (const [id,v] of last) if (next.size < 500 && !next.has(id)) next.set(id,v);
    sources[key] = {revision, rows:[...next]};
  }
  const daily = input.daily;
  const hasIndex = Array.isArray(input.links) && input.links.every(r=>cleanId(r?.id) &&
    ['people','companies','models','concepts'].every(k=>Array.isArray(r[k]))) &&
    Array.isArray(input.companies) && input.companies.every(c => Array.isArray(c?.aliases)) &&
    Array.isArray(input.models) && input.models.every(m => typeof m?.name === 'string');
  if (hasIndex && day(daily?.date) && Array.isArray(daily.items)) {
    scan('daily',daily.items.filter(x => x?.desk === 'ai').map(x => {
      const rel = associations({...x,tags:Array.isArray(x.tags)?x.tags:[]},input);
      const tags = [x.topic,x.category,x.source?.name,...(Array.isArray(x.tags) ? x.tags : [])].filter(Boolean).map(t=>'topic:'+t);
      for (const [kind,ids] of [['company',rel.companies],['model',rel.models],['person',rel.people]]) {
        if (Array.isArray(ids)) tags.push(...ids.filter(cleanId).map(id=>kind+':'+id));
      }
      if (cleanId(rel.traceId)) tags.push('trace:'+rel.traceId);
      return {id:x.id, desk:'ai', title:x.title_zh || x.title, tags, url:'#/ai/item/'+x.id+'?date='+daily.date};
    }),daily.date);
  } else failed.push(!hasIndex ? categories.links : categories.daily);
  scan('people', Array.isArray(input.people) && input.people.flatMap(p =>
    cleanId(p?.id) && Array.isArray(p.statements) ? p.statements.map(s => ({
      id:p.id+'-'+s?.id, desk:'ai', title:s?.title && p.name+' · '+s.title,
      tags:['person:'+p.id,'company:'+p.company], url:'#/ai/people?person='+p.id, version:s?.date+'|'+s?.title
    })) : []));
  scan('track',Array.isArray(input.track?.items) && input.track.items.map(t=>({
    id:t?.id, desk:'track', title:t?.title, version:t?.date+'|'+t?.title, url:'#/track/discussions?topic='+t?.id
  })),input.track?.revision);
  scan('calendar',(input.calendar || season).map(e => ({
    id:e.slug, desk:'track', title:e.startDate+' · '+e.name, version:[e.startDate,e.endDate,e.location,e.zone].join('|'),
    url:eventLink(e)
  })));
  scan('trace',Array.isArray(input.trace) && input.trace.map(t=>({
    id:t?.id, desk:'trace', title:t?.title, version:t?.revision, tags:['trace:'+t?.id],
    url:'#/trace/'+t?.id+'?at='+t?.latestFrameId
  })));
  const board = input.ranks, current = {date:board?.updatedAt};
  for (const key of ['aa','arena']) {
    const entries = board?.boards?.[key]?.models;
    current[key] = Array.isArray(entries) ? entries.map((m,i)=>m?.rank===i+1 ? modelId(m) : null) : [];
  }
  const prior = sources.ranks;
  if (validateRanks([current]) && (!prior || prior.date <= current.date)) {
    if (validateRanks([prior])) for (const key of ['aa','arena']) {
      for (const id of new Set([...current[key],...prior[key]])) {
        const old = prior[key].indexOf(id)+1, rank = current[key].indexOf(id)+1;
        if (rank === old) continue;
        const title = rank ? board.boards[key].models[rank-1].name || id : id;
        const change = !rank ? '移出前 20' : !old ? '新入榜 #'+rank : '#'+old+' → #'+rank;
        notices.push({key:key+':'+id, desk:'ranks', title:(key==='aa'?'AA':'Arena')+' · '+title+' · '+change, url:'#/ai/'+key});
      }
    }
    sources.ranks = current;
  } else failed.push(categories.ranks);
  const fresh = new Set(notices.map(n=>n.key));
  const pending = [...notices,...before.pending.filter(r=> !fresh.has(r.key) && active(r,follows))].filter(validNotice).slice(0,160);
  return {sources, checked:!failed.length ? now : before.checked, pending, failed};
}

let pendingCheck, failed = [], writable = true;
export function radar() {
  const {pending, checked} = stored();
  const follows = interests();
  return {pending:pending.filter(r=>active(r,follows)), checked, failed, writable, busy:!!pendingCheck};
}
function notify() {
  if (typeof document === 'undefined') return;
  const pill = document.getElementById('xDelta');
  if (pill) {
    const n = radar().pending.length;
    pill.hidden = !n;
    pill.textContent = n ? '+' + n + ' 更新' : '';
    pill.setAttribute('aria-label', '变更雷达，'+n+' 条未读更新');
  }
  window.dispatchEvent(new Event('hlgdw-x-delta'));
}
export function markSeen(key) {
  const data = stored();
  data.pending = key ? data.pending.filter(r=>r.key !== key) : [];
  writable = put(DELTA,data);
  notify();
  return writable;
}
async function fetchSource([key,path]) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),4500);
  try {
    const res = await fetch('/data/'+path+'.json',{signal:controller.signal, priority:'low'});
    if (res.ok) return [key, await res.json()];
  } catch { /* Report only the unavailable source, never replace its snapshot. */ }
  finally { clearTimeout(timer); }
  return [key,null];
}
export function refreshDelta() {
  if (pendingCheck) return pendingCheck;
  pendingCheck = Promise.all(Object.entries(files).map(fetchSource)).then(entries => {
    const next = compareDelta(stored(),Object.fromEntries(entries),interests());
    failed = next.failed;
    writable = put(DELTA,{sources:next.sources,checked:next.checked,pending:next.pending});
  }).catch(()=>{ failed = ['本轮数据']; }).finally(()=>{
    pendingCheck = null;
    notify();
  });
  notify();
  return pendingCheck;
}
export function initDelta() {
  window.addEventListener('storage',e=>{
    if (!e.key || [DELTA,FOLLOW,'hlgdw25:current:topics'].includes(e.key)) notify();
  });
  window.addEventListener('hlgdw-x-follow',notify);
  window.addEventListener('online',refreshDelta);
  refreshDelta();
}
