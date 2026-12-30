// 地区资料：每条外部事实均来自 2026-12-30 实际访问核验的官方页面或官方附件。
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
    province: '安徽',
    kind: 'city',
    timezone: 'Asia/Shanghai',
    intro: '合肥是安徽省省会，安徽省体育局官网及其公示文件是本地田径信息的主要官方来源，中国田径协会公示的 2027 年全国室内田径大奖赛（1）分站赛-撑竿跳高也落在合肥。本页只整理能在官方页面上核实的机构、公共田径场地与赛事，不写未经验证的开放时间、收费与报名承诺。',
    verifiedAt: VERIFIED_AT,
    official: [
      {
        name: '安徽省体育局',
        url: 'https://tiyu.ah.gov.cn/',
        type: '官网',
        note: '安徽省体育局官方网站；2026-12-30 核验首页可访问（标题“安徽省体育局”），本页场馆与赛事信息多引自该站及其栏目。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省体育局 · 通知公告',
        url: 'https://tiyu.ah.gov.cn/jhtx/tzgg/index.html',
        type: '官方栏目',
        note: '赛事公示、公共体育场馆开放信息汇总与运动员技术等级公示的发布栏目，页面标题“通知公告_安徽省体育局”。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省体育局 · 竞技体育',
        url: 'https://tiyu.ah.gov.cn/tyzh/jjty/index.html',
        type: '官方栏目',
        note: '竞技体育工作栏目，页面标题“竞技体育_安徽省体育局”；青少年体育子栏目另列。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省体育局 · 青少年体育',
        url: 'https://tiyu.ah.gov.cn/tyzh/jjty/qsnty/index.html',
        type: '官方栏目',
        note: '青少年体育栏目，页面标题“青少年体育_安徽省体育局”，含省青少年体育赛事动态。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省体育局 · 市县报道',
        url: 'https://tiyu.ah.gov.cn/jhtx/sxbd/index.html',
        type: '官方栏目',
        note: '市县体育动态栏目，页面标题“市县报道_安徽省体育局”，合肥本地体育新闻见于该栏目。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省田径协会',
        url: XINHUA_STREET_TOUR,
        type: '官方代证',
        note: '未核实到协会独立官网。安徽省体育局官网转载的新华社报道（2025-08-23 中国田径街头巡回赛合肥站）写明该协会为承办单位，以此代证其公开身份；不提供未核实的独立网址。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '合肥市体育局',
        url: XINHUA_STREET_TOUR,
        type: '官方代证',
        note: '安徽省体育局官网“市体育局网站”链接列表给出其官网地址 http://tyj.hefei.gov.cn/，但 2026-12-30 直接访问返回 521 人机校验、未能读取正文，因此不把该地址列为已核验链接；此处用省体育局官网转载报道代证其作为赛事承办单位的公开信息。',
        verifiedAt: VERIFIED_AT
      },
      {
        name: '安徽省田径游泳运动管理中心',
        url: 'https://tiyu.ah.gov.cn/jhtx/tzgg/123499081.html',
        type: '官方代证',
        note: '安徽省体育局直属的田径、游泳项目管理单位；未核实到独立官网，本链接为省体育局官网发布的该中心 2026 年公开招聘拟聘人员情况公示。',
        verifiedAt: VERIFIED_AT
      }
    ],
    venues: [
      {
        id: 'ah-people-stadium',
        name: '安徽省人民体育场（安徽省体育场）',
        kind: '省级公共体育场',
        operator: '安徽省体育局（省体育局大院公共体育场馆）',
        url: 'https://tiyu.ah.gov.cn/jhtx/tzgg/118402051.html',
        athleticsEvidence: '安徽省体育局官网《安徽省体育场2018年开放工作方案》写明场内设国际标准田径场一块、国际标准足球场一块，可满足国际单项赛事和国内专业赛事活动需求，开放项目含田径；省体育局 2025 年春节开放汇总表列“安徽省人民体育场”开放健身走。',
        note: '位于合肥市安徽省体育局大院内西部（2018 年方案来源署名“安徽省体育场”；2020 年省体育局公告写明体育场从宣城路大门进出）。本页不沿用 2018/2020 年的开放时段与收费，出行前请查省体育局最新公告。',
        verifiedAt: VERIFIED_AT
      },
      {
        id: 'feixi-fitness-center',
        name: '肥西县全民健身中心',
        kind: '县级全民健身中心',
        url: OPEN_SUMMARY_2025,
        athleticsEvidence: '安徽省体育局《安徽省公共体育场馆2025年春节假期免费或低收费开放信息汇总》附件列明该中心的室外田径场与田径场；中国田径协会《2021-2025年田径场地验收合格名录（安徽省）》列“肥西全民健身中心”（编号 CAC-AⅡ-2023-10174，二类，400 米，预制型，2023-10-23 验收）。',
        note: '地址：合肥市肥西县上派镇中派路（省体育局 2025 年开放汇总表）。开放日期与收费以场馆及主管部门最新公告为准。',
        verifiedAt: VERIFIED_AT
      },
      {
        id: 'yaohai-fitness-center',
        name: '瑶海区全民健身中心',
        kind: '区级全民健身中心',
        url: OPEN_SUMMARY_2025,
        athleticsEvidence: '安徽省体育局《安徽省公共体育场馆2025年春节假期免费或低收费开放信息汇总》附件列明该中心开放“田径场”。',
        note: '地址：合肥市瑶海区郎溪路与乐水路交口东北角（省体育局 2025 年开放汇总表）。本次未核实到该场地在中国田径协会验收名录中的记录，开放安排以场馆最新公告为准。',
        verifiedAt: VERIFIED_AT
      },
      {
        id: 'lujiang-fitness-center',
        name: '庐江全民健身中心',
        kind: '县级全民健身中心',
        url: OPEN_SUMMARY_2025,
        athleticsEvidence: '安徽省体育局《安徽省公共体育场馆2025年春节假期免费或低收费开放信息汇总》附件列明该中心开放“田径场”。',
        note: '地址：合肥市庐江县黄山南路1-105号（省体育局 2025 年开放汇总表）。本次未核实到该场地在中国田径协会验收名录中的记录，开放安排以场馆最新公告为准。',
        verifiedAt: VERIFIED_AT
      },
      {
        id: 'chaohu-sports-center',
        name: '巢湖市体育中心',
        kind: '市级综合体育中心（田径场）',
        url: CAA_VENUE_LIST,
        athleticsEvidence: '中国田径协会《2021-2025年田径场地验收合格名录（安徽省）》列“巢湖市体育中心”（编号 CAC-AⅡ-2024-04045，二类，400 米，混合型，2024-04-03 验收）；安徽省体育局 2025 年春节开放汇总表列“巢湖市体育中心体育馆”位于健康西路与体育大道交口处。',
        note: '中国田径协会验收名录只列场地名称与验收参数，未列详细地址；表中的地址来自省体育局 2025 年开放汇总的“巢湖市体育中心体育馆”条目。本次未核实田径场单独开放安排。',
        verifiedAt: VERIFIED_AT
      }
    ],
    events: [
      {
        slug: '2027-indoor-athletics-gp-1-pole-vault-hefei',
        name: '全国室内田径大奖赛（1）分站赛-撑竿跳高',
        date: '2027-03-04',
        location: '合肥',
        url: CAA_EVENTS_2027,
        sourceName: '中国田径协会官网',
        verifiedAt: VERIFIED_AT,
        note: '中国田径协会《关于2027年全国田径赛事办赛单位征集结果的公示》（2026-12-22）附件：办赛时间 3 月 4-5 日，地点合肥，Ⅱ 级，WA 积分 D，可达等级健将；公示期 2026-12-23 至 12-25，公示期满无异议即时生效。'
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
      '核实方式：2026-12-30 直接访问安徽省体育局官网、中国田径协会官网及其附件（Excel、PDF），逐条核对页面标题、发布机构与正文；只收录可访问、可印证的官方来源，不收录百科、聚合站与自媒体。',
      '合肥市体育局：官网地址由安徽省体育局官网“市体育局网站”栏目链接列表确认为 http://tyj.hefei.gov.cn/；核实当日直接请求返回 521（JS 人机校验），未能读取正文，因此本页用省体育局官网转载报道代证其公开活动，未把该地址列为已核验链接。',
      '安徽省田径协会、合肥市体育局：通过安徽省体育局官网转载的新华社报道（2025-08-23 中国田径街头巡回赛合肥站承办单位）代证；未核实到协会独立官网，也未核实到合肥市田径协会的官方名录或页面，故均未收录其独立网址。',
      '2027 年全国室内田径大奖赛（1）分站赛-撑竿跳高来自中国田径协会 2026-12-22 公示附件；2025 年的三场赛事均已结束，只作历史记录展示。页面“近期赛事”只展示日期未到的已核实赛事。',
      '合肥体育中心、合肥奥体中心本次未核实到其田径场地官方页面或田径开放记录，故未收入场馆列表；安徽省体育局 2025 年春节开放汇总表中“合肥体育中心”只列出游泳、篮球项目。',
      '2026 年安徽省青少年田径锦标赛、冠军赛：省体育局官网可见拟授予运动员技术等级称号的公示，但公开页面未载明办赛地点为合肥，因此未计入合肥本地赛事。中国田径协会验收名录中的多所高校与中学田径场未作为公共场馆收录。',
      '场馆开放时间、收费与赛事报名安排会调整：本页不提供“免费开放”“可预约”“报名中”等承诺，也不转载往年的开放时段与收费，出行或报名前请以官方最新公告为准。',
      '纠错：如发现链接失效、名称有误或掌握可核验的官方来源，请到站内“联系与反馈”页选择“意见反馈”，写明条目名称与来源链接。'
    ]
  }
];
