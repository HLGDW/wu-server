import { mountProfile } from '../profile.js';
import { copyText, publicLink } from '../utils.js';

const journeys = [
  ['ARENA', '重放一次 12 秒的百米', 'arena/race?time=12.00'],
  ['LAB', '拆开电子计时器', 'lab/chrono'],
  ['WORLD', '看合肥此刻的日光', 'world?city=hefei'],
  ['STUDIO', '选一张海报模板', 'studio/templates'],
  ['JOURNAL', '读创刊号《终点之外》', 'journal/issues/001'],
];

export default function render(page, { signal } = {}) {
  page.innerHTML = `<div class="v-tour">
    <header class="v-cover">
      <p><img src="/assets/hlgdw-logo.svg" alt="HLGDW" width="1521" height="534">V1 特别发布</p>
      <h1 lang="en">BEYOND<br> THE FINISH<span>.</span></h1>
      <p>终点之外，世界才刚刚开始。</p>
      <div>
        <a class="btn primary" href="#/arena">进入竞技场 <span aria-hidden="true">↗</span></a>
        <button type="button" data-release>复制发布页链接</button>
      </div>
    </header>
    <div class="v-guide">
      <nav class="v-index" aria-label="探索五个世界">
        ${journeys.map(([name, action, route]) => `
          <a href="#/${route}"><strong lang="en">${name}</strong>${action}<span aria-hidden="true">↗</span></a>`).join('')}
      </nav>
      <section class="v-notes" aria-labelledby="vNotesTitle">
        <h2 id="vNotesTitle">V1 新增了什么？</h2>
        <ul>
          <li>拖动百米回放，看见每一段的身位差。个人分段为估算。</li>
          <li>在 6 台仪器上试验，用 40 个模板记录成果。</li>
          <li>续读、训练和作品记录留在本机，换设备前请先备份，照片需另存。</li>
        </ul>
        <div>
          <a href="#/my?tab=data">备份与恢复 <span aria-hidden="true">↗</span></a>
          <a href="#/changelog">更新日志 <span aria-hidden="true">↗</span></a>
        </div>
      </section>
    </div>
    <section class="matrix" tabindex="-1" aria-label="HLGDW 名字的由来"></section>
    <a class="v-join" href="#/join">加入共创 <span aria-hidden="true">↗</span></a>
  </div>`;
  mountProfile(page.querySelector('.matrix'));
  page.querySelector('[data-release]').addEventListener('click', event => {
    copyText(publicLink('#/v1'), event.currentTarget);
  }, { signal });
}
