import { getData } from '../api.js';
import { esc } from '../utils.js';

const current = {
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
    '好物增至 16 款，可直接下载训练表、运动演示文稿和海报模板。',
    '按任务挑选 AI 模型，查看两榜变化，复制 12 套工作流。',
    '在我的空间里收藏、续读、备份数据。主站留言和投票改为持久保存。'
  ]
};

const earlier = {
  version: 'v2.0', date: '2026-12-30', title: '从跑道，到科技。',
  changes: [
    '田径频道加入百米实验室，可回看 60 米和冲线时的差距。',
    '两份 AI 榜单支持并排对比，分享链接保留已选模型。',
    '周报改用分栏阅读，文章可以复制选段，搜索支持内容预览。',
    '好物增加概念图与独立详情，手机和平板可以直接登记意向。'
  ]
};

const fixed = [current, third, previous, earlier];

export default async function render(page) {
  const { releases } = await getData('changelog');
  page.innerHTML = `<p class="eyebrow2">HLGDW · 版本记录</p><h1>更新日志</h1>
    <div id="changes">${[...fixed, ...releases.filter(r => !fixed.some(item => item.version === r.version))].map((item, i) => `
      <section class="release">
        <div><strong>${esc(item.version)}</strong><time>${esc(item.date)}</time></div>
        <div><h2>${esc(item.title)}</h2>
          <ul>${item.changes.map(line => `<li>${esc(line)}</li>`).join('')}</ul>
          ${i ? '' : '<a class="btn ghost" href="#/track-desk">打开田径资料台</a>'}
        </div>
      </section>`).join('')}
    </div>`;
}
