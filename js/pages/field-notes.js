import { aiSections, aiVisit } from './ai.js';
import { getData } from '../api.js';
import { esc, toast } from '../utils.js';
import { makePoster } from '../poster.js';
import { openContact } from './contact.js';

const verdicts = new Map([
  ['强烈推荐', 'ai-up'], ['按需慎用', 'ai-new'], ['直接劝退', 'ai-down']
]);

function filters(label, values, key) {
  return `<div class="ai-filters" role="group" aria-label="${label}">
    <span>${label}</span>
    ${['全部', ...values].map(value => `<button type="button" data-${key}="${esc(value)}" class="${value === '全部' ? 'on' : ''}" aria-pressed="${value === '全部'}">${esc(value)}</button>`).join('')}
  </div>`;
}

function noteEntry(note, target) {
  const rating = Number.isInteger(note.rating) && note.rating >= 0 && note.rating <= 5 ? note.rating : null;
  return `<article class="fn-card${note.name === target ? ' ai-target' : ''}" tabindex="-1">
    <div class="fn-title">
      <span class="ai-fine">${esc(note.category)}</span>
      <h3>${esc(note.name)}</h3>
      <span class="verdict ${verdicts.get(note.verdict) || ''}">${esc(note.verdict)}</span>
    </div>
    <div class="fn-context">
      <p>${esc(note.verdictText)}</p>
      <dl class="fn-spec">
        <div><dt>免费额度</dt><dd>${esc(note.free || '—')}</dd></div>
        <div><dt>国内直连</dt><dd>${esc(note.access || '—')}</dd></div>
        <div><dt>适合谁</dt><dd>${esc(note.forWho || '—')}</dd></div>
      </dl>
    </div>
    <div class="fn-score">
      <span class="ai-fine">真实可用度</span>
      ${rating == null ? '—' : `<div><meter min="0" max="5" value="${rating}" aria-hidden="true"></meter><b>${rating}/5</b></div>`}
    </div>
  </article>`;
}

export default async function render(page, { params, signal }) {
  const { notes } = await getData('field-notes');
  if (signal.aborted) return;
  if (!Array.isArray(notes)) throw new Error('档案数据暂不可用');
  const categories = new Set(notes.map(note => note.category).filter(Boolean));
  const count = verdict => notes.filter(note => note.verdict === verdict).length;
  const target = params.get('tool');
  const { prior, rememberAI } = aiVisit();
  let category = categories.has(prior?.category) ? prior.category : '全部';
  let verdict = verdicts.has(prior?.verdict) ? prior.verdict : '全部';

  page.innerHTML = `<div class="ai-lab ai-notes">
    ${aiSections('field-notes')}
    <header class="ai-title">
      <h1>真实踩坑档案</h1>
      <p>AI 工具与免费云服务的额度、访问与试用体验</p>
    </header>
    <section id="notesList" aria-label="工具实测记录">
      <div class="ai-line fn-overview">
        <div>
          <h2>共收录 ${notes.length} 项</h2>
          <p class="ai-fine">推荐 ${count('强烈推荐')}　慎用 ${count('按需慎用')}　劝退 ${count('直接劝退')}</p>
        </div>
        <div class="ai-actions">
          <button id="fnPoster" type="button" class="btn ghost like-btn">生成红黑榜分享图</button>
          <a id="submitTool" href="#/contact" class="ai-link">提交想测的工具 →</a>
        </div>
      </div>
      <div class="lb-controls">
        ${filters('类别', categories, 'fc')}
        ${filters('结论', verdicts.keys(), 'fv')}
      </div>
      <p class="ai-fine fn-matches" role="status"></p>
      <div class="fn-grid"></div>
    </section>
  </div>`;
  const root = page.querySelector('#notesList');
  const grid = root.querySelector('.fn-grid');
  const controls = [...root.querySelectorAll('[data-fc], [data-fv]')];

  function draw() {
    rememberAI({ category, verdict });
    const list = notes.filter(note => (category === '全部' || note.category === category) &&
      (verdict === '全部' || note.verdict === verdict));
    for (const button of controls) {
      const on = button.dataset.fc === category || button.dataset.fv === verdict;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    }
    root.querySelector('.fn-matches').textContent = `当前显示 ${list.length} 项　·　额度和访问情况以实测时为准`;
    grid.innerHTML = list.map(note => noteEntry(note, target)).join('') ||
      '<p class="ai-empty">当前组合暂无匹配记录。<button type="button" data-reset>重置筛选</button></p>';
  }

  root.addEventListener('click', event => {
    const control = event.target.closest('button, a');
    if (!control) return;
    if (control.id === 'submitTool') {
      event.preventDefault();
      openContact('工具投稿', '希望实测的工具：');
    } else if (control.id === 'fnPoster') {
      makePoster({ tag: '踩坑档案 · 红黑榜', date: new Date().toISOString().slice(0, 10),
        title: '工具红黑榜精选', url: 'https://hlgdw.pages.dev/#/field-notes', fieldNotes: notes });
    } else if (control.dataset.fc) {
      category = control.dataset.fc;
      draw();
    } else if (control.dataset.fv) {
      verdict = control.dataset.fv;
      draw();
    } else if (control.hasAttribute('data-reset')) {
      category = verdict = '全部';
      draw();
      controls[0].focus();
    }
  }, { signal });

  draw();
  if (target && !prior) requestAnimationFrame(() => {
    if (signal.aborted) return;
    const result = grid.querySelector('.ai-target');
    if (!result) return toast('该工具暂未收录');
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'center' });
  });
}
