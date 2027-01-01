import { stories } from './signal/desk.js';
import { esc, toast } from '../utils.js';
import { following, toggleFollow, wasRead, clearReads, readingBackup, restoreReading } from './personal.js';
import { getFeed, itemLink } from './feed.js';

const rooms = [
  ['LAB','实验室','lab','计时、信号与电子工程', [['lab/chrono','计时链路'],['lab/tools','计算工具'],['reaction','起跑反应'],['arena','第五道']]],
  ['WORLD','世界','world','沿着赛历，在地图上遇见一座城', [['world/cities','城市指南'],['world/cities/hefei','合肥'],['region','经典城市']]],
  ['STUDIO','创作台','studio','从第一张海报到自己的作品集', [['studio/templates','模板库'],['studio/collection','好物馆'],['studio/works','我的作品'],['studio/labs','未来实验室']]],
  ['ARCHIVE','档案馆','studio/versions','回到那些让工作室改变方向的时刻', [['studio/posters','海报馆'],['studio/resources','资源馆'],['today/archive','往期日刊'],['story','五姓故事']]]
];
const resources = [
  ['01','AI 工具档案','field-notes','翻阅工具与免费云的使用记录。'],
  ['02','工作流','workflows','按任务查找以往保存的步骤。'],
  ['03','模型选择','ai-assistant','保留经典需求选择与模型组合。'],
  ['04','工程实测','ai/real-test','查看评测方法，参加解法盲选。'],
  ['05','创作素材','studio/collection','筛选模板、下载原件与工作室好物。']
];
const past = [
  ['V2','CURRENT','today','从新闻、讨论到赛事，按日归档。',[['ai','AI 资讯'],['today/plate','日刊版画'],['studio/posters','海报馆']]],
  ['V1.1','回到刚才的位置','studio/collection','精简列表，保留筛选、焦点和阅读位置。'],
  ['V1','BEYOND THE FINISH.','v1','沿五色丝带走进五个世界。',[['arena','竞技场'],['journal/issues/001','创刊号']]],
  ['5.0','第九道','race-lab','把个人百米成绩带到同一条终点线上。'],
  ['4.0','我的节奏','space','本机记录下的成绩与作品。'],
  ['3.1','SET THE PACE.','story','回看商标里五个字母的故事。'],
  ['3.0','田径资料台与 AI 动态','track-desk','早期的双频道编辑尝试。',[['ai-desk','AI 动态档案']]],
  ['2.5','记下这次，再跑一次。','training','重新翻开训练日。'],
  ['2.0','从跑道，到科技。','weekly','从每周发布中读回工作室的起点。']
];
const newEdition = [
  ['01','今日版','today','先看头条，或回放睡觉时的消息。',[['today/overnight','隔夜'],['today/recap','回顾']]],
  ['02','AI 资讯','ai','跟踪发布、行业报道和圈内讨论。',[['ai/pulse','热议'],['ai/timeline','时光机'],['ledger','来源与更正']]],
  ['03','田径','track','从赛历追到赛场，从成绩读到运动员。',[['track/calendar','赛历'],['track/records','纪录']]],
  ['04','品牌海报','studio/posters','横版与竖版，挑一张带走。'],
  ['05','数字博物馆','studio/versions','回看历代主题与仍可使用的作品。']
];

const pages = {
  explore:['EXPLORE','探索',rooms],
  'studio/versions':['ARCHIVE','数字博物馆',past],
  'studio/resources':['RESOURCES','资源馆',resources],
  v2:['V2 / CURRENT','万千信号，同一股电流。',newEdition]
};
function head(title, zh) {
  return `<header class="cur-head"><p>HLGDW　/　${esc(title)}</p><h1>${esc(zh)}</h1></header>`;
}
function list(rows) {
  return rows.map(([mark,name,path,description,links=[]]) => `<section class="cur-row">
    <b>${esc(mark)}</b><h2><a href="#/${path}">${esc(name)} ↗</a></h2>
    <div><p>${esc(description)}</p>${links.map(([target,label])=>`<a href="#/${target}">${esc(label)}</a>`).join('')}</div>
  </section>`).join('');
}
async function reading(view, params, signal) {
  const unread = params.get('show') === 'unread';
  const feed = await getFeed(signal);
  if (signal.aborted) return;
  function refresh() {
    const names = following();
    const matches = stories(feed.items).filter(x => x.desk === 'ai' &&
      (!unread || !wasRead(x.id)) && [x.topic, x.source.name, x.category, ...x.tags].some(n => names.includes(n)));
    view.innerHTML = head('MY / FOLLOWING','我的关注') + `<div class="cur-reading">
      <p>仅存于此浏览器。点击话题可以取消关注。</p>
      <div>${names.map((name,i)=>`<button class="btn ghost" type="button" data-unfollow="${i}" aria-label="取消关注 ${esc(name)}">${esc(name)} ×</button>`).join('')}
      <a class="btn ghost" href="#/ai/latest">去关注话题 ↗</a></div>
      <nav><a href="#/my/following" ${!unread?'aria-current="page"':''}>全部</a>
      <a href="#/my/following?show=unread" ${unread?'aria-current="page"':''}>未读</a></nav>
      ${matches.length ? matches.map(row=>`<a class="cur-read" href="${esc(itemLink(row, feed.date))}"><span>${esc(row.source.name)}</span>
        <strong>${esc(row.title_zh || row.title)}</strong>${wasRead(row.id)?'已读':'未读'}</a>`).join('') :
        '<p>暂无匹配的消息。<a href="#/ai/pulse">看看大家在聊什么 ↗</a></p>'}
      <details class="cur-backup"><summary>本机记录与备份</summary>
        <p>保存最多 100 个关注话题、500 条已读记录。此处单独备份，导入会合并现有记录。</p>
        <input type="file" accept=".json,application/json" hidden>
        <button type="button" class="btn ghost" data-backup>导出关注与已读</button>
        <button type="button" class="btn ghost" data-restore>导入记录</button>
        <button type="button" class="btn ghost" data-clear>清除已读标记</button>
      </details></div>`;
    view.querySelectorAll('[data-unfollow]').forEach(b => b.addEventListener('click', () => {
      toggleFollow(names[Number(b.dataset.unfollow)]);
      refresh();
      view.querySelector('.cur-reading .btn').focus();
    }));
    const input = view.querySelector('input[type=file]');
    view.querySelector('[data-backup]').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(readingBackup())],{type:'application/json'}));
      const a = document.createElement('a');
      a.download = 'HLGDW-AI-' + feed.date + '.json';
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url),30000);
    });
    view.querySelector('[data-restore]').addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      if (file.size > 524288) return toast('文件超过 512 KB，请选择关注与已读备份。');
      try {
        const data = JSON.parse(await file.text());
        if (signal.aborted) return;
        restoreReading(data);
        refresh();
        view.querySelector('summary').focus();
        toast('已合并本机关注与已读记录。');
      } catch (e) { toast(e instanceof SyntaxError ? '文件格式有误，请选择 JSON 备份。' : e.message); }
    });
    view.querySelector('[data-clear]').addEventListener('click', () => {
      if (!confirm('清除本机 AI 资讯已读记录？关注列表会保留。')) return;
      if (!clearReads()) return toast('清除失败，请检查浏览器存储。');
      refresh();
      view.querySelector('summary').focus();
      toast('已清除本机已读记录。');
    });
  }
  refresh();
}
export default async function current(view, {key, params, signal}) {
  if (key === 'my/following') return reading(view, params, signal);
  const [tag, title, rows] = pages[key];
  view.innerHTML = head(tag,title) + (key === 'studio/versions'
    ? '<p class="cur-tip">按版本回看保留下来的作品与功能。入口指向仍在维护的页面。</p>' : '') +
    (key === 'v2' ? '<p lang="en" class="cur-tip">ALL SIGNALS. ONE CURRENT.</p>' : '') + list(rows) +
    '<nav class="cur-jumps"><a href="#/changelog">更新日志 ↗</a><a href="#/credits">来源与许可 ↗</a><a href="#/my/following">我的关注 ↗</a></nav>';
}
