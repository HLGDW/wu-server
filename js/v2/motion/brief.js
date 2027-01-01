import { beijingSlug, dateInZone, eventLink, season } from './season.js';

// 只记录来源的发稿日。赛事日用单独的 event_date，不能借未来日期把旧稿排到前面。
const selected = [
  ['yan-rising-star', '严子怡当选世界田联年度女子希望之星',
    '在厦门投出 71.74 米后，她又在名古屋投出 70.46 米，拿下亚运会女子标枪冠军。',
    '2026-12-01', 'https://www.sport.gov.cn/n20001280/n20745751/c30203266/content.html',
    '#/athletes/yan-ziyi', ['女子标枪', '严子怡']],
  ['beijing-timetable', '北京世锦赛百米决赛分两晚进行',
    '2027 年 9 月 11 日晚是男子决赛，12 日晚是女子决赛。13 日还将决出首枚世锦赛混合 4 × 100 米接力金牌。',
    '2026-11-16', 'https://www.sport.gov.cn/n20001280/n20067662/n20067613/c30168372/content.html',
    '#/meets/' + beijingSlug, ['北京世锦赛', '百米']],
  ['chen-asian-games', '陈妤颉 11.06 秒改写亚运会百米纪录',
    '名古屋女子百米决赛，陈妤颉把原赛会纪录提高了 0.09 秒。',
    '2026-09-26', 'https://www.sport.gov.cn/n4/n30039867/n30039910/c30074822/content.html',
    '#/news/chen-yujie-1106', ['女子百米', '陈妤颉']]
].map(([slug, title, summary, published_at, url, href, tags]) => ({
  id: 'track-' + slug, title, summary, published_at, url, href, tags,
  desk: 'track', kind: 'news', confidence: 'reported',
  source: { name: '中国体育报 · 国家体育总局', url }
}));

const announcement = row => row.series === 'dl'
  ? 'https://shanghai.diamondleague.com/date-announced-for-2027-shanghai-diamond-league/'
  : row.source;

export function trackBrief(date = dateInZone('Asia/Shanghai')) {
  const upcoming = season.filter(row => row.endDate >= date).slice(0, 2).map(row => ({
    id: 'track-' + row.slug, desk: 'track', kind: 'event', event_date: row.startDate,
    title: row.name + ' · ' + row.startDate.slice(5).replace('-', ' 月 ') + ' 日',
    summary: row.location + ' · ' + row.startDate + (row.startDate === row.endDate ? '' : ' 至 ' + row.endDate) + '（当地日期）',
    href: eventLink(row), confidence: 'official', url: announcement(row),
    published_at: row.series === 'dl' ? '2026-10-12' : row.series === 'world' ? '2026-11-12' : '',
    source: { name: row.sourceName, url: announcement(row) }, tags: ['赛历', row.name]
  }));
  return [...upcoming.filter(row => !row.published_at || row.published_at <= date),
    ...selected.filter(row => row.published_at <= date && !(row.id === 'track-beijing-timetable' && upcoming.some(m => m.href === row.href)))];
}
