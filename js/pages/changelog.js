import { getData } from '../api.js';
import { esc } from '../utils.js';

const refinement = {
  version: 'V1.1', date: '2027-01-01', title: '一眼找到下一站',
  changes: [
    '首页定格在冲线一刻。向下滑，选一个世界，或直接翻开创刊号。',
    '好物和模型分批展示，搜索覆盖完整目录。从详情返回，继续看刚才那一项。',
    '起跑反应有了独立练习页。到 V1 导览，点选五个姓氏，看看工作室名字的由来。',
    '竞技场收起次要参数。城市指南、期刊和个人空间的常用入口更集中。'
  ]
};

const v1 = {
  version: 'V1', date: '2027-01-01', title: 'BEYOND THE FINISH.',
  changes: [
    '终点之外，世界才刚刚开始。沿五色丝带，走进竞技场、实验室、世界、创作和期刊。',
    '把一场百米拆成分段，或把接力棒交给朋友。到实验室，从发令信号一路追到终点读数。',
    '在地球上找一座城市，对照当地时间，打开一篇城市指南。',
    '从我的空间回到上次的阅读和创作，也能导出本机记录。'
  ]
};

const current = {
  version: 'v5.0', date: '2026-12-31', title: '第九道',
  changes: [
    '输入百米成绩，拖动时间轴，看看博尔特冲线时你跑到了哪里。也能和过去的自己比一场。',
    '沿着场馆与比赛探索城市，在本机护照里记下足迹。',
    '读原创互动专题，下载离线使用的训练表格。'
  ]
};

const fourth = {
  version: 'v4.0', date: '2026-12-31', title: '我的节奏',
  changes: [
    '在首页试一次起跑反应。看见信号再点，比较自己的最佳和中位数。',
    '训练日记录每一组，回看周跑量和成绩变化。选中一条，就能带去更新个人最佳。',
    '从我的空间制作节奏卡。用自己的训练照调整取景，或选纯黑背景，再保存竖版或横版。',
    '在 AI 决策台填入用量、价格和实测速度，把比较结果导出为图片或 Markdown。',
    '增加黑曜 8K 壁纸、合肥场馆指南、周刊专题和来源与许可。'
  ]
};

const studio = {
  version: 'v3.1', date: '2026-12-30', title: 'SET THE PACE.',
  changes: [
    '黑底五色丝带标志开场，直达田径、AI 和创作。每个标签页只播放一次，开启减少动态效果时跳过。',
    '返回时回到上次浏览的位置。导航按任务分组，手机也能一键回到上一页。',
    '更新分享海报、纪念号码布、壁纸和链接预览，让每次分享都带上 HLGDW。',
    '更新六款好物的封面与细节，调整训练表、规则卡和第三辑壁纸。'
  ]
};

const third = {
  version: 'v3.0', date: '2026-12-30', title: '田径资料台与 AI 动态',
  changes: [
    '首页改为五章叙事，启用「五色分道 · 注释系统」与品牌海报。',
    '新增田径资料台，收纳规则卡、赛事详情、官方入口与导读；AI 栏目新增 AI 动态、模型雷达与需求组合。',
    '新增合肥地区页，以及隐私与数据说明、内容准则、制作手记页面。',
    '全站共用搜索；修复好物空态与个人成绩到号码布的示例态，AI 选型结果可直接带入工作流。',
    '修复 /api/status 与 /api/ping 的冷启动响应。',
    '好物从 16 件增至 22 件，新增规则速查卡、训练记录表 2.0、壁纸第三辑、PCB 参考尺、号码布收藏夹和黄铜书签。',
    '我的空间加入关注模型的排名变化摘要；模型排名变化与五姓故事保留，不设独立的「关于我」页。'
  ]
};

const previous = {
  version: 'v2.5', date: '2026-12-30', title: '记下这次，再跑一次。',
  changes: [
    '记录个人最好成绩，回放两次表现，制作自己的号码布和手机壁纸。',
    '好物馆加入训练表和运动主题作品。',
    '按任务挑选 AI 模型，查看两榜变化，复制 12 套工作流。',
    '在我的空间里收藏、续读、备份数据。主站留言和投票改为持久保存。'
  ]
};

const earlier = {
  version: 'v2.0', date: '2026-12-30', title: '从跑道，到科技。',
  changes: [
    '田径频道加入百米模拟，可回看 60 米和冲线时的差距。',
    '两份 AI 榜单支持并排对比，分享链接保留已选模型。',
    '周报改用分栏阅读，文章可以复制选段，搜索支持内容预览。',
    '好物增加概念图与独立详情，手机和平板可以直接登记意向。'
  ]
};

const currentRelease = {
  version: 'V2', date: '2027-01-01', title: 'CURRENT · 今日，正在发生',
  changes: [
    '每日从一张 HLGDW 品牌海报开始。翻到 AI 与田径专题，或到海报馆挑选横版和竖版。',
    'AI 资讯独立成栏。看圈内热议、对照双榜和时间线，点开消息可核对原文与更正。',
    '在日刊里回顾隔夜消息，收藏感兴趣的话题。赛历、人物和纪录集中到田径频道。',
  ]
};

const xRelease = {
  version:'X', date:'2027-01-01', title:'TRACE · 回到这一刻',
  changes:[
    '五色标尺可以拨动了。回到巴黎百米决赛的每一个计时点，或核对 DeepSeek 的成本出处。',
    '把选手和读数放进横竖版海报，朋友扫码后可以接着看。',
    '在 AI 频道查关键人物、公司与榜单历史。从比赛进入主办城市，在好物与探索翻阅海报和刊物。',
    '在个人空间查看关注项目的变化。本机记录仍可备份和导入。',
    'Android 客户端上线，可离线回看内置专题。从官网首页点「下载客户端」获取新版安装包。'
  ]
};
const fixed = [xRelease, currentRelease, refinement, v1, current, fourth, studio, third, previous, earlier];

export default async function render(page) {
  const { releases } = await getData('changelog');
  page.innerHTML = `<p class="eyebrow2">HLGDW · 版本记录</p><h1>更新日志</h1>
    <div id="changes">${[...fixed, ...releases.filter(r => !fixed.some(item => item.version === r.version))].map((item, i) => `
      <section class="release">
        <div><strong>${esc(item.version)}</strong><time>${esc(item.date)}</time></div>
        <div><h2>${esc(item.title)}</h2>
          <ul>${item.changes.map(line => `<li>${esc(line)}</li>`).join('')}</ul>
          ${i ? '' : '<a class="btn ghost" href="#/trace">进入 TRACE</a>'}
        </div>
      </section>`).join('')}
    </div>`;
}
