import { esc, toast } from '../utils.js';
import { notifyLibraryChange } from '../library.js';
import { localDate, seconds } from '../training-log.js';
import { annual, labels, names, storageKey } from '../my/schema.js';
import { seal, unseal, lockBackup } from '../my/tape.js';
import { readSpace, commit, backupV4, prepareImport, maxFile } from '../my/backup.js';
import { tabs, panels, preview, radarPanel } from '../my/panels.js';
import { backupX, importX, hasFrame, toggleFrame, markSeen, refreshDelta } from '../x/delta.js';

const groups = [
  ['总览', ['overview']],
  ['变更雷达', ['updates']],
  ['运动档案', ['motion', 'training']],
  ['收藏', ['saved']],
  ['足迹', ['history', 'passport', 'tape']],
  ['数据', ['data']]
];
// When a group's title matches its landing tab, name the contents of that tab.
const shortTitles = { motion: '成绩与对决', history: '阅读与浏览' };

function navigation(tab) {
  const [name, children] = groups.find(([, keys]) => keys.includes(tab));
  const primary = groups.map(([title, keys]) => {
    const current = keys.includes(tab) ? (keys.length > 1 ? ' aria-current="true"' : ' aria-current="page"') : '';
    return `<a href="#/my?tab=${keys[0]}"${current}>${title}</a>`;
  }).join('');
  const secondary = children.length > 1 ? `<nav class="my-tabs my-subtabs" aria-label="${name}子页">
    ${children.map(k => `<a href="#/my?tab=${k}"${k === tab ? ' aria-current="page"' : ''}>${shortTitles[k] || tabs[k]}</a>`).join('')}</nav>` : '';
  return `<nav class="my-tabs my-groups" aria-label="我的空间">${primary}</nav>${secondary}`;
}

function download(value, name) {
  const a = document.createElement('a');
  a.download = 'HLGDW-' + name + '.json';
  a.href = URL.createObjectURL(new Blob([JSON.stringify(value)], { type: 'application/json' }));
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
const once = (list, id) => list.find(item => item.id === id);
const without = (list, id) => list.filter(item => item.id !== id);
const tapeItems = items => ({ v: 1, items });
const currentYear = () => new Date().getFullYear();

export default async function render(page, { params, signal }) {
  const tab = Object.hasOwn(tabs, params.get('tab')) ? params.get('tab') : 'overview';
  const view = { params, year: currentYear(), filter: '' };
  let state, plan, busy = false;
  const find = sel => page.querySelector(sel);
  const on = (node, event, listener) => node.addEventListener(event, listener, { signal });
  page.innerHTML = '<p role="status">正在读取本机记录…</p>';
  function status(message, failure = false) {
    if (signal.aborted) return;
    const info = find('[data-my-status]');
    if (info) {
      info.setAttribute('role', failure ? 'alert' : 'status');
      info.textContent = message;
    }
    if (message) toast(message);
  }
  async function paint() {
    const panel = await panels[tab](state,view);
    if (signal.aborted) return;
    const issues = Object.keys(state.issues);
    const problem = issues.length === names.length || issues.length >= names.length - 1 && state.issues.settings
      ? '本地存储不可用，无法保存或导出。请检查浏览器权限。'
      : issues.map(k => labels[k] + ' · ' + state.issues[k]).join(' ');
    const reviewOpen = find('.my-annual')?.open;
    page.innerHTML = `<div class="my-wrap">
      <div class="my-top"><h1>我的空间</h1><span class="my-tag">HLGDW SPACE</span></div>
      ${navigation(tab)}
      ${tab === 'data' ? '<a class="btn ghost" href="#/my/following">AI 关注与已读单独备份 →</a>' : ''}
      ${tab === 'overview' || tab === 'saved' ? '<div class="my-actions"><a class="my-link" href="#/ai/following">AI 关注 ↗</a><a class="my-link" href="#/my/following">话题与已读 ↗</a><a class="my-link" href="#/my?tab=updates">钉住的瞬间 ↗</a></div>' : ''}
      <p role="status" data-my-status></p>
      ${issues.length ? `<div class="my-issue" role="alert">${esc(problem)}
        <button type="button" data-my="retry" class="my-btn">重新读取</button></div>` : ''}
      ${tab !== 'overview' ? `<h2 class="sr-only" tabindex="-1">${esc(tabs[tab])}</h2>` : ''}
      ${panel}</div>`;
    if (reviewOpen && find('.my-annual')) find('.my-annual').open = true;
    for (const active of page.querySelectorAll('.my-tabs [aria-current]')) {
      const bar = active.parentNode;
      bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    }
    const quota = find('[data-my-quota]');
    if (quota) {
      try {
        navigator.storage?.estimate?.().then(({quota: limit, usage}) => {
          if (Number.isFinite(usage) && Number.isFinite(limit) && !signal.aborted) {
            quota.textContent = '站点估算用量（含缓存） ' + (usage / 1048576).toFixed(1) + ' / ' + Math.floor(limit / 1048576) + ' MiB';
          }
        }).catch(() => {});
      } catch { /* 存储用量估算为可选能力。 */ }
    }
  }
  async function refresh(message) {
    plan = null;
    state = await readSpace();
    if (signal.aborted) return;
    await paint();
    if (message) status(message);
  }
  async function save(changes, message) {
    if (signal.aborted) return;
    await commit(state, changes);
    notifyLibraryChange(Object.keys(changes));
    if (!signal.aborted) await refresh(message);
  }
  function updatePreview(value) {
    plan = value;
    const box = find('[data-my-preview]');
    if (!box) return;
    box.hidden = !plan;
    box.innerHTML = plan ? preview(state, plan) : '';
    if (plan) {
      const title = box.querySelector('h3');
      title.tabIndex = -1;
      title.focus();
    }
  }
  function showPB(form) {
    const active = form.elements.unlock.value === 'pb';
    const target = find('[data-my-target]');
    target.hidden = target.disabled = !active;
    find('[data-my-date]').hidden = form.elements.day.disabled = active;
    if (!active) return;
    const { distance, timing } = form.elements;
    const records = state.data.pb.filter(r => r.distance === +distance.value &&
      r.timing === timing.value && r.date <= localDate());
    find('[data-my-best]').textContent = records.length ? '本机最佳 ' +
      seconds(Math.min(...records.map(r => r.cs))) + ' s。请设定更快的目标。' : '还没有同项目、同计时方式的成绩。';
  }
  async function submit(form) {
    const values = Object.fromEntries(new FormData(form));
    const { data } = state;
    const secret = values.secret || '';
    if (form.elements.secret) form.elements.secret.value = '';
    switch (form.dataset.myForm) {
      case 'year':
        if (Number.isInteger(+values.year) && +values.year >= 1900 && +values.year <= currentYear()) {
          view.year = +values.year;
          await paint();
          find('.my-year input')?.focus({ preventScroll: true });
        }
        break;
      case 'export': {
        const fresh = await readSpace();
        const source = await backupV4(fresh);
        const file = secret ? await lockBackup(source, secret) : source;
        if (signal.aborted) return;
        download(file,'space-v4-' + localDate() + (secret ? '.enc' : ''));
        try {
          await commit(fresh, { settings: { ...fresh.data.settings, lastBackupAt: Date.now() } });
        } catch {
          status('已请求下载，但未能记录备份时间。请核对下载文件。');
          return;
        }
        await refresh('请在下载目录核对备份文件。');
        break;
      }
      case 'import-x': {
        const file = values.xbackup;
        if (!file?.size || file.size > maxFile) throw new Error('请选择非空 X 备份文件，最大 10 MiB。');
        let input;
        try { input = JSON.parse(await file.text()); }
        catch { throw new Error('无法读取 X 备份，请选择 UTF-8 JSON 文件。'); }
        if (signal.aborted) break;
        importX(input);
        form.reset();
        status('已合并关注与钉帧，请在变更雷达中核对。');
        break;
      }
      case 'import': {
        updatePreview(null);
        const file = values.backup;
        if (!file?.size || file.size > maxFile) throw new Error('请选择非空备份文件，最大 10 MiB。');
        let input;
        try { input = JSON.parse(await file.text()); }
        catch { throw new Error('无法读取备份，请选择 UTF-8 JSON 文件。'); }
        const prepared = await prepareImport(input, state, secret);
        if (!signal.aborted) updatePreview(prepared);
        break;
      }
      case 'seal': {
        let target = null;
        if (values.unlock === 'pb') {
          const { parsePB } = await import('./pb.js');
          const distance = Number(values.distance);
          target = { distance, timing: values.timing, cs: parsePB(values.target, distance) };
        }
        const item = await seal({ ...values, target }, data.pb);
        await save({ tape: tapeItems([item,...data.tape.items]) },'已封存 · ' + item.sealNo);
        find('.my-tape')?.scrollIntoView({block:'nearest'});
        break;
      }
      case 'open': {
        const item = once(data.tape.items, form.dataset.val);
        const letter = await unseal(item, data.pb, secret);
        if (item.openedAt === null) {
          const items = data.tape.items.map(r => r.id === item.id ? { ...r, openedAt: Date.now() } : r);
          await save({ tape: tapeItems(items) }, '已拆开这封信');
        }
        if (signal.aborted) return;
        const box = find('[data-my-letter="' + item.id + '"]');
        if (!box) return;
        box.hidden = false;
        box.innerHTML = `<h4>${esc(letter.title || '给自己的信')}</h4><p>${esc(letter.body)}</p>
          <button class="my-btn" type="button" data-my="fold">合上</button>`;
        box.querySelector('button').focus();
        break;
      }
    }
  }
  async function act(button) {
    const { my: action, val } = button.dataset;
    const { data, raw } = state;
    const remove = async (changes, text) => {
      if (confirm(text + '？此操作无法撤销。')) await save(changes, '已更新本机记录');
    };
    switch (action) {
      case 'retry': return refresh('已重新读取');
      case 'export-x': return download(backupX(),'space-x-'+localDate());
      case 'delta-check': return refreshDelta();
      case 'seen':
      case 'seen-all':
        if (!markSeen(val)) throw new Error('浏览器无法保存已读状态。');
        break;
      case 'unpin':
        if (hasFrame(val) && toggleFrame(val) !== 'removed') throw new Error('浏览器无法更新钉帧。');
        await paint();
        find('[data-my="unpin"], [href="#/trace"]')?.focus({preventScroll:true});
        break;
      case 'snapshot': {
        const { year } = view;
        const snaps = data.annual.snaps;
        if (snaps.length >= 6) throw new Error('已保存 6 份快照。请先移除一份。');
        const savedAt = Date.now();
        const row = { id:'annual-' + savedAt, year, savedAt, metrics: annual(data,year) };
        return save({ annual:{ v:1, snaps:[row,...snaps] } },'已保存年度快照');
      }
      case 'drop-snap': return remove({ annual:{ v:1, snaps:without(data.annual.snaps,val) } },'移除这份年度快照');
      case 'drop-quote': return remove({ 'journal-highlights':without(data['journal-highlights'],val) },'移除这条划线');
      case 'drop-tape': return remove({ tape:tapeItems(without(data.tape.items,val)) },'永久删除这封信');
      case 'unstamp': return remove({ passport:{ ...data.passport, updatedAt: Date.now(),
        cities:data.passport.cities.filter(r => r.slug !== val) } },'撤销这枚城市印章');
      case 'unsave': return remove({ saved:data.saved.filter(r => r.href !== val) },'从收藏与关注中移除');
      case 'archive':
        return save({ tape:tapeItems(data.tape.items.map(r => r.id === val ? { ...r, archived:!r.archived } : r)) }, '归档状态已更新');
      case 'fold': {
        const box = button.parentElement;
        box.hidden = true;
        box.replaceChildren();
        box.closest('article').querySelector('button')?.focus();
        break;
      }
      case 'apply':
        if (plan && confirm('将按预览结果替换本机记录。已保存好当前备份，继续导入？')) {
          await save(plan.changes, '已导入，请核对各分组数量。');
        }
        break;
      case 'cancel':
        updatePreview(null);
        find('[data-my-form="import"] button')?.focus();
        break;
      case 'diagnose':
        if (names.includes(val) && typeof raw[val] === 'string' && confirm('导出原始记录可能包含隐私。确认下载供本人核查？')) {
          download({ name: val, raw: raw[val] },'diagnostic-' + val.replaceAll(':','-'));
        }
        break;
      case 'clear': return remove({[val]:null},'清空「' + labels[val] + '」');
      case 'clear-all': return remove(Object.fromEntries(names.map(n => [n,null])), '清空本浏览器的 21 组记录，包括所有胶囊与草稿');
    }
  }
  async function run(work, trigger) {
    if (busy) return;
    busy = true;
    if (trigger) trigger.disabled = true;
    status('');
    try { await work(); }
    catch (error) {
      status(error instanceof TypeError || error instanceof DOMException ? '暂时无法操作，请检查浏览器权限或刷新重试。' : error.message, true);
    } finally {
      if (trigger) trigger.disabled = false;
      busy = false;
    }
  }
  on(page, 'click', event => {
    const button = event.target.closest('button[data-my]');
    if (button) run(() => act(button),button);
  });
  on(page, 'submit', event => {
    event.preventDefault();
    if (event.target.dataset.myForm) run(() => submit(event.target),event.submitter);
  });
  on(page, 'input', event => {
    if (event.target.name === 'body') find('[data-my-counter]').textContent = event.target.value.length + ' / 600';
    if (event.target.name === 'backup') updatePreview(null);
  });
  on(page, 'change', event => {
    const el = event.target;
    if (el.matches('[data-my-reveal]')) el.form.elements.secret.type = el.checked ? 'text' : 'password';
    if (['unlock','distance','timing'].includes(el.name)) showPB(el.form);
    if (el.matches('[data-my-filter]')) {
      view.filter = el.value;
      run(async () => { await paint(); find('[data-my-filter]')?.focus({ preventScroll:true }); });
    }
  });
  on(window, 'storage', event => {
    if (event.key === null || names.some(n => storageKey(n) === event.key)) {
      updatePreview(null);
      status('其他页面更新了记录，请重新读取后操作。',true);
    }
  });
  if (tab === 'updates') on(window, 'hlgdw-x-delta', () => {
    const root = find('[data-delta]');
    if (!root) return;
    const active = document.activeElement;
    const index = [...root.querySelectorAll('[data-my="seen"]')].indexOf(active);
    const focus = root.contains(active);
    root.innerHTML = radarPanel();
    if (focus) {
      const target = [...root.querySelectorAll('a')].find(a=>a.hash===active.hash) ||
        root.querySelectorAll('[data-my="seen"]')[index] || root.querySelector('[data-my="delta-check"]');
      target?.focus({preventScroll:true});
    }
  });
  await refresh();
  if (!signal.aborted && params.has('tab')) find('nav.my-tabs a[aria-current="page"]')?.focus({preventScroll:true});
}
