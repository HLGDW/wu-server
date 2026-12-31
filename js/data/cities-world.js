// 历史赛果按当地比赛日记录。核实日期仅对应所列资料，不表示场馆对外开放。
const verifiedAt = '2026-12-31';
const source = (name, url, note) => ({ name, url, verifiedAt, ...(note && { note }) });
const city = (record) => ({
  ...record,
  verifiedAt,
  storyMeta: { author: 'HLGDW 个人工作室', publishedAt: '2026-12-31', rights: 'HLGDW 原创文字' }
});

const hangzhou = city({
  slug: 'hangzhou', name: '杭州', en: 'Hangzhou', zone: 'Asia/Shanghai',
  tagline: '大莲花的二十分钟',
  org: source('杭州市体育局', 'https://ty.hangzhou.gov.cn/', '市级体育政务动态与公告。'),
  venue: source('杭州奥体中心体育场', 'https://www.sport.gov.cn/n20001280/n20745751/c26039505/content.html',
    '钱塘江南岸的“大莲花”，杭州亚运会田径赛场。日常跑道开放情况未核实。'),
  event: source('杭州亚运会 · 男女 4×100 米接力', 'https://www.news.cn/2023-10/04/c_1129898639.htm',
    '2023 年 10 月 3 日，中国女队以 43 秒 39 夺冠，随后男队跑出 38 秒 29 摘金。'),
  story: `假如只能为杭州留一张接力照片，我想把画面裁到只剩两只手。前一棒还在跑，下一棒已经出发，两人的速度得在很短的一段路里对上。终点的计时牌能把一整圈记到百分之一秒，却没法用一个数字告诉我们，谁在什么时候把手伸了出去。

2023 年 10 月 3 日晚，钱塘江南岸的“大莲花”在二十分钟内迎来两次中国队夺冠。女子接力从第八道出发，梁小静、韦永丽、袁琦琦和葛曼棋把棒带过终点，用时 43 秒 39。男子接力到了第三棒，日本队反超。陈佳鹏在直道追了回来，计时牌停在 38 秒 29。把两场录像并排看，一场可以跟着领先的队伍走，另一场得把眼睛留给追赶的人。

还有一棒，交了九年。翻开 2014 年仁川亚运会夺冠名单，再看杭州男子决赛的四个人，重合的名字只有谢震业。比赛结束，他给三位年轻队友点了首《年轻的战场》。从仁川跑到杭州，上一回拿金牌的人，已经成了这支队伍里领着新人上场的那一个。`,
  sources: [
    source('新华社 · 两场接力的阵容与赛后故事', 'https://www.news.cn/2023-10/04/c_1129898639.htm'),
    source('国家体育总局 · 钱塘江边的亚运田径场', 'https://www.sport.gov.cn/n20001280/n20745751/c26039505/content.html')
  ]
});

const chengdu = city({
  slug: 'chengdu', name: '成都', en: 'Chengdu', zone: 'Asia/Shanghai',
  tagline: '银牌背后的三张成绩单',
  org: source('四川省体育局', 'https://tyj.sc.gov.cn/', '省级体育资讯、赛事与政务信息。'),
  venue: source('成都双流体育中心体育场', 'https://www.sport.gov.cn/n20001280/n20067662/n20067613/c25862861/content.html',
    '成都大运会女子 100 米栏决赛在此举行。日常跑道开放情况未核实。'),
  event: source('成都大运会 · 女子 100 米栏', 'https://www.news.cn/2023-08/05/c_1129787418.htm',
    '2023 年 8 月 4 日，吴艳妮跑出 12 秒 76，摘得银牌并达到巴黎奥运会参赛标准。'),
  story: `给成都双流的这场比赛做一张纪念卡，最难选的是放在正中央的那一行。写“第二名”，还是写“12 秒 76”？如果再给你一行，巴黎这座相隔遥远的城市，也该有个位置。

2023 年 8 月 4 日晚，成都大运会女子百米栏决赛，吴艳妮第二个冲过终点。把成绩按名次排，这是中国队的一枚银牌。把她自己此前跑过的成绩按时间排，这一天添上了当时的个人最好成绩。再把成绩单拿到下一届奥运会的门槛旁边，12 秒 76 又够到了巴黎的参赛标准。双流体育中心的同一条终点线，给了三个问题各自的答案。

回头看自己的训练记录，也可以试试这三种读法。当天在同组排第几？这一跑比过去的自己快了多少？离赛季开头写下的目标还差几步？有时三个答案指向同一天，有时要翻过好几页才能凑齐。成都这一页之所以值得留下，恰好因为三个答案在同一个晚上出现了。`,
  sources: [
    source('国家体育总局 · 双流赛场与吴艳妮的个人最好成绩', 'https://www.sport.gov.cn/n20001280/n20067662/n20067613/c25862861/content.html'),
    source('新华社 · 成都大运会女子百米栏决赛专访', 'https://www.news.cn/2023-08/05/c_1129787418.htm')
  ]
});

const tokyo = city({
  slug: 'tokyo', name: '东京', en: 'Tokyo', zone: 'Asia/Tokyo',
  tagline: '同一晚，两次跑进十秒',
  org: source('日本田径联盟', 'https://www.jaaf.or.jp/', '日本全国赛事信息、田径纪录与规则资料（日文）。'),
  venue: source('东京奥林匹克体育场', 'https://www.news.cn/politics/2021-12/23/c_1128192330.htm',
    '苏炳添在公开信中回忆了这条东京奥运会百米跑道。日常跑道开放情况未核实。'),
  event: source('东京奥运会 · 男子 100 米', 'https://www.news.cn/gangao/2021-12/05/c_1128132543.htm',
    '2021 年 8 月 1 日，苏炳添半决赛 9 秒 83 刷新亚洲纪录，决赛 9 秒 98 获第六名。'),
  story: `在东京的成绩册里，9 秒 83 和 9 秒 98 要分两行写。前一行的末尾是一个晋级名额，后一行的末尾是奥运会第六名。只翻到决赛的那一页，就会错过这天中国选手跑得最快的那一枪。

2021 年 8 月 1 日，苏炳添站上东京奥林匹克体育场的百米起跑线。半决赛，他用 9 秒 83 刷新了当时的亚洲纪录，成为第一位进入奥运会男子百米决赛的中国选手。那一晚，他有了再走一次运动员通道、再调一次起跑器的机会。两次成绩相差 0.15 秒。这个差值告诉我们两场比赛谁快谁慢，却解释不了第二次站上起点有多难。

几个月后，苏炳添写信回忆了教练团队和他一起调整的细节，从起跑姿势、第一步迈多远，到途中跑怎么呼吸。把这些片段放回东京的两行数字旁边，值得慢放的画面也就变了。先停在发令前，看那双脚如何抵住起跑器，再按下播放。`,
  sources: [
    source('新华网 · 苏炳添给朋友们的一封信', 'https://www.news.cn/politics/2021-12/23/c_1128192330.htm'),
    source('新华社 · 东京两枪的成绩和名次', 'https://www.news.cn/gangao/2021-12/05/c_1128132543.htm')
  ]
});

const london = city({
  slug: 'london', name: '伦敦', en: 'London', zone: 'Europe/London',
  tagline: '把镜头留给第八名',
  org: source('英格兰田径协会', 'https://www.englandathletics.org/', '英格兰地区的田径赛事、俱乐部与场地信息（英文）。'),
  venue: source('伦敦体育场', 'https://www.london-stadium.com/the-stadium/about.html',
    '位于伊丽莎白女王奥林匹克公园，前身为伦敦奥林匹克体育场。日常跑道开放情况未核实。'),
  event: source('伦敦奥运会 · 男子 800 米', 'https://www.worldathletics.org/en/news/london-2012-event-report-mens-800m-final',
    '2012 年 8 月 9 日，肯尼亚选手鲁迪沙以 1 分 40 秒 91 创造当时的世界纪录。八人全部跑进 1 分 44 秒。'),
  story: `看伦敦奥运会男子八百米决赛，别在冠军冲线时按下暂停。再给镜头不到三秒钟。英国选手安德鲁·奥萨吉第八个抵达，1 分 43 秒 77。他在主场跑出了当时的个人最好成绩，身前却已经站着七个人。

把录像倒回第一圈。2012 年 8 月 9 日，鲁迪沙带着整支队伍跑过终点线旁的计时点，49 秒 28。还剩一整圈。到六百米时他用了 1 分 14 秒 30，到八百米时是 1 分 40 秒 91。拿总成绩减去前一圈，就能算出他后四百米用了 51 秒 63。第二圈比第一圈慢了 2 秒 35，他依然把世界纪录向前推了十分之一秒。

两圈跑完，八个人全都跑进了 1 分 44 秒，其中五人甚至跑进了 1 分 43 秒。要给这场比赛挑一个最能说明问题的画面，我会选奥萨吉冲线的一刻。直到本届决赛第八名到达，计时器都还没翻到 1 分 44 秒。`,
  sources: [
    source('世界田联 · 伦敦男子 800 米决赛战报与分圈计时', 'https://www.worldathletics.org/en/news/london-2012-event-report-mens-800m-final'),
    source('国家体育总局 · 鲁迪沙的分圈节奏与第八名成绩', 'https://www.sport.gov.cn/n20001280/n20745751/n20767274/c22255852/content.html')
  ]
});

const berlin = city({
  slug: 'berlin', name: '柏林', en: 'Berlin', zone: 'Europe/Berlin',
  tagline: '柏林的零点一三秒',
  org: source('柏林田径协会', 'https://www.leichtathletik-berlin.de/start.html', '柏林地区的俱乐部、赛历、田径成绩与纪录（德文）。'),
  venue: source('柏林奥林匹克体育场', 'https://www.worldathletics.org/en/competitions/calendar-results/results/6998524',
    '2009 年世界田径锦标赛场地，男子百米决赛在比赛第二天举行。日常跑道开放情况未核实。'),
  event: source('柏林世锦赛 · 男子 100 米', 'https://www.worldathletics.org/en/news/event-report-mens-100m-final-1',
    '2009 年 8 月 16 日，博尔特以 9 秒 58 夺冠，把自己在北京创造的世界纪录提高了 0.11 秒。'),
  story: `先把柏林世锦赛男子百米决赛成绩单的第一行盖住。第二行，泰森·盖伊，9 秒 71。美国纪录。和发枪前的世界纪录相比，只慢了 0.02 秒。如果你在 2009 年 8 月 16 日晚走进柏林奥林匹克体育场，听到这个成绩，大概会猜那是一场压线分胜负的比赛。

现在揭开第一行。牙买加选手博尔特跑出 9 秒 58，盖伊离金牌差了 0.13 秒。一年前的同一天，博尔特在北京把世界纪录写成 9 秒 69。把北京那一枪的时间放回柏林的成绩单，它会排在这两个人之间，离银牌还更近些。

如果想知道这 0.13 秒在跑道上有多长，可以把录像停在博尔特撞线的那一帧。先找终点线，再找盖伊胸口的位置。两条竖线间隔多少米，取决于他跑完剩下这段路时的速度。只拿百米平均速度来乘，得出的会是一个估算值。柏林留给第九道的第一道题，就藏在这张定格里。`,
  sources: [
    source('世界田联 · 2009 年柏林男子百米决赛战报', 'https://www.worldathletics.org/en/news/event-report-mens-100m-final-1'),
    source('世界田联 · 柏林世锦赛场地与赛期', 'https://www.worldathletics.org/en/competitions/calendar-results/results/6998524')
  ]
});

const eugene = city({
  slug: 'eugene', name: '尤金', en: 'Eugene', zone: 'America/Los_Angeles',
  tagline: '相隔 27 天的两圈',
  org: source('美国田径协会俄勒冈州分会', 'https://oregon.usatf.org/', '州内田径赛事、青少年项目和俱乐部信息（英文）。'),
  venue: source('俄勒冈大学海沃德田径场', 'https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-oregon-2022-7137279/news/mclaughlin-smashes-400m-hurdle-record-at-wch-oregon22',
    '2022 年世锦赛女子 400 米栏决赛场地。日常跑道开放情况未核实。'),
  event: source('俄勒冈世锦赛 · 女子 400 米栏', 'https://www.worldathletics.org/en/news/ratified-world-records-amusan-duplantis-mclaughlin-oregon',
    '2022 年 7 月 22 日，麦克劳林在尤金跑出 50 秒 68，第四次打破女子 400 米栏世界纪录。'),
  story: `把两张尤金的成绩单放在一起，先遮住完赛时间。比赛地点相同，项目相同，名字相同。再看日期栏，一张写着 2022 年 6 月 25 日，另一张写着同年 7 月 22 日。相隔 27 天，俄勒冈大学的海沃德田径场见证了同一位运动员两次改写女子四百米栏世界纪录。

六月，美国锦标赛，麦克劳林跑了 51 秒 41。七月，世界田径锦标赛，她跑了 50 秒 68。这一圈快了 0.73 秒。要体会这一步有多大，往前翻一页就够了。她在东京奥运会跑出的纪录是 51 秒 46，从东京到六月的尤金，她把纪录往前推了 0.05 秒。

如果把三次成绩画在纸上，可以拿一毫米代表百分之一秒。东京和六月的标记靠得很近，只隔五毫米。再标上七月的成绩，笔尖得往前挪整整七点三厘米。这些日子的训练该怎么画很难说，三个日期之间留下的距离，倒是用一把短尺就能看得清楚。`,
  sources: [
    source('世界田联 · 俄勒冈世锦赛场地与六月纪录', 'https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-oregon-2022-7137279/news/mclaughlin-smashes-400m-hurdle-record-at-wch-oregon22'),
    source('世界田联 · 尤金三项世界纪录获认证', 'https://www.worldathletics.org/en/news/ratified-world-records-amusan-duplantis-mclaughlin-oregon')
  ]
});

export const citiesWorld = [hangzhou, chengdu, tokyo, london, berlin, eugene];
