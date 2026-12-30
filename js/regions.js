// 沿用 3.0 的官方页面及附件核实记录。核实日期不代表场馆今天开放或赛事已开始报名。
// 只收录合肥；未核实到官方依据的城市、场馆、协会与赛事不写入。
// 字段约定：slug/code/name/province/kind/timezone/intro/verifiedAt/official/venues/events/coverage/notes。

export const REGIONS_UPDATED = '2026-12-30';

const VERIFIED_AT = '2026-12-30';
const XINHUA_STREET_TOUR = 'https://tiyu.ah.gov.cn/jhtx/mtgz/123034771.html';
const OPEN_SUMMARY_2025 = 'https://tiyu.ah.gov.cn/jhtx/tzgg/122699401.html';
const CAA_VENUE_LIST = 'https://www.athletics.org.cn/bulletin/others/2026/0106/682492.html';
const CAA_EVENTS_2027 = 'https://www.athletics.org.cn/bulletin/competition/2026/1222/720195.html';

export const REGIONS = [
  {
    slug: 'hefei',
    code: 'CN-AH-HF',
    name: '合肥',
    nameEn: 'Hefei',
    province: '安徽',
    kind: 'city',
    timezone: 'Asia/Shanghai',
    intro: '查合肥的田径场和开放公告，\n把本地比赛存进日历。',
    verifiedAt: VERIFIED_AT,
    official: [
      {
        name: '安徽省体育局',
        purpose: '主管部门',
        url: 'https://tiyu.ah.gov.cn/',
        type: '官网',
        note: '省级体育政策与场馆信息。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省体育局 · 通知公告',
        purpose: '查开放与公示',
        venueNotices: true,
        url: 'https://tiyu.ah.gov.cn/jhtx/tzgg/index.html',
        type: '官方栏目',
        note: '查公共场馆开放汇总、赛事通知和运动员技术等级公示。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省体育局 · 竞技体育',
        purpose: '查竞技体育',
        url: 'https://tiyu.ah.gov.cn/tyzh/jjty/index.html',
        type: '官方栏目',
        note: '看省内竞技体育动态和项目工作信息。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省体育局 · 青少年体育',
        purpose: '查青少年赛事',
        url: 'https://tiyu.ah.gov.cn/tyzh/jjty/qsnty/index.html',
        type: '官方栏目',
        note: '查省青少年体育比赛消息。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省体育局 · 市县报道',
        purpose: '查合肥动态',
        url: 'https://tiyu.ah.gov.cn/jhtx/sxbd/index.html',
        type: '官方栏目',
        note: '查合肥及省内各地的体育新闻。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省田径协会',
        purpose: '赛事承办',
        url: XINHUA_STREET_TOUR,
        type: '官方代证',
        note: '参与承办 2025 年中国田径街头巡回赛合肥站。独立官网待核实。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '合肥市体育局',
        purpose: '赛事承办',
        url: XINHUA_STREET_TOUR,
        type: '官方代证',
        note: '参与承办 2025 年中国田径街头巡回赛合肥站。市局官网待复核。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省田径游泳运动管理中心',
        purpose: '项目管理',
        url: 'https://tiyu.ah.gov.cn/jhtx/tzgg/123499081.html',
        type: '官方代证',
        note: '省体育局直属单位。可在省局 2026 年招聘公示查核单位名称。',
        verifiedAt: VERIFIED_AT
      }
    ],
    venues: [
      {
        id: 'ah-people-stadium',
        area: '宣城路',
        address: '合肥市安徽省体育局大院西部',
        track: '国际标准田径场',
        sourceLabel: '2018 年开放方案',
        moreSource: { url: OPEN_SUMMARY_2025, label: '2025 年春节开放汇总' },
        name: '安徽省人民体育场（安徽省体育场）',
        kind: '省级公共体育场',
        operator: '安徽省体育局（省体育局大院公共体育场馆）',
        url: 'https://tiyu.ah.gov.cn/jhtx/tzgg/118402051.html',
        athleticsEvidence: '2018 年开放方案列出田径场。2020 年公告曾指定宣城路大门，2025 年春节汇总只列健身走，跑道使用和入口请提前确认。',
        note: '开放时段和收费待核实。',
        verifiedAt: VERIFIED_AT
      },
      {
        id: 'feixi-fitness-center',
        area: '肥西县',
        address: '合肥市肥西县上派镇中派路',
        track: '400 米 · 预制型',
        sourceLabel: '2025 年春节开放汇总',
        moreSource: { url: CAA_VENUE_LIST, label: '中国田协验收名录' },
        name: '肥西县全民健身中心',
        kind: '县级全民健身中心',
        url: OPEN_SUMMARY_2025,
        athleticsEvidence: '2023-10-23 通过中国田协二类场地验收，编号 CAC-AⅡ-2023-10174。2025 年春节汇总列有室外田径场。',
        note: '开放时段和收费待核实。',
        verifiedAt: VERIFIED_AT
      },
      {
        id: 'yaohai-fitness-center',
        area: '瑶海区',
        address: '合肥市瑶海区郎溪路与乐水路交口东北角',
        track: '田径场',
        sourceLabel: '2025 年春节开放汇总',
        name: '瑶海区全民健身中心',
        kind: '区级全民健身中心',
        url: OPEN_SUMMARY_2025,
        athleticsEvidence: '2025 年春节开放汇总列有田径场。跑道长度和场地等级待核实。',
        note: '开放时段和收费待核实。',
        verifiedAt: VERIFIED_AT
      },
      {
        id: 'lujiang-fitness-center',
        area: '庐江县',
        address: '合肥市庐江县黄山南路 1-105 号',
        track: '田径场',
        sourceLabel: '2025 年春节开放汇总',
        name: '庐江全民健身中心',
        kind: '县级全民健身中心',
        url: OPEN_SUMMARY_2025,
        athleticsEvidence: '2025 年春节开放汇总列有田径场。跑道长度和场地等级待核实。',
        note: '开放时段和收费待核实。',
        verifiedAt: VERIFIED_AT
      },
      {
        id: 'chaohu-sports-center',
        area: '巢湖市',
        address: '巢湖市健康西路与体育大道交口（体育馆位置）',
        track: '400 米 · 混合型',
        sourceLabel: '中国田协验收名录',
        moreSource: { url: OPEN_SUMMARY_2025, label: '2025 年春节开放汇总' },
        name: '巢湖市体育中心',
        kind: '市级综合体育中心（田径场）',
        url: CAA_VENUE_LIST,
        athleticsEvidence: '2024-04-03 通过中国田协二类场地验收，编号 CAC-AⅡ-2024-04045。田径场入口待核实。',
        note: '仅供定位参考，田径场单独开放安排待核实。',
        verifiedAt: VERIFIED_AT
      }
    ],
    events: [
      {
        slug: '2027-indoor-athletics-gp-1-pole-vault-hefei',
        name: '全国室内田径大奖赛（1）分站赛-撑竿跳高',
        date: '2027-03-04',
        endDate: '2027-03-05',
        publishedAt: '2026-12-22',
        status: '办赛公示',
        discipline: '撑竿跳高',
        calendar: true,
        location: '合肥',
        url: CAA_EVENTS_2027,
        sourceName: '中国田径协会官网',
        verifiedAt: VERIFIED_AT,
        note: '中国田协公示附件列为Ⅱ级，WA 积分 D。具体场馆、开赛时刻和报名安排请查后续竞赛规程。'
      },
      {
        slug: '2025-hefei-marathon',
        name: '2025 合肥马拉松（“奔跑江淮”城市马拉松赛合肥站）',
        date: '2025-11-09',
        location: '合肥骆岗公园（起点）',
        url: 'https://tiyu.ah.gov.cn/jhtx/mtgz/123172371.html',
        sourceName: '安徽省体育局官网（转载《安徽日报》）',
        verifiedAt: VERIFIED_AT,
        note: '已结束。报道载明赛事于 2025-11-09 7:30 在骆岗公园开跑，中国田径协会认证，安徽省体育局、合肥市人民政府共同主办。'
      },
      {
        slug: '2025-china-athletics-street-tour-hefei',
        name: '2025 中国田径街头巡回赛合肥站',
        date: '2025-08-23',
        location: '合肥骆岗公园',
        url: XINHUA_STREET_TOUR,
        sourceName: '安徽省体育局官网（转载新华社）',
        verifiedAt: VERIFIED_AT,
        note: '已结束。新华社 2025-08-23 电：比赛由中国田径协会、安徽省体育局主办，安徽省田径协会、合肥市体育局、包河区人民政府承办；在由老机场改造的骆岗公园举行，设男子、女子撑竿跳高。'
      },
      {
        slug: '2025-national-race-walking-gp-stage-2-hefei',
        name: '2025 年全国竞走大奖赛（第 2 站）暨竞走单项赛（第 1 站）暨东京世锦赛选拔赛',
        date: '2025-03-29',
        location: '合肥骆岗公园',
        url: 'https://tiyu.ah.gov.cn/jhtx/mtgz/122785351.html',
        sourceName: '安徽省体育局官网（转载新华社）',
        verifiedAt: VERIFIED_AT,
        note: '已结束。新华社报道比赛在安徽合肥骆岗公园举行，图片说明标注比赛日期为 3 月 29 日。'
      }
    ],
    coverage: {
      scope: '合肥市域（含市辖区、肥东县、肥西县、长丰县、庐江县与巢湖市）',
      dimensions: ['官方机构', '公共田径场地', '已核实赛事'],
      includes: '省、市体育主管部门与省级田径协会的官方页面或官方代证，公共体育场、全民健身中心与体育中心的田径场，中国田径协会及安徽省体育局官方公示的赛事。',
      excludes: '商业培训机构、跑步俱乐部、票务与报名代理，以及未找到官方页面或官方文件的场馆与赛事。',
      reviewCycle: '机构与场馆基础资料每季度复核一次；赛事、赛历与官方公告发布后及时复核。',
      updateNote: '本次核验日期 2026-12-30；记录数量由数据自动统计。'
    },
    notes: [
      '场地验收说明跑道规格，往年节假日开放汇总仅供定位。出发前请核对当日开放时段、费用和入场要求。',
      '省体育局转载报道可证明机构参与办赛。未核实的独立官网不单列。',
      '赛历按合肥当地比赛日记录。公示计划可能调整，日历文件不会自动更新。'
    ]
  }
];
