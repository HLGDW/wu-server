// HLGDW 田径资料台 · 规则 / 赛事 / 新闻 / 官方入口（纯数据模块，无 DOM、无依赖）
// 核验日期：2026-12-30。规则数值以世界田联 Book of Rules 现行版本与官方页面为准；
// 赛事日期、地点、时区与官方链接来自 2026-12-30 已核验的官方页面与站内调研。
// 引用事实请保留 verifiedAt 与来源链接；不要抓取或镜像世界田联统计数据。

export const TRACK_DESK_UPDATED = "2026-12-30";

export const TRACK_RULES = [
  {
    "slug": "wind-legal",
    "title": "风速合规：+2.0 m/s 是上限",
    "category": "风速合规",
    "summary": "需要测风的径赛和水平跳跃项目，官方风速读数不超过 +2.0 m/s 才用于 PB/SB、纪录与达标；官方读数按 0.1 m/s 记录，原始两位小数不等于官方值。",
    "keyPoints": [
      "官方风速按“向正方向进位到 0.1 m/s”记录：+2.00 记 +2.0（合法），+2.01 记 +2.1，+2.03 记 +2.1（超限）；-2.03 记 -2.0（合法）。",
      "合法上限为 +2.0 m/s；官方值 +2.1 及以上不计入 PB/SB、世界纪录与 Beijing 2027/LA28 单项达标，只能进入单独标注的“全条件最佳”。",
      "需要测风的项目包括 100m、100mH/110mH、200m（室外）以及跳远、三级跳远；缺风速读数同样按不合规处理（仅可进全条件最佳）。",
      "测量时长：100m 为 10 秒，100mH/110mH 为 13 秒，200m 通常为 10 秒（从首位运动员进入直道起），跳远/三级跳远为 5 秒；风速仪距终点 50m（跳远/三级跳远距起跳线 20m），测量面高 1.22m ± 0.05m、离跑道不超过 2m。",
      "全能项目：世界纪录口径要求需测风分项均有读数且风速代数和平均 ≤ +2.0 m/s；Beijing 2027/LA28 资格口径为“任一单项 ≤ +4.0 m/s 或代数和平均 ≤ +2.0 m/s”二选一，缺任一读数不满足。",
      "判定必须使用官方记录值，不要用原始读数直接与 +2.0 比较。"
    ],
    "basis": [
      {
        "label": "世界田联 · Book of Rules（C1.1 & C2.1 竞赛规则与技术规则，2026-12-03 版）",
        "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules"
      },
      {
        "label": "世界田联 · C1.1 & C2.1 Competition Rules & Technical Rules PDF",
        "url": "https://images.worldathletics.org/image/private/fl_attachment/prd/jt5i23rf3xtdgeoijksh.pdf"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "start-and-false-start",
    "title": "起跑反应与抢跑：0.100 秒红线，抢跑即取消资格",
    "category": "起跑与判罚",
    "summary": "400 米及以下径赛（含接力第一棒）使用起跑器与蹲踞式起跑；起跑器系统记录反应时，低于 0.100 秒会被判定为抢跑，抢跑者被取消该项目资格。",
    "keyPoints": [
      "起跑器电子系统记录运动员的反应时；反应时低于 0.100 秒视为抢跑，由发令员与起跑信息系统按规则判定。",
      "400 米及以下项目（含 4×100 米、4×400 米第一棒）必须使用起跑器和蹲踞式起跑；起跑器须与发令设备连接。",
      "发令员先发“各就位（On your marks）”，短距离项目再发“预备（Set）”；运动员在“预备”后须保持静止，直到发令枪/起跑信号发出。",
      "任何抢跑即取消该项目资格，不再采用“全组第一次抢跑只警告、第二次才取消”的旧制；判罚以现场发令员与起跑系统为准。"
    ],
    "basis": [
      {
        "label": "世界田联 · Book of Rules（C1.1 & C2.1 竞赛规则与技术规则，2026-12-03 版）",
        "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules"
      },
      {
        "label": "世界田联 · C1.1 & C2.1 Competition Rules & Technical Rules PDF",
        "url": "https://images.worldathletics.org/image/private/fl_attachment/prd/jt5i23rf3xtdgeoijksh.pdf"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "lanes-and-infringement",
    "title": "分道与串道：在本道内完成，是否得利由裁判认定",
    "category": "分道与接力",
    "summary": "标准室外 400 米跑道道宽 1.22m ± 0.01m，世界排名赛事相关类别至少 8 条道；全程分道项目须在本道内跑完，跑出本道是否取消资格取决于是否获得实际利益或阻碍他人。",
    "keyPoints": [
      "标准 400m 室外田径场由两条直道与两个等半径弯道组成，道宽 1.22m ± 0.01m（含右侧分道线），由内向外编号 1–8 或更多；世界排名赛事相关类别至少 8 条道。",
      "测量线：第 1 道有缘石时向外 0.30m、无缘石弯道向外 0.20m；其他道次距外侧边线 0.20m；道宽公差 ±0.01m，整体翻新后须回到 1.22m ± 0.01m。",
      "全程分道跑的项目中，运动员须在本道内从起点跑到终点；若裁判认定其跑出本道获得实际利益，或因此推挤、阻挡其他运动员，应取消资格。",
      "若离开本道但未获得实际利益、也未影响他人，按规则通常不构成取消资格（以裁判现场判定为准）。",
      "起跑线前伸数随场地弯道半径与道宽变化，由场地证书或官方标记计划确定，本站不按通用公式替场地计算。"
    ],
    "basis": [
      {
        "label": "世界田联 · Book of Rules（C1.1 & C2.1 竞赛规则与技术规则，2026-12-03 版）",
        "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules"
      },
      {
        "label": "世界田联 · C1.1 & C2.1 Competition Rules & Technical Rules PDF",
        "url": "https://images.worldathletics.org/image/private/fl_attachment/prd/jt5i23rf3xtdgeoijksh.pdf"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "relay-zone-and-baton",
    "title": "接力区与交接棒：4×100 米 30 米区，4×400 米 20 米区",
    "category": "分道与接力",
    "summary": "接力必须在规定的接力区内完成交接棒：4×100 米接力区为接力线前 20 米到后 10 米、共 30 米；4×400 米接力区为接力线前后各 10 米、共 20 米。",
    "keyPoints": [
      "4×100 米接力区（take-over zone）共 30m：以接力线为基准，前 20m + 后 10m。",
      "4×400 米接力区共 20m：以接力线为基准，前 10m + 后 10m。",
      "交接是否有效以“接力棒”是否在接力区内为准，而不是以两名运动员的身体位置为准；在接力区外完成交接即取消资格。",
      "接力棒须由运动员手递手完成交接，不得抛棒；掉棒后须由运动员本人捡起，不得由队友代捡，捡棒时不得缩短路线或妨碍他人。",
      "接力区边界以场地标记为准；赛前技术代表与裁判会核对标记，具体道次与交接顺序以竞赛规程和技术会议为准。"
    ],
    "basis": [
      {
        "label": "世界田联 · Book of Rules（C1.1 & C2.1 竞赛规则与技术规则，2026-12-03 版）",
        "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules"
      },
      {
        "label": "世界田联 · C1.1 & C2.1 Competition Rules & Technical Rules PDF",
        "url": "https://images.worldathletics.org/image/private/fl_attachment/prd/jt5i23rf3xtdgeoijksh.pdf"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "timing-and-bests",
    "title": "径赛计时与 PB/SB：手计时、超风速与规格分组",
    "category": "计时与成绩",
    "summary": "电子计时（FAT）可精确到 0.001 秒，手计时按规则进位到 0.1 秒；PB/SB 不是 WA 规则术语，本站默认按规格分组，只收电子计时、风速合规且非缺测的有效成绩。",
    "keyPoints": [
      "电子计时（FAT）可用于并列判定，可读至 0.001 秒；手计时成绩按规则进位到 0.1 秒（如 10.11 记 10.2），不能与电子计时混排成同一 PB/SB。",
      "本站 PB（生涯最佳）/ SB（赛季最佳）默认口径：只收有效成绩；径赛排除手计时；需测风项目必须官方风速 ≤ +2.0 m/s 且非缺测。超风速、缺测或手计时只进入“全条件最佳”并明确标注，不能当作 PB/SB 或达标依据。",
      "按“项目 × 性别 × 年龄组 × 场地/短道 × 器械/栏高规格”分组，规格不同不能共用 PB：例如男子成年 110mH 栏高 1.067m、U20 为 0.991m；男子成年铅球 7.26kg、U20 为 6kg。",
      "年龄组以比赛当年 12 月 31 日的年龄判定：U18 为 16–17 岁、U20 为 18–19 岁、20 岁及以上为成年/开放组；具体赛事资格与年龄上限以竞赛规程为准。",
      "“全条件最佳”回答“最快跑过多少”，不能当作 PB/SB、世界纪录或北京 2027/LA28 达标依据；路跑 PB 默认不校验赛道证书与坡度，赛道辅助信息单列标注。"
    ],
    "basis": [
      {
        "label": "世界田联 · Book of Rules（C1.1 & C2.1 竞赛规则与技术规则，2026-12-03 版）",
        "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules"
      },
      {
        "label": "世界田联 · Technical information（评分表与规则文档入口）",
        "url": "https://www.worldathletics.org/en/organisation/documents/technical-information"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "field-trials-and-ranking",
    "title": "田赛试跳/试投与排名：取最好有效成绩，同成绩逐次比较",
    "category": "田赛与全能",
    "summary": "水平跳跃与投掷每人先试 3 次，前 8 名再试 3 次，取最好有效成绩排名，同成绩依次比较次好、第三好成绩；高度项目按成功高度与失败次数决定名次。",
    "keyPoints": [
      "水平跳跃与投掷：每人先进行 3 次试跳/试投；参赛人数超过 8 人时，前 3 次结束后排名前 8 的运动员再获得 3 次试跳/试投机会。",
      "排名取最好一次有效成绩；成绩相同时依次比较次好成绩、第三好成绩，仍相同则并列（以规则与裁判判定为准）。",
      "田赛距离按 0.01m 以下取到厘米记录（如 8.259m 记 8.25m），不四舍五入；跳远、三级跳远室外需测风，官方风速 ≤ +2.0 m/s 才合规。",
      "高度项目（跳高、撑竿跳高）：每个高度最多 3 次试跳，连续 3 次试跳失败（可跨高度累计）即结束比赛。",
      "高度项目同成绩时，先比较最后成功高度的失败次数，再比较全程总失败次数；仍并列第一时按规则加赛，或经双方同意共享名次；其他名次并列保留。"
    ],
    "basis": [
      {
        "label": "世界田联 · Book of Rules（C1.1 & C2.1 竞赛规则与技术规则，2026-12-03 版）",
        "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules"
      },
      {
        "label": "世界田联 · C1.1 & C2.1 Competition Rules & Technical Rules PDF",
        "url": "https://images.worldathletics.org/image/private/fl_attachment/prd/jt5i23rf3xtdgeoijksh.pdf"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "combined-events-scoring",
    "title": "全能项目计分：公式积分≠世界排名积分",
    "category": "田赛与全能",
    "summary": "全能积分用公式逐项计算、向下取整后相加；世界排名是“查表结果分 + 名次分 = 表现分”的另一套体系。同一成绩在两套体系下分数不同，不能混用。",
    "keyPoints": [
      "全能积分公式：径赛 P = a × (b − T)^c，跳跃 P = a × (M − b)^c，投掷 P = a × (D − b)^c（T 为秒、M 为厘米、D 为米）；每个单项先向下取整，再相加得到总分。",
      "全能手计时修正：400m 以下（含 100mH/110mH/60m/60mH 等）加 0.24 秒，400m/400mH 加 0.14 秒，400m 以上不调整；例如男子十项 100m 10.40 秒得 999 分，手计时调整后的 10.64 秒得 942 分。",
      "世界排名：结果分查《World Athletics Scoring Tables of Athletics》（当前 2025 版），加名次分得到表现分；排名分为所选表现分平均值向下取整，世界纪录另有奖励分。各项目组时间窗与名次分表以官方排名规则分节为准。",
      "同一个男子 100m 9.88 秒：全能十项 100m 为 1126 分，2025 排名表原始结果分是 1248 分（还会受风速、名次等修正），两者不能互相替代，也不能把查表分当全能积分。",
      "低年龄组规格的器械/栏高取得的单项仍使用同一张全能积分表（规则 39.11），但这类低年龄组规格成绩不计入世界排名；具体以排名规则为准。",
      "2025 版世界排名评分表受版权保护，官方 PDF 注明未经世界田联事先书面许可不得复制或传播；本站不内置整本评分表，也不输出“官方排名分”估算。"
    ],
    "basis": [
      {
        "label": "世界田联 · Book of Rules（C1.1 & C2.1 竞赛规则与技术规则，2026-12-03 版）",
        "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules"
      },
      {
        "label": "世界田联 · Technical information（Scoring Tables 2025 与 Combined Events 评分表入口）",
        "url": "https://www.worldathletics.org/en/organisation/documents/technical-information"
      },
      {
        "label": "世界田联 · World Rankings Criteria（Basics，2026-01-01 起施行）",
        "url": "https://www.worldathletics.org/en/stats/world-rankings/basics"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "road-course-measurement",
    "title": "路跑赛道测量与标牌：证书、落差上限与 Label 等级",
    "category": "路跑与测量",
    "summary": "路跑成绩用于世界纪录或达标时，赛道须由 A/B 级丈量员丈量、起终点落差不超过 1:1000 且证书有效；世界田联标牌（Label）是路跑赛事的年度认证等级，不是锦标赛。",
    "keyPoints": [
      "世界纪录口径：起点与终点沿理论直线的距离不得超过比赛距离的 50%；起点到终点总下降不超过 1:1000（每公里 1m，0.1%）；赛道须由 WA/AIMS A 级或 B 级丈量员丈量并按规定复测。",
      "Beijing 2027/LA28 达标口径：须由 A/B 级丈量员丈量，丈量证书距比赛日不超过 5 年，总下降同样不超过 1:1000。",
      "世界田联标牌路跑（Label Road Races）按年申请与授予；2027 年设 4 个等级：World Athletics Label、World Athletics Elite Label、World Athletics Gold Label、World Athletics Platinum Label，2027 规程于 2026-08-03 生效。",
      "标牌表示至少在精英组成绩上执行 WA 竞赛与技术规则，并对赛事组织、安全、跑者体验、政府支持和反兴奋剂投入提出要求；购票与直播由各赛事自行提供，WA 只汇总日历、结果与规程。",
      "2027 标牌规程覆盖设世界纪录的公路 1 英里、5K、10K、半马、全马、50K，计入世界排名马拉松/路跑组的 15K、10 英里、20K、25K、30K，以及其他非标距离的 Classic races。"
    ],
    "basis": [
      {
        "label": "世界田联 · Book of Rules（C1.1 & C2.1 与 C1.6 Label Road Race Regulations）",
        "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules"
      },
      {
        "label": "世界田联 · World Athletics Label Road Races",
        "url": "https://worldathletics.org/en/competitions/world-athletics-label-road-races"
      },
      {
        "label": "世界田联 · 2027 标牌路跑规程 PDF（2026-08-03 生效）",
        "url": "https://images.worldathletics.org/image/private/fl_attachment/prd/jk4zrgz1ocdxgbjjiesy.pdf"
      }
    ],
    "verifiedAt": "2026-12-30"
  }
];

export const TRACK_EVENTS = [
  {
    "slug": "doha-diamond-league-2027",
    "name": "钻石联赛多哈站",
    "englishName": "Doha Diamond League",
    "calendarName": "钻石联赛多哈站",
    "level": "钻石联赛（Wanda Diamond League）",
    "cycle": "年度系列赛 · 2027 赛季揭幕战",
    "startDate": "2027-05-07",
    "endDate": "2027-05-07",
    "location": "多哈，卡塔尔",
    "zone": "Asia/Qatar",
    "summary": "2027 赛季万达钻石联赛揭幕战，5 月 7 日在多哈举行；2027 赛季是第 18 个赛季，共 15 个城市、14 个分站加 1 场总决赛，覆盖四大洲。",
    "highlights": [
      "2027 赛季揭幕战，赛季从多哈开始，至 8 月 25–26 日苏黎世总决赛收官。",
      "2027 赛季为第 18 个赛季，共 15 个城市、14 个分站 + 1 场总决赛。",
      "截至 2026-12-30，多哈站在钻石联赛票务汇总页尚未显示 2027 年购票入口。"
    ],
    "schedule": [
      {
        "date": "2027-05-07",
        "label": "比赛日（发枪时间与项目安排以官方赛程为准）"
      }
    ],
    "officialLinks": {
      "official": "https://www.diamondleague.com/",
      "schedule": "https://www.diamondleague.com/calendar/",
      "results": "https://www.diamondleague.com/results-standings/results/",
      "tickets": "",
      "watch": "https://www.diamondleague.com/where-to-watch/"
    },
    "sources": [
      {
        "label": "世界田联 · 2027 万达钻石联赛赛历公布（2026-10-13）",
        "url": "https://worldathletics.org/en/competitions/diamond-league/news/wanda-diamond-league-2027-calendar"
      },
      {
        "label": "钻石联赛官网 · Calendar 2027（访问 2026-12-30）",
        "url": "https://www.diamondleague.com/calendar/"
      },
      {
        "label": "钻石联赛官网 · Tickets & Hospitality（访问 2026-12-30）",
        "url": "https://www.diamondleague.com/about/tickets-hospitality/"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "shanghai-keqiao-diamond-league-2027",
    "name": "钻石联赛上海/柯桥站",
    "englishName": "Shanghai/Keqiao Diamond League",
    "calendarName": "钻石联赛上海/柯桥站",
    "level": "钻石联赛（Wanda Diamond League）",
    "cycle": "年度系列赛 · 2027 赛季第 2 站",
    "startDate": "2027-05-15",
    "endDate": "2027-05-15",
    "location": "上海/柯桥，中国",
    "zone": "Asia/Shanghai",
    "summary": "2027 赛季万达钻石联赛第 2 站，5 月 15 日在上海/柯桥举行；2027 赛季共 15 个城市、14 个分站与 1 场苏黎世总决赛。",
    "highlights": [
      "2027 赛季第 2 站，也是赛季中国两站中的首站（下一站为 5 月 22 日厦门）。",
      "2027 赛季为第 18 个赛季，共 15 个城市、14 个分站 + 1 场总决赛。",
      "截至 2026-12-30，上海/柯桥站在钻石联赛票务汇总页尚未显示 2027 年购票入口。"
    ],
    "schedule": [
      {
        "date": "2027-05-15",
        "label": "比赛日（发枪时间与项目安排以官方赛程为准）"
      }
    ],
    "officialLinks": {
      "official": "https://www.diamondleague.com/",
      "schedule": "https://www.diamondleague.com/calendar/",
      "results": "https://www.diamondleague.com/results-standings/results/",
      "tickets": "",
      "watch": "https://www.diamondleague.com/where-to-watch/"
    },
    "sources": [
      {
        "label": "世界田联 · 2027 万达钻石联赛赛历公布（2026-10-13）",
        "url": "https://worldathletics.org/en/competitions/diamond-league/news/wanda-diamond-league-2027-calendar"
      },
      {
        "label": "钻石联赛官网 · Calendar 2027（访问 2026-12-30）",
        "url": "https://www.diamondleague.com/calendar/"
      },
      {
        "label": "钻石联赛官网 · Tickets & Hospitality（访问 2026-12-30）",
        "url": "https://www.diamondleague.com/about/tickets-hospitality/"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "xiamen-diamond-league-2027",
    "name": "钻石联赛厦门站",
    "englishName": "Xiamen Diamond League",
    "calendarName": "钻石联赛厦门站",
    "level": "钻石联赛（Wanda Diamond League）",
    "cycle": "年度系列赛 · 2027 赛季第 3 站",
    "startDate": "2027-05-22",
    "endDate": "2027-05-22",
    "location": "厦门，中国",
    "zone": "Asia/Shanghai",
    "summary": "2027 赛季万达钻石联赛第 3 站，5 月 22 日在厦门举行；是 2027 赛季中国两站中的第二站，下一站为 5 月 27 日罗马。",
    "highlights": [
      "2027 赛季第 3 站；中国两站依次为 5 月 15 日上海/柯桥、5 月 22 日厦门。",
      "2027 赛季共 15 个城市、14 个分站 + 1 场总决赛；厦门之后下一站为 5 月 27 日罗马。",
      "截至 2026-12-30，厦门站在钻石联赛票务汇总页尚未显示 2027 年购票入口。"
    ],
    "schedule": [
      {
        "date": "2027-05-22",
        "label": "比赛日（发枪时间与项目安排以官方赛程为准）"
      }
    ],
    "officialLinks": {
      "official": "https://www.diamondleague.com/",
      "schedule": "https://www.diamondleague.com/calendar/",
      "results": "https://www.diamondleague.com/results-standings/results/",
      "tickets": "",
      "watch": "https://www.diamondleague.com/where-to-watch/"
    },
    "sources": [
      {
        "label": "世界田联 · 2027 万达钻石联赛赛历公布（2026-10-13）",
        "url": "https://worldathletics.org/en/competitions/diamond-league/news/wanda-diamond-league-2027-calendar"
      },
      {
        "label": "钻石联赛官网 · Calendar 2027（访问 2026-12-30）",
        "url": "https://www.diamondleague.com/calendar/"
      },
      {
        "label": "钻石联赛官网 · Tickets & Hospitality（访问 2026-12-30）",
        "url": "https://www.diamondleague.com/about/tickets-hospitality/"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "london-diamond-league-2027",
    "name": "钻石联赛伦敦站",
    "englishName": "London Diamond League",
    "calendarName": "钻石联赛伦敦站",
    "level": "钻石联赛（Wanda Diamond League）",
    "cycle": "年度系列赛 · 2027 赛季分站",
    "startDate": "2027-07-17",
    "endDate": "2027-07-17",
    "location": "伦敦，英国",
    "zone": "Europe/London",
    "summary": "2027 赛季万达钻石联赛伦敦站，7 月 17 日举行；位于 8 月 25–26 日苏黎世总决赛之前，是该赛季 14 个分站之一。",
    "highlights": [
      "2027 赛季 7 月 17 日比赛；下一站为 8 月 15 日西里西亚（霍茹夫）。",
      "截至 2026-12-30，伦敦站在钻石联赛票务汇总页显示已可在线购票（Buy Tickets Online）。",
      "分站积分与总决赛晋级规则见官方 Rules & Format；该页仍含 2025 总决赛旧文，日期以 Calendar 2027 与 WA 通稿为准。"
    ],
    "schedule": [
      {
        "date": "2027-07-17",
        "label": "比赛日（发枪时间与项目安排以官方赛程为准）"
      }
    ],
    "officialLinks": {
      "official": "https://www.diamondleague.com/",
      "schedule": "https://www.diamondleague.com/calendar/",
      "results": "https://www.diamondleague.com/results-standings/results/",
      "tickets": "https://www.diamondleague.com/about/tickets-hospitality/",
      "watch": "https://www.diamondleague.com/where-to-watch/"
    },
    "sources": [
      {
        "label": "世界田联 · 2027 万达钻石联赛赛历公布（2026-10-13）",
        "url": "https://worldathletics.org/en/competitions/diamond-league/news/wanda-diamond-league-2027-calendar"
      },
      {
        "label": "钻石联赛官网 · Calendar 2027（访问 2026-12-30）",
        "url": "https://www.diamondleague.com/calendar/"
      },
      {
        "label": "钻石联赛官网 · Tickets & Hospitality（2027 年伦敦站显示 Buy Tickets Online）",
        "url": "https://www.diamondleague.com/about/tickets-hospitality/"
      },
      {
        "label": "钻石联赛官网 · Rules & Format（页面含 2025 旧文，日期以赛历为准）",
        "url": "https://www.diamondleague.com/about/rules-format/"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "diamond-league-final-zurich-2027",
    "name": "钻石联赛总决赛",
    "englishName": "Diamond League Final Zurich",
    "calendarName": "钻石联赛总决赛",
    "level": "钻石联赛总决赛（Wanda Diamond League Final）",
    "cycle": "年度系列赛 · 2027 赛季总决赛",
    "startDate": "2027-08-25",
    "endDate": "2027-08-26",
    "location": "苏黎世，瑞士",
    "zone": "Europe/Zurich",
    "summary": "2027 赛季万达钻石联赛总决赛，8 月 25–26 日在苏黎世举行；14 个分站结束后在此决出赛季总冠军，采用 winner-takes-all 赛制。",
    "highlights": [
      "总决赛两天举行，采用 winner-takes-all 赛制；冠军获钻石奖杯与世锦赛外卡（附条件，以官方规则为准）。",
      "晋级规则：田赛前 6 名、100–800 米前 8 名、1500 米及以上前 10 名晋级总决赛，每个项目另有 1 个全国/全球外卡名额。",
      "分站前 8 名按 8/7/6/5/4/3/2/1 计分；截至 2026-12-30，苏黎世站在票务页显示已可在线购票。",
      "2027 赛季为第 18 个赛季，苏黎世总决赛是 15 城赛历的收官站。"
    ],
    "schedule": [
      {
        "date": "2027-08-25",
        "label": "总决赛首日（具体项目与发枪时间以官方赛程为准）"
      },
      {
        "date": "2027-08-26",
        "label": "总决赛次日、赛季收官（具体项目与发枪时间以官方赛程为准）"
      }
    ],
    "officialLinks": {
      "official": "https://www.diamondleague.com/",
      "schedule": "https://www.diamondleague.com/calendar/",
      "results": "https://www.diamondleague.com/results-standings/results/",
      "tickets": "https://www.diamondleague.com/about/tickets-hospitality/",
      "watch": "https://www.diamondleague.com/where-to-watch/"
    },
    "sources": [
      {
        "label": "世界田联 · 2027 万达钻石联赛赛历公布（2026-10-13）",
        "url": "https://worldathletics.org/en/competitions/diamond-league/news/wanda-diamond-league-2027-calendar"
      },
      {
        "label": "钻石联赛官网 · Calendar 2027（访问 2026-12-30）",
        "url": "https://www.diamondleague.com/calendar/"
      },
      {
        "label": "钻石联赛官网 · Rules & Format（规则条款已核验；页面含 2025 旧文）",
        "url": "https://www.diamondleague.com/about/rules-format/"
      },
      {
        "label": "钻石联赛官网 · Tickets & Hospitality（2027 年苏黎世站显示 Buy Tickets Online）",
        "url": "https://www.diamondleague.com/about/tickets-hospitality/"
      }
    ],
    "verifiedAt": "2026-12-30"
  },
  {
    "slug": "world-athletics-championships-beijing-2027",
    "name": "世界田径锦标赛",
    "englishName": "World Athletics Championships Beijing 27",
    "calendarName": "世界田径锦标赛",
    "level": "世界田径锦标赛（World Athletics Championships）",
    "cycle": "两年一届（奇数年）· 第 21 届",
    "startDate": "2027-09-10",
    "endDate": "2027-09-19",
    "location": "北京鸟巢，中国",
    "zone": "Asia/Shanghai",
    "summary": "第 21 届世界田径锦标赛于 2027 年 9 月 10–19 日在北京国家体育场（鸟巢）举行，共 10 个比赛日、13 个场地竞赛单元、50 个小项；票务计划于 2027 年初开售。",
    "highlights": [
      "第 21 届世锦赛，2027 年 9 月 10–19 日在国家体育场（鸟巢）举行，为期 10 天。",
      "设 13 个场地竞赛单元、50 个小项；径赛/田赛决赛全部排在晚场。",
      "6 个公路项目分在 4 个周末上午：男/女半程马拉松竞走 9 月 11 日上午开赛，女子马拉松 9 月 12 日，男子马拉松 9 月 19 日。",
      "票务计划于 2027 年初开售，世界田联票务页已开放预售注册（pre-sale）；世界田联不提供赛事直播。"
    ],
    "schedule": [
      {
        "date": "2027-09-10",
        "label": "赛期首日（具体竞赛单元以官方 Timetable 为准）"
      },
      {
        "date": "2027-09-11",
        "label": "男/女半程马拉松竞走上午开赛（具体时间以官方 Timetable 为准）"
      },
      {
        "date": "2027-09-12",
        "label": "女子马拉松上午举行（具体时间以官方 Timetable 为准）"
      },
      {
        "date": "2027-09-19",
        "label": "男子马拉松上午举行；赛期收官日"
      }
    ],
    "officialLinks": {
      "official": "https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591",
      "schedule": "https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/news/wch-beijing-27-timetable",
      "results": "",
      "tickets": "https://www.worldathletics.org/en/tickets",
      "watch": ""
    },
    "sources": [
      {
        "label": "世界田联 · 北京 2027 世锦赛官网（访问 2026-12-30）",
        "url": "https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591"
      },
      {
        "label": "世界田联 · 北京 2027 世锦赛赛程通稿（2026-11-12）",
        "url": "https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/news/wch-beijing-27-timetable"
      },
      {
        "label": "世界田联 · 票务总入口（页面列 Beijing 27，2027 年初开售）",
        "url": "https://www.worldathletics.org/en/tickets"
      }
    ],
    "verifiedAt": "2026-12-30"
  }
];

export const TRACK_NEWS = [
  {
    "id": "digest-wind-rounding",
    "title": "资料导读：+2.00 合法、+2.03 记 +2.1——风速合规看官方记录值",
    "date": "2026-12-30",
    "sourceName": "HLGDW 资料导读（原创）",
    "sourceUrl": "https://www.worldathletics.org/en/organisation/documents/book-of-rules",
    "summary": "原创规则导读（非官方新闻）：依据世界田联竞赛规则 C1.1 & C2.1，风速读数按 0.1 m/s 向正方向进位记录；因此原始读数 +2.00 合法，而 +2.03 会记为 +2.1 并超出 +2.0 m/s 上限。",
    "points": [
      "进位规则（TR 17.12）：+2.00 → +2.0；+2.01 → +2.1；+2.03 → +2.1；-2.03 → -2.0。",
      "合法上限为 +2.0 m/s：官方值 2.0 合法，2.1 超限。",
      "PB/SB、纪录与达标判定都应使用官方记录值；超风速或缺测不计入 PB/SB，只可进入“全条件最佳”。"
    ],
    "tag": "资料导读",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "digest-combined-vs-ranking-points",
    "title": "资料导读：全能积分和世界排名积分是两套账",
    "date": "2026-12-30",
    "sourceName": "HLGDW 资料导读（原创）",
    "sourceUrl": "https://www.worldathletics.org/en/organisation/documents/technical-information",
    "summary": "原创规则导读（非官方新闻）：全能项目用公式逐项算分、向下取整后相加；世界排名用 2025 版 Scoring Tables 查结果分再加名次分。同一个男子 100m 9.88 秒，全能十项得 1126 分，排名表原始结果分是 1248 分，两者不能混用。",
    "points": [
      "全能积分：径赛 P = a × (b − T)^c，跳跃 P = a × (M − b)^c，投掷 P = a × (D − b)^c，每项向下取整后求和。",
      "世界排名：结果分（查表）+ 名次分 = 表现分；排名分取所选表现分平均值向下取整，另有世界纪录奖励分与风速、下坡等修正。",
      "2025 版世界排名评分表 PDF 注明未经世界田联事先书面许可不得复制或传播；本站只做方法导读，不内嵌整表。"
    ],
    "tag": "资料导读",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "caa-international-event-bidding-rules",
    "title": "中国田径协会关于申办国际田径比赛、国际会议的管理规定",
    "date": "2026-12-29",
    "sourceName": "中国田径协会",
    "sourceUrl": "https://www.athletics.org.cn/bulletin/competition/2026/1229/720648.html",
    "summary": "中国田径协会在官网通知公告（竞赛/裁判员）栏目发布《中国田径协会关于申办国际田径比赛、国际会议的管理规定》；具体管理规定条款以协会原文为准。",
    "points": [
      "发布日期：2026-12-29；发布机构：中国田径协会。",
      "内容为申办国际田径比赛、国际会议的管理规定。",
      "如需申办或了解完整流程，请以协会原文为准。"
    ],
    "tag": "官方公告",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "caa-2027-competition-calendar",
    "title": "关于 2027 年全国田径赛事办赛单位征集结果的公示",
    "date": "2026-12-22",
    "sourceName": "中国田径协会",
    "sourceUrl": "https://www.athletics.org.cn/bulletin/competition/2026/1222/720195.html",
    "summary": "中国田径协会公示 2027 年全国田径赛事办赛单位征集结果（公示期 2026-12-23 至 12-25），附件列出 2027 年室内锦标赛、大奖赛、冠军赛、锦标赛与总决赛的时间地点；属公示稿，最终以协会正式通知为准。",
    "points": [
      "全国室内田径锦标赛：3 月 26–28 日，南昌（Ⅰ 级）。",
      "全国田径大奖赛 4 站（黄石 4/24–25、肇庆 5/8–9、乌鲁木齐 6/5–6、重庆长寿 7/3–4）+ 总决赛 8 月 7–8 日蚌埠；全国田径冠军赛 6 月 19–20 日北京。",
      "全国田径锦标赛：10 月，衢州（Ⅰ 级）。"
    ],
    "tag": "官方公告",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "caa-race-walking-beijing-2027-selection",
    "title": "中国田径协会关于公布《竞走项目参加 2027 年北京世界田径锦标赛选拔办法》的通知",
    "date": "2026-12-22",
    "sourceName": "中国田径协会",
    "sourceUrl": "https://www.athletics.org.cn/bulletin/competition/2026/1222/720190.html",
    "summary": "中国田径协会公布竞走项目参加 2027 年北京世界田径锦标赛的选拔办法；通知列于协会官网通知公告（竞赛/裁判员）栏目，具体选拔条件与程序以通知原文为准。",
    "points": [
      "发布机构：中国田径协会；发布日期：2026-12-22。",
      "内容为竞走项目参加 2027 年北京世锦赛的选拔办法。",
      "其他项目的选拔办法与参赛名单以中国田协后续公告为准。"
    ],
    "tag": "官方公告",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "wa-ratified-hodgkinson-800m-short-track",
    "title": "Ratified: Hodgkinson's world 800m short track record",
    "date": "2026-12-15",
    "sourceName": "世界田联（World Athletics）· Press releases",
    "sourceUrl": "https://www.worldathletics.org/en/news/press-releases/ratified-world-record-keely-hodgkinson-800m-short-track",
    "summary": "世界田联新闻稿确认批准 Keely Hodgkinson 的女子 800 米短道世界纪录；世界田联纪录页核验日显示该成绩为 1:54.87，2026-02-19 在法国 Liévin 创造。",
    "points": [
      "项目：女子 800m 短道（short track）；成绩 1:54.87。",
      "运动员：Keely Hodgkinson（GBR，2002 年出生）。",
      "核验日纪录页将其列在世界纪录中；纪录页保留 “* Pending ratification（待批准）” 标记，未批准成绩不应视为正式纪录。"
    ],
    "tag": "官方公告",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "wa-book-of-rules-c1-c2-2026-12-03",
    "title": "规则文档更新：C1.1 & C2.1 竞赛规则与技术规则（页面 Updated 2026-12-03）",
    "date": "2026-12-03",
    "sourceName": "世界田联（World Athletics）· Book of Rules",
    "sourceUrl": "https://www.worldathletics.org/en/organisation/documents/book-of-rules",
    "summary": "世界田联 Book of Rules 页面所列《C1.1 & C2.1 - Competition Rules & Technical Rules》标注 Updated 2026-12-03，是核验日页面内最新的核心竞赛文档；规则以官方页面标注的最新 Updated 日期版本为准。",
    "points": [
      "同一页面还列有 C2.1A 鞋类规则（2026-04-20 生效，页面 Updated 2026-03-19）、C1.6 标牌路跑规程（Updated 2026-08-03）等文档。",
      "核验日页面内文档记录均带 Updated 日期；引用具体条款前应核对最新版本。",
      "规则 PDF 托管在 images.worldathletics.org，页面与链接可匿名访问。"
    ],
    "tag": "规则解读",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "beijing-2027-timetable",
    "title": "北京 2027 世锦赛赛程通稿：9 月 10–19 日，13 个场地竞赛单元、50 个小项",
    "date": "2026-11-12",
    "sourceName": "世界田联（World Athletics）",
    "sourceUrl": "https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/news/wch-beijing-27-timetable",
    "summary": "世界田联公布北京 2027 世界田径锦标赛赛程：2027 年 9 月 10–19 日在国家体育场（鸟巢）举行，10 天、13 个场地竞赛单元、50 个小项；径赛/田赛决赛全部排在晚场，6 个公路项目分在 4 个周末上午。",
    "points": [
      "女子马拉松 9 月 12 日、男子马拉松 9 月 19 日；男/女半程马拉松竞走 9 月 11 日上午开赛。",
      "票务计划于 2027 年初开售，世界田联票务页已开放预售注册。",
      "具体竞赛单元与发枪时间以官方 Timetable 为准。"
    ],
    "tag": "官方公告",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "la28-qualification",
    "title": "世界田联发布 LA28 奥运会田径资格体系（2026-11-09 版）",
    "date": "2026-11-10",
    "sourceName": "世界田联（World Athletics）",
    "sourceUrl": "https://www.worldathletics.org/en/competitions/olympic-games/news/qualification-system-la28-olympic-games",
    "summary": "世界田联公布 2028 洛杉矶奥运会田径资格体系与参赛标准（PDF 版本 2026-11-09，新闻发布 2026-11-10）：约 40% 通过达标、60% 通过世界排名；若达标人数超过配额，只取窗口内最好成绩填满配额。",
    "points": [
      "男子 100m 达标线 9.93、女子 100m 10.96；男子十项全能 8650 分、女子七项全能 6550 分。",
      "一般项目窗口 2027-06-19 至 2028-06-18；10,000m、全能、竞走、接力 2026-12-19 至 2028-06-18；马拉松 2026-11-01 至 2028-04-30。",
      "年龄分档：20 岁及以上可报任一项目，16–19 岁可报除马拉松外项目，未满 16 岁不得参赛（以比赛当年 12 月 31 日为准）。"
    ],
    "tag": "官方公告",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "wanda-diamond-league-2027-calendar",
    "title": "世界田联公布 2027 万达钻石联赛赛历：5 月 7 日多哈揭幕，8 月 25–26 日苏黎世总决赛",
    "date": "2026-10-13",
    "sourceName": "世界田联（World Athletics）",
    "sourceUrl": "https://worldathletics.org/en/competitions/diamond-league/news/wanda-diamond-league-2027-calendar",
    "summary": "2027 赛季万达钻石联赛将于 2027 年 5 月 7 日从多哈开幕，8 月 25–26 日在苏黎世举行总决赛；这是第 18 个赛季，共 15 个城市、14 个分站加 1 场总决赛，覆盖四大洲。",
    "points": [
      "中国两站：5 月 15 日上海/柯桥、5 月 22 日厦门。",
      "分站前 8 名按 8/7/6/5/4/3/2/1 计分；田赛前 6、100–800 米前 8、1500 米及以上前 10 晋级总决赛。",
      "总决赛为 winner-takes-all，冠军获钻石奖杯与世锦赛外卡（附条件）。"
    ],
    "tag": "官方公告",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "beijing-2027-qualification",
    "title": "北京 2027 世锦赛资格体系发布：约 40% 达标 + 60% 世界排名",
    "date": "2026-05-20",
    "sourceName": "世界田联（World Athletics）",
    "sourceUrl": "https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/news/qualification-system-world-athletics-championships-beijing-27",
    "summary": "世界田联发布《北京 2027 世界田径锦标赛资格体系与参赛标准（2026 年 5 月版）》：约 40% 名额通过成绩达标、60% 通过世界排名产生；达标不等于入选，最终参赛名单由各会员协会按选拔办法确定。",
    "points": [
      "男子 100m 达标线 9.95、女子 100m 10.96；男子十项全能 8620 分、女子七项全能 6550 分。",
      "一般项目达标窗口 2026-08-23 至 2027-08-22；10,000m、竞走、全能、接力为 2026-02-23 至 2027-08-22；马拉松为 2025-11-03 至 2027-05-02。",
      "需测风项目超风速/缺测、手计时（100m、200m、400m、800m、100mH/110mH、400mH、4×100m 等）以及 200m 及以上短道成绩不用于达标；达标赛事限 Category C 及以上。"
    ],
    "tag": "官方公告",
    "verifiedAt": "2026-12-30"
  },
  {
    "id": "wa-world-rankings-criteria-2026",
    "title": "规则页标注：世界排名规则基础版自 2026 年 1 月 1 日起施行（核验日 2026-12-30）",
    "date": "2026-01-01",
    "sourceName": "世界田联（World Athletics）· World Rankings Criteria",
    "sourceUrl": "https://www.worldathletics.org/en/stats/world-rankings/basics",
    "summary": "世界田联世界排名规则页（Basics）标注“In force from 1 January 2026”。排名采用另一套评分体系：结果分（查表）+ 名次分 = 表现分，再按项目组取规定时间窗内的表现分计算排名分；与全能项目积分公式不是同一体系。",
    "points": [
      "结果分使用最新版《World Athletics Scoring Tables of Athletics》（当前 2025 版）查表；两项成绩之间取较低分。",
      "表现分 = 结果分 + 名次分；排名分 = 所选表现分平均值向下取整（世界纪录另有奖励分），并列时依次比较所用表现分的最佳、次佳等。",
      "低年龄组规格的器械/栏高取得的结果、中段分段时间不计入排名；具体项目组时间窗与名次分表以官方各分节为准。"
    ],
    "tag": "规则解读",
    "verifiedAt": "2026-12-30"
  }
];

export const TRACK_OFFICIAL_LINKS = [
  {
    "name": "世界田联官网首页（World Athletics）",
    "url": "https://www.worldathletics.org/en",
    "category": "world",
    "note": "官方门户；正式栏目统一在 /en/ 下，旧链接会跳转到 /en/。核验日页面顶部显示改版提示。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · Calendar & Results",
    "url": "https://www.worldathletics.org/en/competitions/calendar-results",
    "category": "world",
    "note": "日历与结果同页两栏：Upcoming 与 Results（?toggle=results）；单场结果有独立 URL。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · Results 列表",
    "url": "https://www.worldathletics.org/en/competitions/calendar-results/index?toggle=results",
    "category": "world",
    "note": "赛果列表；核验日页面显示 36602 条结果，数量会随官网更新变化。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · Records（纪录）",
    "url": "https://www.worldathletics.org/en/stats/records",
    "category": "world",
    "note": "世界纪录、世界 U20 纪录、奥运会纪录等筛选；保留 “* Pending ratification” 待批准标记。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · World Rankings（世界排名）",
    "url": "https://www.worldathletics.org/en/stats/world-rankings",
    "category": "world",
    "note": "世界排名与赛事表现排名入口；核验日页面标注 As of: 22 DEC 2026，官方未声明刷新周期。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · World Rankings Criteria（Basics）",
    "url": "https://www.worldathletics.org/en/stats/world-rankings/basics",
    "category": "world",
    "note": "排名规则基础版，页面标注 In force from 1 January 2026。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · Book of Rules（规则手册）",
    "url": "https://www.worldathletics.org/en/organisation/documents/book-of-rules",
    "category": "world",
    "note": "C1.1 & C2.1 竞赛规则与技术规则页面 Updated 2026-12-03；以页面最新 Updated 日期为准。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · Statistics（统计中心）",
    "url": "https://www.worldathletics.org/en/stats",
    "category": "world",
    "note": "Top lists、Records、World rankings、Road to Beijing 27 等入口；官网没有独立命名的 Data Hub 页面。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · Technical information（评分表与规则文档）",
    "url": "https://www.worldathletics.org/en/organisation/documents/technical-information",
    "category": "world",
    "note": "Scoring Tables of Athletics（2025 修订版）与 Combined Events 评分表 PDF 入口；排名评分表受版权保护。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · News（新闻）",
    "url": "https://www.worldathletics.org/en/news",
    "category": "world",
    "note": "官方新闻、新闻稿、前瞻与特写；核验日列表最新条目日期为 29/12/2026。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · 会员协会名录",
    "url": "https://www.worldathletics.org/en/organisation/our-organisation/structure/member-federations",
    "category": "world",
    "note": "214 个会员协会，按六大区切换查看（核验日实测计数）。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "中国田径协会官网",
    "url": "https://www.athletics.org.cn/",
    "category": "china",
    "note": "国内田径主信源；通知公告、新闻资讯、竞赛工作与成绩查询入口。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "中国田协 · 通知公告",
    "url": "https://www.athletics.org.cn/bulletin/",
    "category": "china",
    "note": "官方公告汇总，含竞赛、青少、反兴奋剂、大众等分类。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "中国田协 · 竞赛工作",
    "url": "https://www.athletics.org.cn/event/",
    "category": "china",
    "note": "竞赛通知、竞赛规程、田径纪录、标准与认证、裁判员管理。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "中国田协 · 竞赛规程列表",
    "url": "https://www.athletics.org.cn/event/jsgc/",
    "category": "china",
    "note": "各年度全国田径赛事竞赛规程 PDF 入口。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "中国田协 · 2027 年全国田径赛事办赛单位征集结果公示",
    "url": "https://www.athletics.org.cn/bulletin/competition/2026/1222/720195.html",
    "category": "china",
    "note": "2026-12-22 公示（公示期 12/23–12/25）；2027 赛历为公示稿，以协会最终通知为准。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "全国田径竞赛管理系统（成绩查询）",
    "url": "https://athletics.fairplaycloud.com/",
    "category": "china",
    "note": "中国田协官网“近期赛事/成绩查询”指向的外部系统；SPA，查询是否免登录未逐项验证。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "国家体育总局",
    "url": "https://www.sport.gov.cn/",
    "category": "governing",
    "note": "体育主管部门官网。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "亚洲田径协会（AAA）官网",
    "url": "https://www.asianathletics.com/",
    "category": "governing",
    "note": "亚洲田径管理机构；2027 亚锦赛日历与成绩档案入口。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "亚洲奥林匹克理事会（OCA）",
    "url": "https://oca.asia/",
    "category": "governing",
    "note": "亚洲最高级别综合运动会主办机构；旧域 ocasia.org 已无法解析（核验日）。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · 北京 2027 世锦赛官网",
    "url": "https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591",
    "category": "event",
    "note": "第 21 届世锦赛，2027-09-10 至 09-19；旧短链 beijing27 会 302 到此。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · 北京 2027 世锦赛赛程通稿",
    "url": "https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/news/wch-beijing-27-timetable",
    "category": "event",
    "note": "2026-11-12 发布；赛期 10 天、13 个场地竞赛单元、50 个小项。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "世界田联 · 票务总入口",
    "url": "https://www.worldathletics.org/en/tickets",
    "category": "event",
    "note": "页面列 Beijing 27，标注 2027 年初开售、可注册预售。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "万达钻石联赛官网",
    "url": "https://www.diamondleague.com/",
    "category": "event",
    "note": "2027 赛季为第 18 个赛季，15 个城市、14 个分站加 1 场总决赛。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "万达钻石联赛 · Calendar 2027",
    "url": "https://www.diamondleague.com/calendar/",
    "category": "event",
    "note": "2027 分站与总决赛日期：5 月 7 日多哈揭幕，8 月 25–26 日苏黎世总决赛。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "万达钻石联赛 · Results",
    "url": "https://www.diamondleague.com/results-standings/results/",
    "category": "event",
    "note": "分站成绩与总决赛结果入口。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "万达钻石联赛 · Tickets & Hospitality",
    "url": "https://www.diamondleague.com/about/tickets-hospitality/",
    "category": "event",
    "note": "各站票务汇总；核验日 2027 年多数分站显示 Not Available，英国伦敦与苏黎世显示可在线购票。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "万达钻石联赛 · Where to Watch",
    "url": "https://www.diamondleague.com/where-to-watch/",
    "category": "event",
    "note": "官方转播信息入口；各地区版权与可用性以页面为准。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "万达钻石联赛 · Rules & Format",
    "url": "https://www.diamondleague.com/about/rules-format/",
    "category": "event",
    "note": "积分、晋级与外卡规则；页面仍含 2025 总决赛旧文，日期以 Calendar 2027 为准。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "亚洲田径协会 · 2027 赛事日历",
    "url": "https://www.asianathletics.com/calendar",
    "category": "event",
    "note": "含第 27 届亚洲田径锦标赛厦门站条目。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "亚洲田径协会 · 第 27 届亚洲田径锦标赛（厦门 2027）",
    "url": "https://www.asianathletics.com/calendar/63",
    "category": "event",
    "note": "2027-05-28 至 06-02 在厦门举行（亚田联日历）。",
    "verifiedAt": "2026-12-30"
  },
  {
    "name": "亚洲田径协会 · 成绩档案",
    "url": "https://www.asianathletics.com/results",
    "category": "event",
    "note": "1973 年至今亚洲田径大赛成绩档案（PDF 下载）。",
    "verifiedAt": "2026-12-30"
  }
];
