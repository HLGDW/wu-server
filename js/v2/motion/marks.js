// 手工核对的历史节点。来源说的是当时的纪录，不能把今天的查询日期当成有效截止日。
const sport = 'https://www.sport.gov.cn/';
const ioc = 'https://www.olympics.com/ioc/news/';
const references = {
  women: ['国家体育总局 · 2012 年存档', sport + 'n322/n390/n11001/c245165/content.html'],
  men: ['国家体育总局 · 2012 年存档', sport + 'n322/n390/n11001/c245166/content.html'],
  asia: ['亚洲田径协会 · 亚洲纪录存档', 'https://asianathletics.com/records'],
  london: ['国家体育总局 · 伦敦奥运会', sport + 'n4/n166/n168/c325357/content.html'],
  tokyo: ['奥林匹克官网 · 女子百米回顾', ioc + 'elaine-thompson-herah-flo-jo-top-women-100m-times-world-record'],
  xiamen: ['中国体育报 · 厦门站回顾', sport + 'n20001280/n20745751/c30203266/content.html'],
  nagoya: ['中国体育报 · 亚运会决赛', sport + 'n4/n30039867/n30039910/c30074822/content.html'],
  shanghai: ['国家体育总局 · 全国纪录存档', sport + 'n322/n390/n11001/c245168/content.html'],
  xie: ['国家体育总局 · 钻石联赛伦敦站', sport + 'n20001280/n20067662/n20067613/c22713154/content.html'],
  worlds: ['新华社 · 东京世锦赛', 'https://www.news.cn/sports/20250915/e237e511cb9643eda702dbab1c98b82a/c.html'],
  su: ['中国体育报 · 男子百米回顾', sport + 'n20001280/n20067662/n20067613/c24334698/content.html']
};

export const scopes = { world: '世界', asia: '亚洲', china: '全国', olympic: '奥运会', champ: '世锦赛', games: '亚运会' };
export const marks = [
  ['games', '2026-09-25', '女子 100 米', '11.06', '陈妤颉', '名古屋', 'nagoya', 'chen-yujie'],
  ['asia', '2026-05-23', '女子标枪', '71.74', '严子怡', '厦门', 'xiamen', 'yan-ziyi'],
  ['champ', '2025-09-14', '女子 100 米', '10.61', '杰弗逊-伍登', '东京', 'worlds'],
  ['asia', '2021-08-01', '男子 100 米', '9.83', '苏炳添', '东京', 'asia', 'su-bingtian', 0.9],
  ['china', '2021-08-01', '男子 100 米', '9.83', '苏炳添', '东京', 'su', 'su-bingtian', 0.9],
  ['olympic', '2021-07-31', '女子 100 米', '10.61', '汤普森-赫拉', '东京', 'tokyo'],
  ['asia', '2019-07-21', '男子 200 米', '19.88', '谢震业', '伦敦', 'asia', 'xie-zhenye'],
  ['china', '2019-07-21', '男子 200 米', '19.88', '谢震业', '伦敦', 'xie', 'xie-zhenye'],
  ['olympic', '2012-08-05', '男子 100 米', '9.63', '博尔特', '伦敦', 'london', 'usain-bolt'],
  ['world', '2009-08-20', '男子 200 米', '19.19', '博尔特', '柏林', 'men', 'usain-bolt', -0.3],
  ['world', '2009-08-16', '男子 100 米', '9.58', '博尔特', '柏林', 'men', 'usain-bolt', 0.9],
  ['asia', '2006-07-11', '男子 110 米栏', '12.88', '刘翔', '洛桑', 'asia'],
  ['asia', '1997-10-22', '女子 200 米', '22.01', '李雪梅', '上海', 'asia'],
  ['china', '1997-10-22', '女子 200 米', '22.01', '李雪梅', '上海', 'shanghai'],
  ['asia', '1997-10-18', '女子 100 米', '10.79', '李雪梅', '上海', 'asia'],
  ['china', '1997-10-18', '女子 100 米', '10.79', '李雪梅', '上海', 'shanghai'],
  ['world', '1988-09-29', '女子 200 米', '21.34', '格里菲斯·乔伊娜', '首尔', 'women'],
  ['world', '1988-07-16', '女子 100 米', '10.49', '格里菲斯·乔伊娜', '印第安纳波利斯', 'tokyo', null, 0]
].map(([scope, date, event, mark, name, city, key, slug, wind = null]) => ({
  scope, date, event, mark, name, city, slug, wind,
  unit: event.includes('标枪') ? '米' : '秒',
  source: { label: references[key][0], url: references[key][1] },
  verify: ['asia','men','women','shanghai'].includes(key) ? '纪录表' : '报道',
  verifiedAt: '2027-01-01'
}));

// 报道、赛会成绩单与选手输入互相隔离。V1 的 official-result 在这里按原文重新分层。
export function resultArchive(athletes) {
  return athletes.flatMap(person => person.results.map(r => ({
    ...r, name: person.name, slug: person.slug, unit: person.unit, city: r.meet,
    verifiedAt: person.verifiedAt, verify: r.source.url.includes('worldathletics.org') ? '田联报道' : '报道'
  }))).sort((a, b) => b.date.localeCompare(a.date));
}

export function filterMarks(items, { scope, sex, event, year, query }) {
  const needle = (query || '').trim().toLowerCase().replace(/\s+/g, '');
  return items.filter(row => (!scope || row.scope === scope) && (!sex || row.event.startsWith(sex)) &&
    (!event || row.event.slice(2).trim() === event) && (!year || row.date.startsWith(year)) &&
    (!needle || [row.name, row.city, row.event, row.mark].join('').toLowerCase().replace(/\s+/g, '').includes(needle)));
}
