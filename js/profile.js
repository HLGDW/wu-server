import { copyText } from './utils.js';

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
        <span lang="en">SET THE PACE.</span>
      </a>
      <nav aria-label="页脚导航">
        <a href="#/changelog">更新日志</a>
        <a href="#/notes">制作手记</a>
        <a href="#/standards">内容准则</a>
        <a href="#/credits">来源与许可</a>
        <a href="#/privacy">隐私与数据</a>
        <a href="/rss.html" target="_blank" rel="noopener noreferrer">RSS 订阅</a>
        <a href="#/sponsor">赞助与合作</a>
        <a href="https://github.com/HLGDW" target="_blank" rel="noopener noreferrer">GitHub</a>
      </nav>
      <a href="#/contact" id="footMail" title="复制邮箱并前往联系反馈">
        <span>联系与投稿</span>
        <span>${mail}</span>
        <span class="sr-only">复制邮箱并前往联系反馈</span>
      </a>
      <small>© 2026 HLGDW 个人工作室</small>
    </div>`;
  footer.querySelector('#footMail').addEventListener('click', () => copyText(mail));
}
