import { esc } from '../utils.js';
import { kinds } from '../library.js';
import { weeklyTraining, localDate, TIMINGS, seconds, EVENTS, byDate } from '../training-log.js';
import { movement } from '../ranks.js';
import { annual, metricLabels, labels, names, rows } from './schema.js';
import { canOpen, encryptionAvailable, sizeOf } from './tape.js';
import { displayRecord, liveKind, liveQuery, liveRecord } from '../x/visibility.js';
import { desks, radar, frames, followsX } from '../x/delta.js';

export const tabs = {
  overview: '总览', updates:'变更雷达', motion: '运动档案', training: '训练', passport: '护照',
  saved: '收藏与下载', history: '足迹', tape: '时间胶囊', data: '数据'
};
const link = (href, text, cls = 'my-link') => `<a class="${cls}" href="${esc(href)}">${esc(text)}</a>`;
const button = (action, title, value = '', cls = 'my-btn') =>
  `<button class="${cls}" type="button" data-my="${esc(action)}" data-val="${esc(value)}">${esc(title)}</button>`;
const note = text => `<p class="my-note">${esc(text)}</p>`;
const section = (title, content, action = '') => `<section class="my-section">
  <header><h3>${esc(title)}</h3>${action}</header>${content}</section>`;
const time = value => new Date(value).toLocaleDateString('zh-CN');
const list = (items, row, fallback) => items.length ? `<ul class="my-list">${items.map((item, i) =>
  `<li>${row(item, i)}</li>`).join('')}</ul>` : note(fallback);
const detail = (href, title, info = '') => `<a href="${esc(href)}"><strong>${esc(title)}</strong>
  ${info ? `<small>${esc(info)}</small>` : ''}</a>`;
const counts = values => `<dl class="my-counts">${Object.entries(values).map(([key, count]) =>
  `<div><dt>${esc(key)}</dt><dd>${esc(count.toLocaleString('zh-CN'))}</dd></div>`).join('')}</dl>`;
const unable = '暂时无法读取';
const dateLabel = day => day.replaceAll('-', '.');
const today = () => localDate();
const newest = (a, b) => b.at - a.at;
const draftList = data => [
  ...data.works.map(r => ({ ...r, href: '#/studio/templates/' + r.template + '?draft=' + r.id, key: 'works' })),
  ...data.studio.map(r => ({ ...r, href: '#/studio/' + r.template + '?draft=' + r.id, key: 'studio' }))
].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
const draftTitle = r => r.fields.title || r.template;
export function resume(data) {
  const reading = data.reading.filter(item => !item.done && item.pixel > 0 && item.percent < 100).sort(newest)[0];
  if (reading) return ['继续阅读 · ' + reading.percent + '%', reading.title, reading.href];
  const draft = draftList(data)[0];
  if (draft) return ['继续创作', draftTitle(draft), draft.href];
  const lab = [...data.lab.items].sort(newest)[0];
  if (lab) return ['回到实验', lab.title, lab.href];
  return [data.training.length ? '继续训练' : '开始记录', data.training.length ? '记下今天的训练' : '记录第一次训练', '#/arena/training'];
}

function week({ data, issues }) {
  if (issues.training) return note(unable);
  const summary = weeklyTraining(data.training.filter(r => r.date <= today()));
  return `<div class="my-week"><p>本周训练 <small>${summary.start.slice(5)} — ${summary.end.slice(5)}</small></p>
    ${counts({ 训练日: summary.days, 组数: summary.sets, 累计米数: summary.meters })}</div>`;
}

function review({ data, issues }, year) {
  if (['training','pb','passport','duels','arena:races','arena:baton','studio','works',
    'journal-highlights','lab','tape','annual'].some(n => issues[n])) return section('年度回顾', note('部分记录无法读取，暂缓统计。'));
  const metrics = annual(data, year);
  const filled = Object.entries(metrics).filter(([, value]) => value);
  const overview = filled.length ? counts(Object.fromEntries(filled.map(([key,n]) => [metricLabels[key], n])))
    : note('这一年还没有可汇总的记录。');
  const now = new Date().getFullYear();
  const snaps = data.annual.snaps;
  return section(year + ' 年记录', `${overview}
    <div class="my-actions">${filled.length ? button('snapshot','保存年度快照') : ''}</div>
    ${note('按本地日期汇总已发生的记录，草稿按最近修改年份计算。快照最多 6 份。')}
    ${snaps.length ? list(snaps, row => `<div><strong>${row.year} · ${time(row.savedAt)} 存档</strong><small>
      ${Object.entries(row.metrics).filter(([,n]) => n).map(([key,n]) => metricLabels[key] + ' ' + n).join(' · ')}
      </small></div>${button('drop-snap','移除',row.id)}`) : ''}`,
    `<form data-my-form="year" class="my-year"><label>年份<input type="number" inputmode="numeric"
      name="year" min="1900" max="${now}" required value="${year}"></label><button class="my-btn">查看</button></form>`);
}

function overview(state, { year }) {
  const { data, issues } = state;
  const [action, title, href] = resume({...data, reading:data.reading.filter(liveRecord), works:[], studio:[], lab:{items:[]}});
  const ready = data.tape.items.filter(r => !r.openedAt && canOpen(r, data.pb)).length;
  return `<div class="my-hero"><div><p class="my-tag">${dateLabel(today())}</p>
    <h2 tabindex="-1">${esc(title)}</h2><div class="my-actions">${link(href, action + ' ↗', 'my-primary')}
    ${href !== '#/arena/training' ? link('#/arena/training','继续训练') : ''}</div></div>${week(state)}</div>
    <div class="my-split">${section('时间胶囊', note(issues.tape ? unable : ready ? '有 ' + ready + ' 封信可以拆开。' :
      data.tape.items.length ? '保存了 ' + data.tape.items.length + ' 封信。' : '给下一次出发的自己写一封信。'),
      link('#/my?tab=tape', ready ? '去拆信 ↗' : '写一封 ↗'))}
    ${section('数据备份', `<details class="my-notice">
      <summary>仅存本机，换设备前请导出。<span>了解</span></summary>
      ${note('记录只保存在此浏览器，不上传。清理站点或关闭无痕窗口前，请另存备份。v4 包含 21 组记录，恢复后需重选照片。')}
      ${link('#/space','经典个人空间 ↗')}</details>`,link('#/my?tab=data','导出备份','my-btn'))}</div>
    <details class="my-annual"><summary>年度回顾</summary>${review(state, year)}</details>`;
}

async function motion({ data, issues }) {
  const best = {};
  for (const row of data.pb) {
    if (row.date > today()) continue;
    const key = row.distance + row.timing;
    if (!best[key] || best[key].cs > row.cs) best[key] = row;
  }
  const races = data['arena:races'].rows;
  const { raceLink } = races.length ? await import('../arena/storage.js') : {};
  const table = `<table><thead><tr><th>距离</th><th>电子计时</th><th>手计时</th></tr></thead><tbody>
    ${[60,100,200,400].map(d => `<tr><th>${d} 米</th>${['auto','hand'].map(t => {
      const r = best[d + t];
      return `<td>${r ? seconds(r.cs) + ' s<small>' + r.date + '</small>' : '—'}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
  return section('个人最佳', issues.pb ? note(unable) : table + note('手计时和电子计时分列，含训练与比赛成绩。'),
    link('#/arena/pb','录入个人成绩 ↗')) +
    section('百米对决', list(races, row => detail(raceLink(row), '100 米 · ' + seconds(row.timeCs) + ' s', time(row.at)), '保存模拟对决后，可在这里重新回放。') +
      (data.duels.length ? list(data.duels, r => detail(r.url,'经典第九道',time(r.at))) : ''), link('#/arena/race','开启对决 ↗')) +
    section('接力链', list(data['arena:baton'], row => detail(row.url,'打开接力链',time(row.at)), '还没有保留的接力链。'), link('#/arena/baton','去接力 ↗'));
}

function training(state, { filter }) {
  const activity = Object.hasOwn(EVENTS, filter) ? filter : '';
  const records = state.data.training.filter(r => !activity || r.event === activity).sort(byDate);
  return section('这周的脚步', week(state), link('#/arena/training', '记录训练 · 导入与导出 ↗')) +
    section('最近 30 条', list(records.slice(0,30), r => `<div><strong>${r.distance} 米 × ${r.sets} 组 · ${seconds(r.cs)} s</strong>
      <small>${r.date} · ${EVENTS[r.event]} · ${TIMINGS[r.timing]} ${esc(r.note)}</small></div>`, '当前筛选下还没有训练记录。'),
      `<select data-my-filter aria-label="按训练类型筛选"><option value="">全部</option>${Object.entries(EVENTS).map(([id,t]) =>
        `<option value="${id}"${id === activity ? ' selected' : ''}>${t}</option>`).join('')}</select>`);
}
async function passport({ data, issues }) {
  const { nodes } = await import('../world/nodes.js');
  const seen = data.passport.cities;
  const pending = nodes.filter(city => !seen.some(r => r.slug === city.slug));
  const cityURL = slug => '#/world/cities/' + slug;
  if (issues.passport) return note(unable);
  return section('城市足迹 · ' + (nodes.length - pending.length) + ' / ' + nodes.length,
    `<div class="my-stamps">${seen.map(r => {
      const city = nodes.find(n => n.slug === r.slug);
      return `<article>${city ? detail(cityURL(city.slug), city.name, city.en.toUpperCase()) :
        `<strong>${esc(r.slug)} · 旧印章</strong>`}<div><small>${time(r.at)}</small>${button('unstamp','撤销', r.slug)}</div></article>`;
    }).join('')}</div>${seen.length ? '' : note('在城市页主动盖章，记录你关注的城市。')}`, link('#/world','探索世界 ↗')) +
    (pending.length ? section('下一站', `<div class="my-count-links">${pending.map(r => link(cityURL(r.slug),r.name)).join('')}</div>`) : '');
}

export function radarPanel() {
  const {pending, checked, failed, writable, busy} = radar();
  const updated = checked ? '上次完整核验 · '+new Date(checked).toLocaleString('zh-CN') : '首次访问只记录当前版本，后续有变化才提醒。';
  const totals = counts(Object.fromEntries(Object.entries(desks).map(([key,title]) => [title,pending.filter(r=>r.desk===key).length])));
  const notice = !writable ? '本机无法保存对照记录，请检查浏览器存储权限。'
    : busy ? '正在核验各栏目的更新…' : failed.length ? failed.join('、')+' 暂时不可用，已保留上次记录。' : '';
  return section('变更雷达 · '+pending.length, totals+note(updated)+
    (notice ? '<p role="status" class="my-note">'+esc(notice)+'</p>' : '')+
    list(pending,r=>detail(r.url,r.title,desks[r.desk])+button('seen','标为已读',r.key),
      checked && !busy && !failed.length ? '没有未读的变化。' : '还没有待查看的更新。') +
    (pending.length ? button('seen-all','全部标为已读') : ''),
    button('delta-check',busy?'核验中…':'重新核验'));
}

function updates() {
  const pins = frames();
  return `<div class="my-delta" data-delta>${radarPanel()}</div>
    <div class="my-split">${section('钉住的瞬间 · '+pins.length,
      list(pins,r=>detail(r.url,r.title,r.url.startsWith('#/trace/paris')?'巴黎百米决赛':'DeepSeek 成本专题')+
        button('unpin','移除',r.url),'在 TRACE 选择一个瞬间，点击「钉住」就能从这里回看。'),link('#/trace','进入 TRACE ↗'))}
      ${section('我的关注 · '+followsX().length,note('关注公司、模型、人物或专题，相关快讯与人物发声会进入雷达。原有话题和已读记录仍单独保留。')+
        '<div class="my-actions">'+link('#/ai/following','管理关注 ↗')+link('#/my/following','话题与已读 ↗')+'</div>',
        link('#/my?tab=data','备份 ↗'))}</div>`;
}

function saved({ data }, { params }) {
  const kind = kinds.includes(params.get('kind')) && liveKind(params.get('kind')) ? params.get('kind') : '';
  const filtered = data.saved.filter(r => liveRecord(r) && (!kind || kind === r.kind)).map(displayRecord);
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const page = Math.max(1, Math.min(pages, parseInt(params.get('page'),10) || 1));
  const url = (k, p = 1) => '#/my?tab=saved' + (k ? '&kind=' + encodeURIComponent(k) : '') + (p > 1 ? '&page=' + p : '');
  const filters = `<details class="my-kinds"><summary>收藏类型 · ${esc(kind || '全部')}</summary>
    <div class="my-count-links">${['',...kinds.filter(liveKind)].map(k =>
      `<a href="${esc(url(k))}"${k === kind ? ' aria-current="true"' : ''}>${esc(k || '全部')}</a>`).join('')}</div></details>`;
  const paging = pages > 1 ? `<div class="my-actions">${page > 1 ? link(url(kind,page-1),'上一页') : ''}
    ${page} / ${pages}${page < pages ? link(url(kind,page+1),'下一页') : ''}</div>` : '';
  const models = data.saved.filter(r => liveRecord(r) && r.kind === '模型');
  const notes = new Map(data.watch.notes.map(n => [n.modelId,n]));
  const watch = new Map();
  for (const r of models) {
    const id = new URLSearchParams(r.href.split('?')[1]).get('model') || r.href.split('/').pop();
    watch.set(id, r);
  }
  for (const id of notes.keys()) if (!watch.has(id)) watch.set(id, { title:id, href:'#/lab/intelligence/models/' + encodeURIComponent(id) });
  return section('收藏与关注 · ' + filtered.length, filters + list(filtered.slice((page-1)*20,page*20), r =>
    detail(r.href,r.title,r.kind) + button('unsave','移除',r.href), kind ? '此类别暂无收藏。' : '浏览时点收藏，稍后在这里打开。') +
    (kind && !filtered.length ? link(url(''),'清除筛选') : '') + paging, link('#/home','探索首页 ↗')) +
    section('模型观察', note('本机有 ' + data.ranks.length + ' 期记录，比较最近两期。') + list([...watch], ([id,r]) => {
      const history = ['aa','arena'].map((k,i) => (i ? '盲测 ' : '综合 ') + movement(data.ranks,k,id).text);
      return detail(r.href,r.title,[...history, notes.get(id)?.note].filter(Boolean).join(' · '));
    }, '关注模型或留下笔记后，可在这里查看排名变化。'), link('#/lab/intelligence','看双榜 ↗')) +
    section('发起下载', note('这里记录发起过的下载，文件保存结果请在浏览器中核对。') + list(data.downloads.items.filter(liveRecord), r => detail(r.href,r.title,time(r.at)), '仅保留项目名称与出处，不存储下载文件。'), link('#/studio/collection','打开好物 ↗'));
}

function history({ data }) {
  return section('阅读进度', list(data.reading.filter(liveRecord), r => detail(r.href,r.title,r.done ? '读完' : r.percent + '%'), '还没有阅读记录。'), link('#/journal','去读一篇 ↗')) +
    section('划线本', list(data['journal-highlights'].filter(liveRecord), r => detail(r.href,r.quote,time(r.createdAt)) + button('drop-quote','移除',r.id), '选中期刊段落，保存你喜欢的一句。')) +
    section('最近浏览', list(data.recent.filter(liveRecord).map(displayRecord), r => detail(r.href,r.title,time(r.at)), '还没有浏览记录。')) +
    section('搜索历史', note(data.search.filter(liveQuery).join(' · ') || '还没有搜索记录。'));
}

const secret = label => encryptionAvailable() ? `<label>${esc(label)}<input name="secret" type="password"
  autocomplete="new-password" minlength="12" maxlength="256" placeholder="至少 12 个字符"></label>
  <label class="my-check"><input type="checkbox" data-my-reveal> 显示口令</label>` : note('此环境不支持本机加密。');

const amount = value => Math.ceil(value / 1024) + ' KiB';
function dataPanel({ data, raw, issues }) {
  const unavailable = Object.keys(issues).length > 0;
  const last = data.settings.lastBackupAt;
  return `<div class="my-split">${section('导出备份', `${note(last ? '上次请求导出于 ' + time(last) : '还没有导出记录。')}
    <form data-my-form="export" class="my-fields" autocomplete="off">
      ${secret('加密口令 · 留空则导出明文')}
      <button class="my-primary"${unavailable ? ' disabled' : ''}>导出 v4 完整备份</button></form>
      ${note('仅存本机。明文备份含个人记录与未加密信件。口令不会保存，忘记后无法找回。')}`)}
    ${section('迁入此设备', `<form data-my-form="import" class="my-fields" autocomplete="off">
      <label>选择 v1–v4 备份<input name="backup" type="file" required accept="application/json,.json"></label>
      ${secret('加密文件请输入备份口令')}<button class="my-primary">校验并预览</button></form>
      ${note('换浏览器或清理站点数据前请另存备份。照片不在备份里，恢复后请重选原图。')}`)}</div>
    <div data-my-preview hidden></div>
    ${section('X · 关注与钉帧',note('独立备份 X 关注和 TRACE 钉帧。导入时按地址合并，不覆盖现有记录。更新提醒仅存本机。') +
      `<form data-my-form="import-x" class="my-fields">
        <label>选择 X 备份<input name="xbackup" type="file" required accept="application/json,.json"></label>
        <button class="my-btn">合并 X 记录</button></form>`,button('export-x','导出 X 备份'))}
    ${section('分组管理', `<p class="my-note" data-my-quota></p>
      <ul class="my-list">${names.map(n => {
        const missing = raw[n] == null;
        const count = rows(data[n]).length;
        return `<li><div><strong>${esc(labels[n])}</strong>
          <small>${issues[n] ? esc(issues[n]) : missing ? '未写入' : count + ' 项 · ' + amount(sizeOf(data[n]))}</small></div>
          ${issues[n] ? (typeof raw[n] === 'string' ? button('diagnose','导出原文',n) : '') :
            !missing && count ? button('clear','清空',n) : ''}</li>`;
      }).join('')}</ul>${note('仅管理列出的 21 组记录，不删除 X 数据、照片、投票凭据或浏览器缓存。')}
      ${!unavailable ? button('clear-all','清空上述 21 组记录') : ''}`, link('#/privacy','隐私说明 ↗'))}`;
}
export function preview(state, plan) {
  const content = list(names, name => {
    const has = Object.hasOwn(plan.changes, name);
    const next = has && rows(plan.changes[name]).length;
    const before = state.raw[name] == null ? 0 : rows(state.data[name]).length;
    return `<strong>${esc(labels[name])}</strong><span>${!has ? '保留' : (next ? '替换' : '清空') + ' · ' + before + ' → ' + next}</span>`;
  });
  return section('确认导入 v' + plan.version, content + note('未列入备份的分组保留。旧草稿里的照片关联不会迁移。') +
    `<div class="my-actions">${button('apply','确认替换记录','','my-primary')}${button('cancel','取消')}</div>`);
}

const tones = { H:'红', L:'橙', G:'金', D:'青', W:'蓝' };
function tapePanel({ data, issues }) {
  if (issues.tape) return note('本机时间胶囊暂不可用，请检查存储权限后重试。');
  const items = data.tape.items;
  const form = `<form data-my-form="seal" class="my-fields" autocomplete="off">
    <label>标题 · 可选<input name="title" maxlength="40"></label>
    <label>写给未来的自己 <output data-my-counter>0 / 600</output>
      <textarea name="body" required rows="6" maxlength="600" placeholder="下一次越过终点时，想对自己说什么？"></textarea></label>
    <div class="my-two"><label>丝带<select name="color">${Object.entries(tones).map(([k,v]) =>
      `<option value="${k}"${k === 'G' ? ' selected' : ''}>${v} · ${k}</option>`).join('')}</select></label>
    <label>拆信条件<select name="unlock"><option value="date">指定日期</option>
      ${issues.pb ? '' : '<option value="pb">达到个人成绩</option>'}</select></label></div>
    <label data-my-date>开启日期<input type="date" name="day" required
      min="${new Date(Date.parse(today())+86400000).toISOString().slice(0,10)}" max="9999-12-31"></label>
    <fieldset data-my-target disabled hidden><legend>当本机记录的成绩达到或快于目标时</legend>
      <div class="my-two"><label>项目<select name="distance">${[60,100,200,400].map(d =>
        `<option value="${d}"${d===100?' selected':''}>${d} 米</option>`).join('')}</select></label>
      <label>计时<select name="timing"><option value="auto">电子计时</option><option value="hand">手计时</option></select></label></div>
      <label>目标秒数<input required inputmode="decimal" name="target" placeholder="精确至 0.01 秒"></label><p class="my-note" data-my-best></p></fieldset>
    ${secret('口令加密 · 可选，遗忘后无法找回')}
    <button class="my-primary"${items.length >= 30 ? ' disabled' : ''}>${items.length ? '封存信件' : '封存第一张时间胶囊'}</button>
    ${note('以本机日期和你记录的成绩为准。条件仅控制页面开启，不提供时间证明。未加密的信件可在备份中读到。')}
  </form>`;
  const shelf = items.map(item => {
    const ready = canOpen(item,data.pb);
    const opened = item.openedAt !== null;
    const days = item.unlockAt && Math.ceil((Date.parse(item.unlockAt)-Date.parse(today())) / 86400000);
    const condition = item.target ? item.target.distance + ' 米 · ' + TIMINGS[item.target.timing] + ' ≤ ' + seconds(item.target.cs) + ' s' :
      item.unlockAt + (days > 0 && !opened ? ' · 还有 ' + days + ' 天' : '');
    const status = item.archived ? '已归档' : opened ? '已拆' : ready ? '可以拆信' : '已封存';
    return `<article class="my-tape" data-tone="${esc(item.sealColor)}"><small>${esc(item.sealNo)} · ${tones[item.sealColor]}带</small>
      <h4>${status}${item.encrypted ? ' · 已加密' : ''}</h4><p>${esc(condition)}</p>
      ${ready && (!item.encrypted || encryptionAvailable()) ?
        `<form class="my-fields" data-my-form="open" data-val="${esc(item.id)}" autocomplete="off">
          ${item.encrypted ? secret('输入这封信的口令') : ''}<button class="my-btn">${opened ? '重读' : '拆开'}</button></form>` : ''}
      <div data-my-letter="${esc(item.id)}" hidden></div>
      <div class="my-actions">${opened ? button('archive',item.archived ? '取消归档' : '归档',item.id) : ''}
        ${button('drop-tape','删除',item.id)}</div></article>`;
  }).join('');
  return `<div class="my-split">${section('写一封信', form)}
    ${section('我的信匣 · ' + items.length + ' / 30', shelf || note('信件只留在本机，请定期备份。'),link('#/arena/pb','录入成绩 ↗'))}</div>`;
}
export const panels = { overview, updates, motion, training, passport, saved, history, tape: tapePanel, data: dataPanel };
