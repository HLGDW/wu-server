// Curated results, never a generated ranking. Only verified final marks are shown.
// The highlighted performance is an editorial selection, not a live PB/SB feed.
import { TRACK_EVENTS } from '../track-desk.js';

const verifiedAt = '2026-12-31';
const sport = 'https://www.sport.gov.cn/';
const wa = 'https://www.worldathletics.org/en/';
const result = (date, meet, event, mark, note, label, url, wind = null) =>
  ({ date, meet, event, mark, note, wind, source: { label, url }, sourceLevel: 'official-result' });

const profiles = [
  {
    slug: 'su-bingtian', name: '苏炳添', englishName: 'Su Bingtian', country: '中国',
    city: 'tokyo', cityName: '东京', race: 'su', story: 'su-bingtian-tokyo-983',
    summary: '东京同一晚，苏炳添两次跑进十秒。9.83 秒让他以半决赛总成绩第一晋级，约两小时后，他在决赛跑出 9.98 秒，排名第六。',
    results: [
      result('2021-08-01', '东京奥运会 · 半决赛', '男子 100 米', '9.83', '刷新当时的亚洲纪录',
        '国家体育总局 · 东京奥运会半决赛（2021-08-02）', sport + 'n4/n23367510/n23367747/c23581008/content.html', 0.9),
      result('2021-08-01', '东京奥运会 · 决赛', '男子 100 米', '9.98', '第六名',
        '国家体育总局 · 两小时内两次破十（2021-08-02）', sport + 'n4/n23367510/n23367699/c23587589/content.html')
    ],
    references: [{ label: '世界田联 · 半决赛总排名与风速（PDF）', url: 'https://worldathletics.org/download/competition?filename=AT-100-M-sf----.RS4.pdf&path=%5Cpdf%5C7132391%5C&updatedOn=08%2F01%2F2021+10%3A41%3A25&urlslug=Phase+Summary#page=1' }]
  },
  {
    slug: 'usain-bolt', name: '尤塞恩·博尔特', englishName: 'Usain Bolt', country: '牙买加',
    city: 'berlin', cityName: '柏林', race: 'bolt',
    summary: '柏林世锦赛，先是直道，再是弯道。博尔特在四天内先后改写男子 100 米和 200 米世界纪录，两次都将此前的纪录缩短了 0.11 秒。',
    results: [
      result('2009-08-16', '柏林世锦赛 · 决赛', '男子 100 米', '9.58', '冠军 · 创世界纪录',
        '世界田联 · 柏林百米决赛（2009-08-16）', 'https://worldathletics.org/news/news/bolt-again-958-world-record-in-berlin-updat', 0.9),
      result('2009-08-20', '柏林世锦赛 · 决赛', '男子 200 米', '19.19', '冠军 · 创世界纪录',
        '世界田联 · 柏林 200 米决赛（2009-08-20）', 'https://worldathletics.org/news/news/berlin-2009-day-6-summary-20-aug', -0.3)
    ],
    references: [{ label: '世界田联 · 世锦赛纪录回顾（2019-09-14）', url: wa + 'news/fab-five-world-records-at-world-championship' }]
  },
  {
    slug: 'xie-zhenye', name: '谢震业', englishName: 'Xie Zhenye', country: '中国',
    city: 'london', cityName: '伦敦', relatedMeet: 'london-diamond-league-2027',
    summary: '谢震业真的站过第九道。伦敦那场 200 米，他出弯时冲到第二，直道反超夺冠，成为首位在这个项目跑进 20 秒的中国选手。',
    results: [
      result('2019-07-21', '钻石联赛伦敦站 · 决赛', '男子 200 米', '19.88', '冠军 · 刷新当时的亚洲纪录',
        '国家体育总局 · 伦敦站第九道夺冠（2019-07-22）', sport + 'n20001280/n20067662/n20067613/c22713154/content.html'),
      result('2017-09-03', '天津全运会 · 决赛', '男子 100 米', '10.04', '冠军',
        '国家体育总局 · 谢震业回忆天津百米决赛', sport + 'n14471/n14482/n14519/c930601/content.html')
    ]
  },
  {
    slug: 'chen-yujie', name: '陈妤颉', englishName: 'Chen Yujie', country: '中国',
    city: 'guangzhou', cityName: '广州', story: 'chen-yujie-1106',
    summary: '从广州到名古屋，相隔十个月，两次百米决赛。陈妤颉在十五运会以 11.10 秒夺冠，随后在亚运会把赛会纪录从 11.15 秒改写为 11.06 秒。',
    results: [
      result('2026-09-25', '爱知·名古屋亚运会 · 决赛', '女子 100 米', '11.06', '冠军 · 刷新赛会纪录',
        '国家体育总局 · 名古屋百米决赛（2026-09-26）', sport + 'n4/n30039867/n30039910/c30074822/content.html'),
      result('2025-11-17', '十五运会 · 广州决赛', '女子 100 米', '11.10', '冠军 · 当时的个人最佳',
        '国家体育总局 · 全运会女子百米（2025-11-18）', sport + 'n4/n29143600/n29143624/c29224563/content.html')
    ]
  },
  {
    slug: 'yan-ziyi', name: '严子怡', englishName: 'Yan Ziyi', country: '中国',
    story: 'yan-ziyi-7174', relatedMeet: 'xiamen-diamond-league-2027',
    summary: '厦门的第一投，标枪落在 71.74 米。四个月后在名古屋，严子怡又用第一投越过 70 米线。这一次，她只投了一枪。',
    results: [
      result('2026-05-23', '钻石联赛厦门站', '女子标枪', '71.74', '冠军 · 刷新亚洲纪录',
        '世界田联 · 厦门站首轮试投', wa + 'competitions/diamond-league/news/xiamen-diamond-league-2026-yan-russell'),
      result('2026-09-27', '爱知·名古屋亚运会 · 决赛', '女子标枪', '70.46', '冠军 · 刷新赛会纪录',
        '世界田联 · 2026 投掷项目回顾', wa + 'news/series/2026-review-throws')
    ],
    references: [{ label: '新华社 · 名古屋雨夜一投夺冠（2026-09-28）', url: 'https://www.news.cn/sports/20260928/84fd4b4cfb0a47818764fde5d58d8b26/c.html' }]
  }
];

export const athletes = profiles.map(profile => ({
  ...profile, photo: '', verifiedAt, unit: profile.slug === 'yan-ziyi' ? '米' : '秒',
  sources: [...profile.results.map(r => r.source), ...(profile.references || [])]
}));

// Only these rounds have published start times in this snapshot. All other
// dates remain all-day calendar entries. No guessed start goes into the ICS.
const timetable = [
  ['m-pr', '2027-09-10', '18:33', '男子 100 米 · 预赛'],
  ['m-r1', '2027-09-10', '21:07', '男子 100 米 · 第一轮'],
  ['w-r1', '2027-09-11', '20:00', '女子 100 米 · 第一轮'],
  ['m-sf', '2027-09-11', '21:03', '男子 100 米 · 半决赛'],
  ['m-f', '2027-09-11', '22:18', '男子 100 米 · 决赛'],
  ['w-sf', '2027-09-12', '20:38', '女子 100 米 · 半决赛'],
  ['w-f', '2027-09-12', '22:18', '女子 100 米 · 决赛']
].map(([id, date, time, event]) => ({ id, date, time, event }));
const cities = {
  'world-athletics-championships-beijing-2027': ['beijing', '北京'],
  'shanghai-keqiao-diamond-league-2027': ['shanghai', '上海'],
  'london-diamond-league-2027': ['london', '伦敦']
};
export const meets = TRACK_EVENTS.map(event => {
  const [city, cityName] = cities[event.slug] || [];
  const scheduleSource = city === 'beijing'
    ? { label: '世界田联 · 北京世锦赛百米分项时间表', url: wa + 'competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/timetable/by-discipline' }
    : { label: '世界田联 · 2027 钻石联赛赛历（2026-10-13）', url: wa + 'news/wanda-diamond-league-2027-calendar' };
  return {
    ...event, photo: '', city, cityName, scheduleSource, scheduleCheckedAt: verifiedAt,
    sources: [scheduleSource, ...event.sources.filter(item => item.url !== scheduleSource.url)],
    timetable: city === 'beijing' ? timetable : []
  };
});
