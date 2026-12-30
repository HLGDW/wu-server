import { siteAPI } from '../api.js';
import { copyText, navigateTo } from '../utils.js';

const email = '2899265225@qq.com';
const categories = ['意见反馈', '选题建议', '工具投稿', '加入共创', '技术交流', '项目合作', '商业合作'];
const join = { category: '加入共创', message: '我想加入共创。' };
const empty = { name: '', email: '', category: categories[0], message: '' };

// 按来源区分草稿，避免商品、文章或共创入口覆盖未发送的留言。仅在本标签页内存中保存。
const drafts = new Map();
let nextIntent;
let resume;
let view;

export function openContact(category, message = '') {
  const intent = {
    category: categories.includes(category) ? category : categories[0],
    message: String(message).slice(0, 2000),
  };
  if (view && location.hash === '#/contact') {
    view.show(getDraft(intent));
    view.form.elements.message.focus();
    return;
  }
  nextIntent = intent;
  navigateTo('#/contact');
}

function getDraft(intent) {
  const initial = { ...empty, ...intent };
  const key = JSON.stringify([initial.category, initial.message]);
  return drafts.get(key) ?? { key, initial, fields: initial, phase: 'idle', notice: '' };
}

function readFields(form) {
  return Object.fromEntries(new FormData(form));
}

function same(a, b) {
  return Object.keys(empty).every(key => a[key] === b[key]);
}

function remember(draft) {
  if (draft.phase === 'sending' || draft.phase === 'error' || !same(draft.fields, draft.initial)) {
    drafts.set(draft.key, draft);
  } else {
    drafts.delete(draft.key);
  }
}

function validate(form) {
  const { name, email, message } = form.elements;
  name.setCustomValidity(name.value.trim() ? '' : '请填写称呼。');
  email.setCustomValidity(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim()) ? '' : '请填写有效的邮箱。');
  message.setCustomValidity(message.value.trim() ? '' : '请填写留言内容。');
  return form.reportValidity();
}

async function submit(draft, form) {
  if (draft.phase === 'sending' || !validate(form)) return;
  const sent = readFields(form);
  draft.fields = sent;
  draft.phase = 'sending';
  draft.notice = '正在提交…';
  remember(draft);
  view.status();

  // 切页后仍等服务器回执。仅在当前表单与已发送内容完全一致时清空。
  try {
    const result = await siteAPI('contact', sent);
    if (result?.ok !== true || !Number.isSafeInteger(result.id) || result.id <= 0) {
      throw new Error('未收到留言编号，请稍后重试。');
    }
    if (view?.draft === draft) draft.fields = readFields(view.form);
    draft.phase = 'saved';
    draft.notice = `已收到，留言编号 #${result.id}。`;
    if (same(sent, draft.fields)) {
      drafts.delete(draft.key);
      draft.fields = empty;
      if (view?.draft === draft) view.fill();
    } else {
      draft.notice += '新修改的内容尚未发送。';
      remember(draft);
    }
  } catch (error) {
    draft.phase = 'error';
    draft.notice = error?.message || '未收到服务器确认，请稍后重试。';
    if (!same(sent, draft.fields)) draft.notice += ' 新修改的内容尚未发送。';
    remember(draft);
  }
  if (view?.draft === draft) view.status();
  view?.listDrafts();
}

export default function render(page, { hash, signal }) {
  const intent = hash === '#/join' ? join : nextIntent;
  const initialDraft = !intent && resume ? resume : getDraft(intent);
  resume = undefined;
  nextIntent = undefined;
  page.innerHTML = `
    <section class="contact-layout" aria-labelledby="contactTitle">
      <header class="contact-intro">
        <h1 id="contactTitle">联系与反馈</h1>
        <p>${hash === '#/join'
          ? '一起做田径内容或 AI 工具实测吧。写下你感兴趣的方向，以及想一起做的事。'
          : '想聊一场比赛，推荐一款 AI 工具，或和我一起做个项目？欢迎留言。'}</p>
      </header>
      <div class="contact-sheet">
        <div class="contact-drafts" hidden>
          <label for="contactDraft">切换草稿</label>
          <select id="contactDraft"></select>
        </div>
        <form id="cform" novalidate>
          <div class="contact-pair">
            <div>
              <label for="cname">称呼</label>
              <input id="cname" name="name" type="text" autocomplete="name" maxlength="40" required>
            </div>
            <div>
              <label for="cemail">邮箱</label>
              <input id="cemail" name="email" type="email" autocomplete="email" maxlength="80" required>
            </div>
          </div>
          <div>
            <label for="ctype">类型</label>
            <select id="ctype" name="category" required>
              ${categories.map(item => `<option>${item}</option>`).join('')}
            </select>
          </div>
          <div>
            <div class="contact-label">
              <label for="cbody">留言内容</label>
              <span id="contactCount">0 / 2000</span>
            </div>
            <textarea id="cbody" name="message" rows="6" maxlength="2000" required aria-describedby="contactCount"></textarea>
          </div>
          <p class="privacy-note">留言仅供站长处理，保存后将通过 FormSubmit 尝试转发至站长邮箱。请勿填写敏感信息。</p>
          <div class="contact-actions">
            <button class="btn primary" type="submit">提交反馈</button>
            <p id="cmsg" role="status" aria-atomic="true"></p>
          </div>
        </form>
      </div>
      <div class="contact-links">
        <div>
          <a href="mailto:${email}">${email}</a>
          <button type="button" id="copyMail" aria-live="polite">复制邮箱</button>
        </div>
        <a href="https://github.com/HLGDW" target="_blank" rel="noopener noreferrer">github.com/HLGDW <span aria-hidden="true">↗</span></a>
        <a href="#/sponsor">赞助与合作 <span aria-hidden="true">→</span></a>
      </div>
    </section>`;

  const form = page.querySelector('#cform');
  const feedback = page.querySelector('#cmsg');
  const send = form.querySelector('button[type="submit"]');
  const count = page.querySelector('#contactCount');
  const picker = page.querySelector('#contactDraft');
  const copy = page.querySelector('#copyMail');
  const current = {
    form,
    show(draft) {
      current.draft = draft;
      current.fill();
      current.status();
      current.listDrafts();
    },
    fill() {
      for (const [key, value] of Object.entries(current.draft.fields)) {
        const field = form.elements[key];
        field.setCustomValidity('');
        field.value = value;
      }
      count.textContent = `${form.elements.message.value.length} / 2000`;
    },
    status() {
      const { phase, notice } = current.draft;
      send.disabled = phase === 'sending';
      send.textContent = send.disabled ? '提交中…' : phase === 'error' ? '重新提交' : '提交反馈';
      feedback.dataset.phase = phase;
      feedback.textContent = notice;
    },
    listDrafts() {
      const others = [...drafts.values()].filter(d => d !== current.draft);
      picker.parentElement.hidden = !others.length;
      picker.replaceChildren(new Option('选择其他未发送的留言', ''));
      others.forEach(({ key, fields }) => {
        picker.add(new Option(`${fields.category} · ${fields.message.slice(0, 28)}`, key));
      });
    },
  };
  view = current;
  current.show(initialDraft);

  function edit(event) {
    event.target.setCustomValidity('');
    const draft = current.draft;
    const fields = readFields(form);
    if (same(draft.fields, fields)) return;
    draft.fields = fields;
    if (draft.phase !== 'sending') {
      draft.phase = 'idle';
      draft.notice = '';
      current.status();
    }
    count.textContent = `${draft.fields.message.length} / 2000`;
    remember(draft);
  }
  form.addEventListener('input', edit, { signal });
  form.addEventListener('change', edit, { signal });
  form.addEventListener('submit', event => {
    event.preventDefault();
    submit(current.draft, form);
  }, { signal });
  picker.addEventListener('change', () => {
    const target = drafts.get(picker.value);
    if (target) {
      current.show(target);
      form.elements.message.focus();
    }
  }, { signal });
  copy.addEventListener('click', () => copyText(email, copy), { signal });
  signal.addEventListener('abort', () => {
    if (view !== current) return;
    if (drafts.has(current.draft.key)) resume = current.draft;
    view = undefined;
  }, { once: true });
}
