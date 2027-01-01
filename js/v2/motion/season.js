// 全部是比赛地日历日。无已公布的枪时，绝不按午夜推算发枪倒计时。
// V1 六站保留原始英文名和日期，供原有 iCalendar 导出器生成同一 UID。
import { CALENDAR_2027 } from '../../data/calendar.js';

const diamond = 'https://www.diamondleague.com/calendar/';
const asia = 'https://asianathletics.com/calendar/';
const reviewed = '2027-01-01';
const diamondStops = [
  ['rome', '05-27', '罗马', '意大利', 'Europe/Rome'],
  ['rabat', '05-30', '拉巴特', '摩洛哥', 'Africa/Casablanca'],
  ['oslo', '06-03', '奥斯陆', '挪威', 'Europe/Oslo'],
  ['stockholm', '06-06', '斯德哥尔摩', '瑞典', 'Europe/Stockholm'],
  ['paris', '06-25', '巴黎', '法国', 'Europe/Paris'],
  ['eugene', '07-03', '尤金', '美国', 'America/Los_Angeles'],
  ['monaco', '07-09', '摩纳哥', '摩纳哥', 'Europe/Monaco'],
  ['lausanne', '07-13', '洛桑', '瑞士', 'Europe/Zurich'],
  ['silesia', '08-15', '西里西亚', '波兰', 'Europe/Warsaw'],
  ['brussels', '08-20', '布鲁塞尔', '比利时', 'Europe/Brussels']
].map(([slug, date, city, country, zone]) => ({
  slug: slug + '-diamond-league-2027', series: 'dl', name: '钻石联赛' + city + '站',
  englishName: slug[0].toUpperCase() + slug.slice(1) + ' Diamond League',
  startDate: '2027-' + date, endDate: '2027-' + date, zone, source: diamond,
  location: city === country ? city : city + '，' + country,
  highlightNote: '钻石联赛分站，参赛名单与项目安排见主办方公告。'
}));

// Asian Athletics (AAA)，每项只记录公开日期、地点和指向独立赛历的链接。
const championships = [
  [61, 'nomi', '03-21', '03-21', '亚洲半程马拉松竞走锦标赛', 'Asian 21.097 km Race Walking Championships', '能美，日本', 'Asia/Tokyo'],
  [62, 'new-clark', '04-08', '04-11', '亚洲 U18 田径锦标赛', '7th Asian U18 Athletics Championships', '新克拉克城，菲律宾', 'Asia/Manila'],
  [63, 'xiamen', '05-28', '06-02', '亚洲田径锦标赛', '27th Asian Athletics Championships', '厦门，中国', 'Asia/Shanghai'],
  [65, 'chongqing', '07-03', '07-04', '亚洲跳跃锦标赛', '2nd Asian Jumps Championships', '重庆，中国', 'Asia/Shanghai'],
  [64, 'chandigarh', '08-12', '08-13', '亚洲接力锦标赛', '3rd Asian Relays Championships', '昌迪加尔，印度', 'Asia/Kolkata'],
  [66, 'mokpo', '08-20', '08-21', '亚洲投掷锦标赛', 'Asian Throwing Championships', '木浦，韩国', 'Asia/Seoul']
].map(([id, slug, start, end, name, englishName, location, zone]) => ({
  name, englishName, location, zone, series: 'asia', slug: slug + '-asia-2027',
  startDate: '2027-' + start, endDate: '2027-' + end, source: asia + id,
  highlightNote: '赛历来源为 Asian Athletics（亚洲田径协会），分项时间以主办方公告为准。'
}));

// 原始英文名也是旧日历的 UID 来源。不要用可编辑的中文标题或顺序生成链接。
export const beijingSlug = 'world-athletics-championships-beijing-2027';
const legacySlugs = new Map([
  ['Doha Diamond League', 'doha-diamond-league-2027'],
  ['Shanghai/Keqiao Diamond League', 'shanghai-keqiao-diamond-league-2027'],
  ['Xiamen Diamond League', 'xiamen-diamond-league-2027'],
  ['London Diamond League', 'london-diamond-league-2027'],
  ['Diamond League Final Zurich', 'diamond-league-final-zurich-2027'],
  ['World Athletics Championships Beijing 27', beijingSlug]
]);
const originals = CALENDAR_2027.filter(row => legacySlugs.has(row.englishName)).map(row => ({
  ...row, legacy: true, slug: legacySlugs.get(row.englishName),
  series: legacySlugs.get(row.englishName) === beijingSlug ? 'world' : 'dl'
}));
export const seriesLabels = { dl: '钻石联赛', asia: '亚洲赛事', world: '世界锦标赛' };
export const season = [...originals, ...diamondStops, ...championships].map(row => ({
  ...row,
  verifiedAt: row.series === 'world' ? '2026-12-31' : reviewed,
  sourceName: row.series === 'asia' ? '亚洲田径协会 · AAA' : row.series === 'world' ? '世界田联' : '钻石联赛',
  source: row.series === 'dl' ? diamond : row.source
})).sort((a, b) => a.startDate.localeCompare(b.startDate));

export const eventLink = row => row.legacy ? '#/meets/' + row.slug : '#/track/calendar?meet=' + row.slug;

export function dateInZone(zone, now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function matchDates(events, { series = '', month = '', day = '', query = '' } = {}) {
  const q = query.trim().toLowerCase().replace(/\s+/g, '');
  return events.filter(row => (!series || row.series === series) &&
    (!month || (row.startDate.slice(0, 7) <= month && row.endDate.slice(0, 7) >= month)) &&
    (!day || row.startDate <= day && row.endDate >= day) &&
    (!q || [row.name, row.englishName, row.location].join('').replace(/\s+/g, '').toLowerCase().includes(q)));
}
