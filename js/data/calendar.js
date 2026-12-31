export const datesURL = 'https://www.diamondleague.com/wanda-diamond-league-publishes-2027-calendar/';
export const eventsURL = 'https://www.diamondleague.com/wp-content/uploads/2026/10/WDL-2027-allocation-of-disciplines.pdf';
export const beijingURL = 'https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/news/wch-beijing-27-timetable';

// 日期均为主办城市的比赛日，不把全天事件换算成观众所在地的开赛时刻。
// englishName 与日期共同生成 UID，保留旧版标识，避免重复导入同一站。
export const CALENDAR_2027 = [
  {
    name: '钻石联赛多哈站', englishName: 'Doha Diamond League',
    startDate: '2027-05-07', endDate: '2027-05-07', location: '多哈，卡塔尔', zone: 'Asia/Qatar',
    highlightNote: '赛季揭幕战，关注女子 100 米和男子 200 米。', source: datesURL
  },
  {
    name: '钻石联赛上海/柯桥站', englishName: 'Shanghai/Keqiao Diamond League',
    startDate: '2027-05-15', endDate: '2027-05-15', location: '上海/柯桥，中国', zone: 'Asia/Shanghai',
    highlightNote: '男子 100 米和女子标枪迎来本赛季首场钻石积分赛。', source: datesURL
  },
  {
    name: '钻石联赛厦门站', englishName: 'Xiamen Diamond League',
    startDate: '2027-05-22', endDate: '2027-05-22', location: '厦门，中国', zone: 'Asia/Shanghai',
    highlightNote: '中国第二站，男子 100 米与女子标枪一周后再赛。', source: datesURL
  },
  {
    name: '钻石联赛伦敦站', englishName: 'London Diamond League',
    startDate: '2027-07-17', endDate: '2027-07-17', location: '伦敦，英国', zone: 'Europe/London',
    highlightNote: '男子 100 米、女子 200 米迎来总决赛前的积分收官战。', source: datesURL
  },
  {
    name: '钻石联赛总决赛', englishName: 'Diamond League Final Zurich',
    startDate: '2027-08-25', endDate: '2027-08-26', location: '苏黎世，瑞士', zone: 'Europe/Zurich',
    highlightNote: '两天决出 32 个单项的赛季冠军。', source: datesURL
  },
  {
    name: '世界田径锦标赛', englishName: 'World Athletics Championships Beijing 27',
    startDate: '2027-09-10', endDate: '2027-09-19', location: '北京鸟巢，中国', zone: 'Asia/Shanghai',
    highlightNote: '男子、女子百米决赛分别安排在 9 月 11 日和 12 日晚。', source: beijingURL
  }
];
