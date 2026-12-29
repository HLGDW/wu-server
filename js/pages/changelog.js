import { getData } from '../api.js';
import { esc } from '../utils.js';

const current = {
  version: 'v2.0', date: '2026-12-30', title: '从跑道，到科技。',
  changes: [
    '田径频道加入百米实验室，可回看 60 米和冲线时的差距。',
    '两份 AI 榜单支持并排对比，分享链接保留已选模型。',
    '周报改用分栏阅读，文章可以复制选段，搜索支持内容预览。',
    '好物增加概念图与独立详情，手机和平板可以直接登记意向。'
  ]
};

export default async function render(page) {
  const { releases } = await getData('changelog');
  page.innerHTML = `<p class="eyebrow2">HLGDW · 版本记录</p><h1>更新日志</h1>
    <div id="changes">${[current, ...releases.filter(r => r.version !== current.version)].map((item, i) => `
      <section class="release">
        <div><strong>${esc(item.version)}</strong><time>${esc(item.date)}</time></div>
        <div><h2>${esc(item.title)}</h2>
          <ul>${item.changes.map(line => `<li>${esc(line)}</li>`).join('')}</ul>
          ${i ? '' : '<a class="btn ghost" href="#/track-lab">进入百米实验室 →</a>'}
        </div>
      </section>`).join('')}
    </div>`;
}
