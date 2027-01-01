import { esc } from '../utils.js';
import { markRead } from './personal.js';
import { statusNames } from './signal/desk.js';
import { bind, brief, evidencePanel, feedback, pageTitle, readEdition, refURL } from './signal/ui.js';
import { articles } from './signal/list.js';

function overview(rows) {
  const facts = ['official','confirmed','reported','community','unconfirmed'].map(key => {
    const count = rows.filter(item => item.status === key).length;
    return count ? `<a href="#/ledger?status=${key}">${statusNames[key]} <b>${count}</b></a>` : '';
  }).join('');
  const corrections = rows.filter(r => r.corrected).length;
  return `${pageTitle('来源与更正','核对原文、收录时间和历次修订。')}
    <nav class="sig-tools" aria-label="按消息状态查阅">${facts}<a href="#/ledger?status=corrected">已更正 <b>${corrections}</b></a></nav>
    <div class="sig-browser"></div>`;
}

function detail(item) {
  if (!item) return `${pageTitle('未找到来源记录','这条记录未收录在当前版次。')}<a href="#/ledger">返回来源目录</a>`;
  markRead(item.id);
  return `<article class="sig-article sig-log">
    <a class="sig-deep" href="#/ledger" data-route-back>‹ 返回</a>
    <h1>${esc(item.title)}</h1>
    ${brief(item)}
    ${item.desk === 'ai' ? `<a class="sig-deep" href="${refURL(item)}">查看消息详情</a>` : ''}
    ${evidencePanel(item)}
  </article>`;
}

export default async function ledger(view, route) {
  const {signal, key} = route;
  const feed = await readEdition(route);
  if (signal.aborted) return;
  const id = key.split('/')[1];
  view.innerHTML = `<section class="signal">
    <div class="sig-section"><a href="#/ledger">来源档案</a><a href="#/standards">内容准则</a></div>
    ${feedback(feed)}${id ? detail(feed.rows.find(item => item.id === id)) : overview(feed.rows)}
    </section>`;
  if (!id) articles(view, feed.rows, route, 'ledger');
  bind(view,feed.rows,signal);
}
