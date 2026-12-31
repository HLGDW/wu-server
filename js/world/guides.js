import { findCity } from '../city/index.js';

// Each mini essay is tied to an event organiser or stadium archive. No stock
// illustrations for cities without a credited photograph. Dates are local.
const verifiedAt = '2027-01-01';
const link = (name, url, note) => ({ name, url, note, verifiedAt });
const notes = {
  paris: {
    tagline: '紫色跑道，多出来的第九道',
    venue: link('法兰西体育场', 'https://www.stadefrance.com/en/stadium/our-history',
      'Stade de France 位于圣但尼。翻开这座体育场的档案，故事从 1998 年世界杯之前讲起。'),
    event: link('巴黎 2024 · 奥运田径', 'https://www.stadefrance.com/en/le-stade/paris-2024-olympic-and-paralympic-games-stade-de-france',
      '法兰西体育场的奥运田径赛程从 8 月 2 日持续到 10 日。场馆档案记录了赛前改造。'),
    story: `看巴黎奥运会的弯道起跑，先别盯着最外面那个人。把视线移到草坪旁边，数一数白线之间空出了几格。为了迎接这届比赛，法兰西体育场把原来的赭色跑道换成紫色，从八条分道扩到九条。多出一条道，排道时便多了一种选择，弯道半径最小的内道可以留空。

场馆把这次铺设的面积记得很准确，约 14,000 平方米。电视转播里整片紫色把运动员衬得很清楚，施工时工人面对的却是毫米级的起伏，要靠激光和三维平地设备来控制。

再看一遍全景镜头，试着在画面里找到撑竿跳、跳远和三级跳远的助跑道。它们也换了布局。田径场上同时发生的好几场比赛，需要给运动员留出互不干扰的路线，也要给摄像机留出跟到落地的视角。`
  },
  osaka: {
    tagline: '穿过全城，又见长居',
    venue: link('长居体育场', 'https://www.nagaipark.com/stadium/',
      'Yanmar Stadium Nagai 坐落在大阪市东住吉区的长居公园。官网收录看台分布和交通说明。'),
    event: link('大阪国际女子马拉松', 'https://www.osaka-marathon.jp/course/',
      '赛事线路图把起点和终点都标在长居体育场，并分列前后半程与预计通过时间。'),
    story: `在大阪国际女子马拉松的路线图上查两个地点，起点和终点。两个答案都落在长居体育场。这给了看台上的观众一个特别的位置，能够在同一片跑道上看见选手成群离开，也看见她们一个个回来。

想跟住一位选手，可以先把线路图和预计通过时间放在一起。找到中途点，再向后选一个熟悉的路口。转播镜头掠过路牌，记下领跑者经过那里的时间，等到你关注的那件背心也出现，读第二次表。两次读数相减，比远景里人影之间的距离更容易理解。

等队伍回到长居，收起线路图。出发时只能在一片号码布里辨认的人，此刻也许独自跑在直道上。对于守在原地的人，四十二公里多的等待，就在同一片看台前收了尾。`
  },
  'new-york': {
    tagline: '一英里，从百货公司的店员讲起',
    venue: link('The Armory', 'https://www.millrosegames.org/',
      '纽约的室内田径馆，米尔罗斯运动会的举办地。场馆地址与赛会日程可在赛事官网查看。'),
    event: link('米尔罗斯运动会 · 瓦纳梅克一英里', 'https://www.millrosegames.org/wanamaker-mile',
      '赛会官方档案记录了招牌项目从一英里半改为一英里，以及 2012 年迁入 The Armory 的经过。'),
    story: `纽约的一场室内赛，名字要从一家百货公司讲起。1908 年，瓦纳梅克百货纽约分店的员工办起首届米尔罗斯运动会。早年的招牌项目要跑一英里半，到了 1926 年，赛程缩短半英里，才有了今天的瓦纳梅克一英里。

那时的比赛已经搬进麦迪逊广场花园。赛会的回顾里留下两个细节，晚上十点发枪，一圈只有 146 米。想象只坐在看台一侧，一场比赛里同一件背心会从眼前经过多少回。每次经过都能重新认一遍顺序，谁还在领跑，谁挪到了外侧，谁正等着空当。

2012 年，米尔罗斯运动会迁入 The Armory。今天再看这个项目，可以沿用老看台上的办法。在屏幕边缘选一条固定的线，每过一圈记下前三名，把比赛还原成一串不断变化的名字。`
  },
  nairobi: {
    tagline: '同一天的 21 秒 89 和 80 米 03',
    venue: link('尼亚约国家体育场', 'https://kipkeinoclassic.co.ke/',
      'Nyayo National Stadium 位于内罗毕，2026 年 4 月 24 日举办第七届基普·凯诺经典赛。'),
    event: link('基普·凯诺经典赛 · 赛会纪录', 'https://kipkeinoclassic.co.ke/uncategorized/meet-records-after-2026/',
      '组委会的赛后纪录表逐项列出运动员、成绩和比赛日期。这里选读 2026 年 4 月 24 日的两项。'),
    story: `把内罗毕这场比赛的赛会纪录表按日期读一遍。翻到 2026 年 4 月 24 日，有两行数字很适合并排放在一起。加布丽埃尔·托马斯在女子 200 米跑出 21 秒 89，卡姆琳·罗杰斯在女子链球投出 80 米 03。

两个人都要转弯。短跑选手沿分道线跑完弧线，余下的事在直道上完成。镜头从弯道切到正面，之前错开的起跑位置逐渐消失，观众这时才看得清她和身旁的人相距多远。链球选手则在投掷圈里旋转，球脱手以后，镜头才追着它离开圆圈。

再回头读这两个数字，一个在终点线前停止增长，一个从落地点量回圈沿。把画面从跑道移到内场，同一座体育场里，速度有了另一种读法。`
  }
};

export function guideFor(slug) {
  const legacy = findCity(slug);
  if (legacy) return legacy;
  const record = Object.hasOwn(notes, slug) && notes[slug];
  if (record) return { ...record, slug, verifiedAt, sources: [record.venue, record.event] };
}
