import { copyText } from './utils.js';

const letters = [
  ['H', 'Horizon', '视野', '何', '把目光放远一点，看看跑道以外的世界。'],
  ['L', 'Logic', '逻辑', '刘', '把复杂的问题拆开，一步一步理清楚。'],
  ['G', 'Growth', '生长', '郭', '每周写下一点新发现，回头就能看见自己的变化。'],
  ['D', 'Drive', '驱动', '戴', '有了想法，就动手做一次实验。'],
  ['W', 'World', '世界', '吴', '在跑道上感受身体的极限，用 AI 探索更大的世界。'],
];

export function mountProfile(root) {
  root.innerHTML = `
    <div class="matrix-heading">
      <h2>五个字母，两层含义</h2>
      <p>HLGDW 最早是我的网名，取自五位好友的姓氏首字母。后来，我把它用作工作室的名字。</p>
    </div>
    <div class="matrix-letters" role="group" aria-label="选择字母，了解背后的姓氏">
      ${letters.map(([letter, word, meaning, surname]) => `
        <button type="button" data-surname="${surname}" aria-pressed="false" aria-controls="matrixNote">
          <b lang="en">${letter}</b>
          <span lang="en">${word}</span>
          <span>${meaning}</span>
        </button>`).join('')}
    </div>
    <p id="matrixNote" role="status" aria-atomic="true">选一个字母，看看它背后的姓氏。</p>`;

  const note = root.querySelector('#matrixNote');
  const buttons = root.querySelectorAll('[data-surname]');
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      const [letter, , , surname, story] = letters[index];
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      note.textContent = `${letter} 源自「${surname}」。${story}`;
    });
  });
}

export function initFooter() {
  const footer = document.getElementById('gfoot');
  const mail = '2899265225@qq.com';
  footer.innerHTML = `
    <div class="wrap foot-inner">
      <a class="foot-brand" href="#/home" aria-label="HLGDW 个人工作室首页">
        <img src="/assets/hlgdw-logo-transparent.png" width="1521" height="534"
          alt="HLGDW" loading="lazy" decoding="async">
        <span>跑出速度，算出未来。· 从跑道，到科技。</span>
      </a>
      <nav aria-label="页脚导航">
        <a href="#/changelog">更新日志</a>
        <a href="#/notes">制作手记</a>
        <a href="#/standards">内容准则</a>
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
