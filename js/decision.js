// 日期按北京时间的自然日比较。文件同步、新闻发布、个人录入是不同日期。
export function beijingDate(now = new Date()) {
  return new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);
}

export function freshness(date, today = beijingDate()) {
  const valid = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  if (!valid(date) || !valid(today)) return '日期待核实';
  const days = (Date.parse(today) - Date.parse(date)) / 86400000;
  if (days < 0) return '晚于设备日期，请核实';
  return days === 0 ? '今天' : days === 1 ? '昨天' : `${days} 天前`;
}

// 空值不视作免费。以百万分之一元为最小输入单位，批量估算用整数相乘。
export function sampleOf(seconds, cost, date = beijingDate()) {
  const time = seconds == null || String(seconds).trim() === '' ? null : Number(seconds);
  const price = cost == null || String(cost).trim() === '' ? null : Number(cost);
  if (time === null && price === null) return null;
  if (time !== null && (!Number.isFinite(time) || time < .001 || time > 3600 ||
      Number(time.toFixed(3)) !== time)) return null;
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1000000 ||
      Number(price.toFixed(6)) !== price)) return null;
  return { seconds: time, cost: price, date };
}

export function estimate(cost, count = 1) {
  if (!Number.isFinite(cost) || cost < 0 || cost > 1000000 ||
      !Number.isInteger(count) || count < 1 || count > 1000000) return '—';
  const amount = BigInt(Math.round(cost * 1e6)) * BigInt(count);
  const fraction = String(amount % 1000000n).padStart(6, '0').replace(/0+$/, '');
  return `${amount / 1000000n}${fraction ? '.' + fraction : ''}`;
}

export function measurements(picks, samples, count = null) {
  return picks.map(({ item, matches }) => {
    const sample = samples.get(item.id);
    const rank = key => item.ranks[key]?.rank ? String(item.ranks[key].rank) : '—';
    return {
      id: item.id, name: item.name, matched: matches.join('、'),
      aa: rank('aa'), arena: rank('arena'), date: sample?.date || '',
      seconds: sample?.seconds ?? '—', cost: estimate(sample?.cost),
      total: estimate(sample?.cost, count)
    };
  });
}

export function comparison(rows) {
  if (rows.length < 2) return '再勾选一款即可比较。';
  const winners = [];
  for (const [field, label] of [['cost', '单次成本最低'], ['seconds', '首字最快']]) {
    if (!rows.every(row => row[field] !== '—')) continue;
    const best = Math.min(...rows.map(row => Number(row[field])));
    const names = rows.filter(row => Number(row[field]) === best).map(row => row.name);
    winners.push(names.length === 1 ? `${label} · ${names[0]}` : `${label} · ${names.length} 款并列`);
  }
  return winners.join('　/　') || '可先选定模型。某项实测值填齐后，才会比较这一项。';
}

const hosts = { aa: 'artificialanalysis.ai', arena: 'arena.ai' };
const site = 'https://hlgdw.pages.dev/';
const md = value => String(value).replace(/\s+/g, ' ').trim().replace(/([\\|<>\[\]*_`])/g, '\\$1');

function sourceLink(key, board) {
  const title = md(board.sourceName || hosts[key]);
  try {
    const url = new URL(board.sourceUrl);
    if (url.origin === 'https://' + hosts[key] && !url.username && !url.password) {
      return `[${title}](<${url.href}>)`;
    }
  } catch { /* 无可信地址时只保留文字。 */ }
  return title;
}

export function markdown(report) {
  const { rows, choice, label, filters, flows, hint, date, boards, runs, created } = report;
  return [
    `# HLGDW · AI 决策卡 / ${md(label)}`,
    '', `我的选择 · ${choice ? md(choice.name) : '尚未选定'}`,
    '', `筛选条件 · ${md(filters)}`,
    '', `榜单文件同步于 ${md(date)}。导出于 ${created}（北京时间）。`,
    '', '| 模型 | 匹配标签 | 综合名次 | 盲测名次 | 首字（秒） | 单次（元） | 预计合计（元） | 录入日期 |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |',
    ...rows.map(r => '| ' + [r.name, r.matched, r.aa, r.arena, r.seconds, r.cost, r.total, r.date || '—'].map(md).join(' | ') + ' |'),
    '', md(comparison(rows)), '',
    runs ? `预计合计按个人单次成本 × ${runs} 次计算，实际支出取决于用量。` : '未填预计次数，不估算合计。',
    '耗时和金额来自个人录入，未填用 — 表示。榜单只显示前 20 名，两榜独立计分。',
    '', `核对建议 · ${md(hint)}`,
    '', '## 配套工作流', '',
    ...flows.map(flow => `- [${md(flow.title)}](${site}#/workflows?id=${encodeURIComponent(flow.id)}) · ${md(flow.desc)}`),
    '', '## 榜单来源', '',
    `- 综合能力 · ${sourceLink('aa', boards.aa)}`,
    `- 人类盲测 · ${sourceLink('arena', boards.arena)}`,
    `- [双榜详情](${site}#/ai?compare=${rows.map(r => encodeURIComponent(r.id)).join(',')})`, ''
  ].join('\n');
}

// 和全站海报同规格。使用本地品牌原图、字体及当前选择，绘制可下载的排版表。
export async function decisionPng(report) {
  const { rows, choice, label, flows, date, runs, created } = report;
  const logo = new Image();
  logo.src = '/assets/hlgdw-logo.png';
  await Promise.all([logo.decode(), document.fonts.load('400 92px Anton')]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  const white = '#F5F5F7', gray = '#B5B5BC', gold = '#FFCC62';
  const text = (value, x, y, width, size, color = white, weight = 500, align = 'left') => {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    const latin = weight === 'display';
    const type = latin ? 'Anton, Impact, sans-serif' : '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    const family = latin ? 400 : weight;
    const content = String(value).replace(/\s+/g, ' ').trim();
    ctx.font = `${family} ${size}px ${type}`;
    const scaled = Math.max(22, Math.floor(size * Math.min(1, width / Math.max(1, ctx.measureText(content).width))));
    ctx.font = `${family} ${scaled}px ${type}`;
    ctx.fillText(content, x, y, width);
  };
  const line = y => { ctx.fillStyle = '#37373B'; ctx.fillRect(64, y, 952, 2); };
  ctx.fillStyle = '#0A0A0A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(logo, 64, 46, 235, 235 * logo.naturalHeight / logo.naturalWidth);
  text('AI 决策卡     /     ' + created, 1016, 100, 660, 29, gray, 500, 'right');
  line(157);
  text(label, 64, 279, 770, 94, white, 800);
  text(String(rows.length).padStart(2, '0'), 1016, 274, 165, 102, gold, 'display', 'right');
  text(choice ? '我的选择' : '待选定', 64, 361, 150, 30, gold, 700);
  text(choice?.name || '候选模型对照', 234, 362, 782, 42, white, 700);
  text('模型与双榜名次', 64, 455, 384, 26, gray);
  const columns = [612, 806, 1016];
  ['首字 / 秒', '单次 / 元', runs ? `${runs} 次 / 元` : '合计 / 元'].forEach((value, i) =>
    text(value, columns[i], 455, 182, 25, gray, 500, 'right'));
  line(482);
  const spacing = rows.length === 3 ? 161 : rows.length === 2 ? 187 : 210;
  rows.forEach((r, i) => {
    const y = 482 + i * spacing;
    text(r.name, 64, y + 63, 415, 37, r.id === choice?.id ? gold : white, 700);
    text(`综合 ${r.aa}   /   盲测 ${r.arena}${r.date ? '   ·   录入 ' + r.date : ''}`, 64, y + 115, 415, 25, gray);
    [r.seconds, r.cost, r.total].forEach((value, j) =>
      text(value, columns[j], y + 99, j ? 169 : 113, value === '—' ? 36 : 48,
        value === '—' ? gray : white, value === '—' ? 400 : 'display', 'right'));
    line(y + spacing);
  });
  const end = 482 + rows.length * spacing;
  if (rows.length < 3) text(report.hint, 64, end + 198, 952, 28, gray);
  text('配套工作流', 64, end + 66, 230, 27, gold, 600);
  text(flows.map(flow => flow.title).join('   /   '), 64, end + 128, 952, 38, white, 700);
  text('榜单文件   ' + date + '     /     Artificial Analysis    ·    Arena Text', 64, 1174, 952, 30, gray);
  text('仅列双榜前 20。耗时与成本由个人录入，缺项用 — 表示。', 64, 1228, 952, 28, gray);
  text(runs ? `合计按每次实测金额 × ${runs} 次估算。` : '未填次数，暂不估算合计。', 64, 1276, 952, 28, gray);
  line(1322);
  text('SET THE PACE.', 64, 1392, 390, 43, white, 'display');
  text('hlgdw.pages.dev/#/ai-assistant', 1016, 1387, 490, 29, gray, 500, 'right');
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('图片导出失败'));
  }, 'image/png'));
}
