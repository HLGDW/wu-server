// Only the published edition is available to the browser. Drafts stay outside the site.
import { day } from './signal/desk.js';
import { trackBrief } from './motion/brief.js';

export const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
export function cstDay(now = Date.now()) {
  return new Date(Number(now) + 8 * 3600000).toISOString().slice(0, 10);
}
async function read(file, signal) {
  const cancel = new AbortController();
  const stop = () => cancel.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop, {once: true});
  const timer = setTimeout(stop, 8500);
  try {
    const response = await fetch('/data/v2/daily/' + file + '.json', {signal: cancel.signal, cache:'no-cache'});
    if (!response.ok) throw new Error('未取得这一期');
    return await response.json();
  } catch {
    if (signal?.aborted) throw new DOMException('已离开页面', 'AbortError');
    throw new Error('暂时无法读取日刊，请检查网络后重试。');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}
export async function getDays(signal) {
  const {days} = await read('index', signal);
  if (!Array.isArray(days)) throw new Error('日刊目录暂不可用');
  return days.filter(x => x && day(x.date)).sort((a,b) => b.date.localeCompare(a.date));
}
export function cleanItems(items) {
  const ids = new Set(), urls = new Set();
  return items.filter(item => {
    if (!item || typeof item.title !== 'string' || !item.title.trim() ||
        typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,180}$/.test(item.id) || ids.has(item.id) ||
        !['ai','track','journal'].includes(item.desk) ||
        (item.status && !['published', 'corrected'].includes(item.status)) ||
        typeof item.source?.name !== "string" || !item.source.name.trim() || !Array.isArray(item.tags) ||
        (item.href && !/^#\/[a-zA-Z0-9_/?=&.:%-]+$/.test(item.href))) return false;
    let key;
    try {
      const url = new URL(item.url);
      if (url.protocol !== 'https:' || url.username || url.password) return false;
      key = url.href.replace(/\/$/, '');
    } catch { return false; }
    if (urls.has(key) && item.kind !== 'event') return false;
    ids.add(item.id);
    urls.add(key);
    return true;
  });
}
export async function getFeed(signal, date = 'latest') {
  if (date !== 'latest' && (!day(date) || !(await getDays(signal)).some(day => day.date === date)))
    throw new Error('没有收录这一天的版次');
  const data = await read(date, signal);
  if (!data || !day(data.date) || !Array.isArray(data.items) ||
      (date !== 'latest' && date !== data.date)) throw new Error('这期日刊暂时无法打开');
  const items = [...data.items, ...trackBrief(data.date)];
  if (date === 'latest') {
    const {AI_NEWS} = await import('../ai-desk.js');
    for (const row of AI_NEWS) {
      if (row.date > data.date) continue;
      items.push({id:'ai-legacy-' + row.id, title:row.title, summary:row.summary,
        desk:'ai', published_at:row.date, confidence:'archive', url:row.sourceUrl,
        source:{name:row.sourceName,url:row.sourceUrl}, tags:[...new Set([row.category, ...(row.tags || [])])], category:row.category,
        last_verified:row.verifiedAt, kind:'archive'});
    }
  }
  items.push({id:'journal-001', desk:'journal', title:'9.58 之后', kind:'story',
    summary:'从柏林的第一个二十米，读懂一场百米的速度变化。',
    url:'https://hlgdw.pages.dev/#/journal/features/bolt-958',href:'#/journal/features/bolt-958',
    source:{name:'HLGDW 期刊',url:'https://hlgdw.pages.dev/#/journal/issues/001'},
    confidence:'opinion', tags:['百米','柏林'], published_at:''});
  return {...data, items:cleanItems(items)};
}
export function itemLink(item, date) {
  return item.href || '#/ai/item/' + encodeURIComponent(item.id) +
    (dayPattern.test(date) && item.kind !== 'archive' ? '?date=' + date : '');
}
