import { esc } from '../../utils.js';
import { listSaved } from '../../library.js';
import { statements, followed, intersects } from '../../x/signal-data.js';
import { today } from './desk.js';
import { pageTitle, row, refURL, linkOut } from './ui.js';
import { annotate, card, hrefFor, subscribe } from './context.js';

const deepseek = {id:'deepseek', name:'DeepSeek 训练成本'};
const paris = {id:'paris', name:'巴黎百米决赛'};
const empty = msg => `<p class="sig-empty">${esc(msg)}</p>`;
const trail = (url,label) => `<a class="sig-deep" href="${url}" data-route-back>‹ ${esc(label)}</a>`;
const lines = (items,label='相关快讯') => items.length ?
  `<h2 class="sx-hed">${label}</h2><ul class="sig-lines">${items.map(r => row(r)).join('')}</ul>` : '';
const reference = (type,item) => `<a href="${hrefFor(type,item.id)}">${esc(item.name)}</a>`;
const company = (list,id) => list.find(c => c.id === id);

export function unavailable(data) {
  if (!data.failed.length) return '';
  const labels = {history:'榜单记录',people:'人物',calendar:'行业日历',links:'关联文章',companies:'公司',
    models:'模型档案',concepts:'知识卡',feed:'快讯'};
  return `<p role="status" class="sig-alert">${data.failed.map(name => labels[name]).join('、')}暂时无法读取。
    <button type="button" data-sig-retry>重新读取</button></p>`;
}

function trace(entry = deepseek) {
  return `<div class="sx-trace">
    <div><p class="sx-eyebrow" lang="en">TRACE　/　${entry.id.toUpperCase()}</p>
    <a href="${hrefFor('trace',entry.id)}">${entry === deepseek ? '557.6 万美元，究竟算了什么？' : '巴黎百米，谁在终点前完成逆转？'} →</a></div>${subscribe('trace',entry)}</div>`;
}

export function editors(rows, data, edition) {
  const voices = statements(data.people).slice(0,2);
  const cutoff = Date.parse(edition) - 6 * 86400000;
  const picks = rows.filter(r => r.approval === 'editor' && !r.discussion && !r.unavailable &&
    ['official','confirmed','reported'].includes(r.status) && Date.parse(r.day) >= cutoff).slice(0,3);
  return `<section class="sx-edit"><div class="sig-section"><h2>负责人发声</h2><a href="#/ai/people">所有人物 →</a></div>
    ${voices.map(s => `<a class="sx-voice-link" href="${hrefFor('person',s.person.id)}">
      <small>${esc(s.person.name)}　${s.date}</small><strong>${esc(s.title)}</strong></a>`).join('') || empty('暂无可核对的发言。')}
    ${picks.length ? `<h2 class="sx-hed">本期精选</h2><p class="sig-disclaimer">截至 ${esc(edition)} 的七天内，选自编辑核准消息。</p>
      ${picks.map(r => `<a class="sx-voice-link" href="${refURL(r)}">${esc(r.title)}</a>`).join('')}` : ''}
    ${trace()}</section>`;
}

function voiceList(entries, data, rows) {
  return `<div class="sx-voices">${entries.map(s => {
    const co = company(data.companies,s.person.company);
    const news = rows.find(r => r.id === s.itemId);
    return `<article class="sx-voice">
      <header><div class="sx-eyebrow"><time>${s.date}</time>　${esc(s.type)}</div>
        <h2>${reference('person',s.person)}</h2><p>${esc(s.person.role)}</p>
        ${subscribe('person',s.person)}</header>
      <div><h3>${esc(s.title)}</h3><p>${annotate(s.summary,data.concepts)}</p>
        <div class="sig-actions">${linkOut(s.url,'核对原文')}
        ${co ? reference('company',co) : ''}${news ? `<a href="${refURL(news)}">关联快讯</a>` : ''}</div>
      </div></article>`;
  }).join('')}</div>`;
}

export function people(data, rows, params) {
  const active = data.people.find(p => p.id === params.get('person'));
  const group = active ? [active] : data.people;
  return pageTitle(active?.name || '人物发声','按原文日期整理公开发言和人事变动。正文为编辑摘要，职务按发言时记录。') +
    `<nav class="sx-pills" aria-label="按人物筛选"><a href="#/ai/people"${active ? '' : ' aria-current="page"'}>全部</a>
      ${data.people.map(p => `<a href="${hrefFor('person',p.id)}"${active === p ? ' aria-current="page"' : ''}>${esc(p.name)}</a>`).join('')}</nav>` +
    (group.length ? voiceList(statements(group),data,rows) : empty('暂无可核对的发言。')) +
    (active ? lines(rows.filter(r => r.associations.people.includes(active.id))) : '');
}

export function companies(data, rows, params) {
  const focus = company(data.companies,params.get('company'));
  const news = co => rows.filter(r => r.associations.companies.includes(co.id));
  if (!focus) return pageTitle('公司档案','按公司查看消息、产品发布和负责人发言。') +
    `<div class="sx-directory">${data.companies.map(co => {
      const recent = news(co);
      return `<article><header><h2>${reference('company',co)}</h2>${subscribe('company',co)}</header>
        <p>${esc(co.summary)}</p>${recent.length ? `<a class="sx-latest" href="${refURL(recent[0])}">
        <time>${recent[0].day}</time>　${esc(recent[0].title)}</a>` : ''}
        <a class="sig-deep" href="${hrefFor('company',co.id)}">查看档案 →</a></article>`;
    }).join('')}</div>`;
  const voices = statements(data.people.filter(p => p.company === focus.id));
  const versions = data.models.filter(m => m.company === focus.id);
  const related = news(focus);
  return trail('#/ai/companies','所有公司') + pageTitle(focus.name,focus.summary) +
    `<div class="sig-actions">${subscribe('company',focus)}${linkOut(focus.url,'官方网站')}
      <button type="button" data-sig-copy="${hrefFor('company',focus.id)}">复制档案链接</button></div>
      ${focus.id === 'deepseek' ? trace() : ''}
      ${lines(related,'公司动态')}
      ${versions.length ? releaseList(versions,data) : ''}
      ${voices.length ? '<h2 class="sx-hed">负责人发声</h2><p class="sig-disclaimer">编辑摘要，职务按发言时记录。</p>' +
        voiceList(voices,data,rows) : ''}
      ${!related.length && !voices.length && !versions.length ? empty('本期暂无关联内容。') : ''}`;
}

function releaseList(models, data) {
  return `<section class="sx-release"><h2 class="sx-hed">模型发布史</h2>
    <p class="sig-disclaimer">精选版本，按官方文章日期排列。能力描述来自发布团队。</p>
    ${models.map(m => `<article><time>${m.date}</time>
      <div><h3>${reference('model',m)}</h3><p>${annotate(m.summary,data.concepts)}</p></div>
      ${subscribe('model',m)}</article>`).join('')}</section>`;
}

export function releases(data,rows,params) {
  const model = data.models.find(m => m.id === params.get('model'));
  if (model) {
    const co = company(data.companies,model.company);
    const related = rows.filter(r => r.associations.models.includes(model.id));
    const others = data.models.filter(m => m !== model && m.company === model.company);
    return trail('#/ai/models?view=releases','模型发布史') + pageTitle(model.name,model.date + '　发布团队说明') +
      `<p class="sig-brief">${annotate(model.summary,data.concepts)}</p>
        <div class="sig-actions">${subscribe('model',model)}${linkOut(model.url,'发布原文')}${co ? reference('company',co) : ''}
          <button type="button" data-sig-copy="${hrefFor('model',model.id)}">复制模型链接</button></div>
        ${model.traceId === 'deepseek' ? trace() : ''}${lines(related)}
        ${others.length ? releaseList(others,data) : ''}`;
  }
  return pageTitle('版本与发布','从发布公告回看模型演进。') +
    `<nav class="sig-tools"><a href="#/ai/models">模型中心</a><a href="#/ai/companies">公司档案</a>
      <a href="#/ai/history">榜单历史</a></nav>` +
    lines(rows.filter(r => r.kind === 'release' && r.status === 'official').slice(0,4),'近期发布快讯') +
    releaseList(data.models,data);
}

export function primer(data, rows, params) {
  const selected = data.concepts.find(c => c.id === params.get('term'));
  if (selected) {
    const related = rows.filter(r => r.associations.concepts.includes(selected.id));
    return trail('#/ai/primer','返回知识库') + card(selected) + lines(related) +
      `<nav class="sig-tools" aria-label="同类词条">${data.concepts.filter(c => c !== selected && c.category === selected.category)
        .map(c => `<a href="${hrefFor('term',c.id)}">${esc(c.term)} →</a>`).join('')}</nav>`;
  }
  const categories = [...new Set(data.concepts.map(c => c.category))];
  return pageTitle('AI 知识库','读新闻时，点下带虚线的术语就能原地查阅。') +
    `<div class="sx-index">${categories.map(category => `<section><h2>${esc(category)}</h2><div>${data.concepts
      .filter(c => c.category === category).map(c => `<a href="${hrefFor('term',c.id)}">
        <small>${esc(c.english)}</small><strong>${esc(c.term)}</strong><p>${esc(c.oneLiner)}</p>
      </a>`).join('')}</div></section>`).join('')}</div>`;
}

export function subscriptions(data, rows) {
  const selected = followed();
  const groups = [['company',data.companies],['person',data.people],['model',data.models],['trace',[deepseek,paris]]];
  const watched = listSaved().filter(item => item.kind === '模型' && item.href.startsWith('#/ai?model='));
  const active = groups.flatMap(([type,entries]) => entries.filter(e => selected.has(type + ':' + e.id))
    .map(entry => `<li>${reference(type,entry)}${subscribe(type,entry,selected)}</li>`));
  const voices = statements(data.people.filter(p => selected.has('person:'+p.id) || selected.has('company:'+p.company)));
  const releases = data.models.filter(m => selected.has('model:'+m.id) || selected.has('company:'+m.company));
  const related = rows.filter(r => intersects(r.associations,selected));
  return pageTitle('我的关注','只保存在这台设备的当前浏览器。订阅对象会用于筛选快讯和变更提醒。') +
    `<nav class="sig-tools"><a href="#/ai/companies">添加公司</a><a href="#/ai/people">添加人物</a>
      <a href="#/ai/models?view=releases">添加模型</a><a href="#/my/following">已关注的话题</a></nav>
      ${active.length ? `<ul class="sx-active">${active.join('')}</ul>` : watched.length ? '' : empty('关注感兴趣的人物、公司、模型或专题，这里会汇总他们的消息。')}
      ${watched.length ? `<section><h2 class="sx-hed">模型观察</h2><p class="sig-disclaimer">从双榜和模型中心关注的模型，记录保存在本机。</p>
        <nav class="sig-tools">${watched.map(item => `<a href="${esc(item.href)}">${esc(item.title)}</a>`).join('')}
          <a href="#/ai/aa">查看榜单变化 →</a></nav></section>` : ''}
      ${trace()}${trace(paris)}${lines(related,'关注的快讯')}
      ${voices.length ? '<h2 class="sx-hed">人物动态</h2><p class="sig-disclaimer">编辑摘要，职务按发言时记录。</p>' +
        voiceList(voices,data,rows) : ''}
      ${releases.length ? releaseList(releases,data) : ''}`;
}

export function calendarEvents(entries) {
  const now = today();
  return entries.length ? `<section class="sx-dates"><h2 class="sx-hed">会议日程</h2>
    <p class="sig-disclaimer">按举办地当地日期列出，日程以主办方最新公告为准。</p>
    <ul>${entries.map(e => `<li><time datetime="${e.date}">${e.date} — ${e.end.slice(5)}</time>
      <h3>${linkOut(e.url,e.name)}</h3><p>${esc(e.city)} · ${esc(e.summary)}</p>
      <small>${e.end < now ? '已过会期' : '主办方已公布'}</small></li>`).join('')}</ul></section>` : '';
}
