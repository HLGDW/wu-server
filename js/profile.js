import { copyText } from './utils.js';
import { clientLink } from './nav.js';

const letters = [
  ['H', 'Horizon', '视野', '何', '抬起头，看看跑道以外的世界。'],
  ['L', 'Logic', '逻辑', '刘', '把复杂的问题拆开，一步一步想清楚。'],
  ['G', 'Growth', '生长', '郭', '每周写一点，回头读就能看见变化。'],
  ['D', 'Drive', '驱动', '戴', '有了想法，就动手做一次实验。'],
  ['W', 'World', '世界', '吴', '我在跑道上认识自己，用 AI 探索世界。'],
];

export function mountProfile(root) {
  root.innerHTML = `
    <div class="matrix-heading">
      <h2><img src="/assets/hlgdw-logo.svg" width="1521" height="534" alt="HLGDW" loading="lazy" decoding="async"><span class="sr-only">名字的由来</span></h2>
      <p>五个字母，来自五位好友的姓。<br>这是我的网名，也是工作室的名字。</p>
    </div>
    <div class="matrix-story">
      <div class="matrix-letters" role="group" aria-label="选择一个姓氏，了解字母的含义">
        ${letters.map(([letter, word, meaning, surname]) => `
          <button type="button" data-surname="${surname}" aria-pressed="false" aria-controls="matrixNote"
            aria-label="${surname}，${letter}，${word}，${meaning}">
            <b lang="en">${letter}</b><span>${surname}</span>
          </button>`).join('')}
      </div>
      <p id="matrixNote" role="status" aria-atomic="true"><strong></strong> <span></span></p>
    </div>`;

  const note = root.querySelector('#matrixNote');
  const buttons = root.querySelectorAll('[data-surname]');
  function select(index) {
    const [, word, meaning, , story] = letters[index];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    note.querySelector('strong').textContent = `${word} · ${meaning}`;
    note.querySelector('span').textContent = story;
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  select(0);
}

export function initFooter() {
  const footer = document.getElementById('gfoot');
  const mail = '2899265225@qq.com';
  footer.innerHTML = `
    <div class="wrap foot-inner">
      <a class="foot-brand" href="#/home" aria-label="HLGDW 个人工作室首页">
        <img src="/assets/hlgdw-logo.svg" width="1521" height="534"
          alt="HLGDW" loading="lazy" decoding="async">
        <span><b lang="en">BEYOND THE FINISH.</b>终点之外，世界才刚刚开始。</span>
      </a>
      <nav class="foot-worlds" aria-label="频道">
        <a href="#/ai">AI 情报</a><a href="#/track">田径</a><a href="#/trace">TRACE 判读</a>
        <a href="#/goods">好物与探索</a><a href="#/world/cities">城市巡礼</a>
      </nav>
      <nav class="foot-tools" aria-label="工作室">
        <a href="#/search">搜索</a><a href="#/my">我的空间</a><a href="#/studio/posters">海报馆</a>
        <a href="#/journal">期刊</a><a href="#/today">日刊</a><a href="#/changelog">更新日志</a>
      </nav>
      <small>© 2027 HLGDW 个人工作室 <span lang="en">HLGDW X</span></small>
      <nav class="foot-meta" aria-label="联系与来源">
        ${clientLink('客户端下载')}
        <a href="#/contact" id="footMail" title="复制邮箱并前往联系反馈">联系与投稿<span class="sr-only">，复制邮箱</span></a>
        <a href="#/credits">来源与许可</a><a href="#/privacy">隐私</a>
        <a href="/rss.html" target="_blank" rel="noopener noreferrer">RSS</a>
        <a href="https://github.com/HLGDW" target="_blank" rel="noopener noreferrer">GitHub</a>
      </nav>
    </div>`;
  footer.querySelector('#footMail').addEventListener('click', () => copyText(mail));
}
