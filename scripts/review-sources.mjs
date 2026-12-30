#!/usr/bin/env node
// 本地只读。node scripts/review-sources.mjs [--as-of YYYY-MM-DD] [--json]
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { AI_NEWS, AI_MODELS } from '../js/ai-desk.js';
import { TRACK_RULES, TRACK_EVENTS, TRACK_NEWS, TRACK_OFFICIAL_LINKS } from '../js/track-desk.js';
import { REGIONS } from '../js/regions.js';

const inputs = { AI_NEWS, AI_MODELS, TRACK_RULES, TRACK_EVENTS, TRACK_NEWS, TRACK_OFFICIAL_LINKS, REGIONS };
const files = { ai: 'js/ai-desk.js', track: 'js/track-desk.js', region: 'js/regions.js' };
const actions = {
  invalidUrl: '补录或修正公开的 HTTP(S) 原文地址',
  missingCredit: '查对原文署名或发布机构，补全来源名称',
  missingDate: '核实原文后手工记录 verifiedAt',
  invalidDate: '检查 verifiedAt 日期格式和日历有效性',
  futureDate: '核对未来的 verifiedAt 或调整复核基准日',
  pending: '核对条目明确标注的待核事项',
  stale: '重读原始发布页，核对内容、适用范围和更新时间',
};
const text = value => typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f]/g, ' ').trim() : '';
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());

function day(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value ? +date / 86400000 : null;
}

function canonical(value) {
  if (typeof value !== 'string' || !/^https?:\/\/[^\s/\\]+(?:[/?#][^\s\\]*)?$/i.test(value.trim())) return null;
  try {
    const url = new URL(value);
    // 查询参数、片段可能指向不同文章或条款，保留它们。含凭据的地址不输出。
    return url.hostname && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

// 只读结构化来源。嵌套引文沿用所属条目的核实记录，绝不以发布日期、赛事日期或模块更新日代填。
export function collectSources(data = inputs) {
  const rows = [];
  function add(area, field, item, url, credit, { source = item, linkOnly = false } = {}) {
    const notes = [item.note, item.athleticsEvidence, ...(item.points || [])]
      .filter(line => /待核实|待复核|待核对|未能取得官方页面正文/.test(line)).map(text);
    rows.push({
      area, file: files[area], field, id: text(item.id || item.slug), title: text(item.title || item.name),
      url: canonical(url), credit: text(credit), linkOnly, notes,
      verifiedAt: text(Object.hasOwn(source, 'verifiedAt') ? source.verifiedAt : item.verifiedAt),
    });
  }
  for (const name of ['AI_NEWS', 'TRACK_NEWS']) {
    data[name]?.forEach((item, i) => add(name === 'AI_NEWS' ? 'ai' : 'track',
      `${name}[${i}].sourceUrl`, item, item.sourceUrl, item.sourceName));
  }
  data.AI_MODELS?.forEach((item, i) =>
    add('ai', `AI_MODELS[${i}].officialUrl`, item, item.officialUrl, item.maker));
  data.TRACK_OFFICIAL_LINKS?.forEach((item, i) =>
    add('track', `TRACK_OFFICIAL_LINKS[${i}].url`, item, item.url, item.name));
  for (const [name, key] of [['TRACK_RULES', 'basis'], ['TRACK_EVENTS', 'sources']]) {
    data[name]?.forEach((item, i) => {
      const path = `${name}[${i}]`;
      if (!item[key]?.length) add('track', path + '.' + key, item, null, null);
      item[key]?.forEach((source, j) => add('track', `${path}.${key}[${j}].url`,
        item, source.url, source.label, { source }));
      // 赛事功能入口允许留空。它们没有独立署名字段，按 URL 对照显式登记的来源。
      for (const [kind, url] of Object.entries(item.officialLinks || {})) {
        if (url) add('track', path + '.officialLinks.' + kind, item, url, null, { linkOnly: true });
      }
    });
  }
  data.REGIONS?.forEach((region, i) => {
    for (const [kind, key] of [['official', 'name'], ['venues', 'sourceLabel'], ['events', 'sourceName']]) {
      region[kind]?.forEach((item, j) => {
        const path = `REGIONS[${i}].${kind}[${j}]`;
        add('region', path + '.url', item, item.url, item[key]);
        const source = item.moreSource;
        if (source) add('region', path + '.moreSource.url', item, source.url, source.label, { source });
      });
    }
  });
  return rows;
}

export function reviewSources({ asOf = today(), data = inputs } = {}) {
  const date = day(asOf);
  if (date === null) throw new Error('--as-of 需要有效的 YYYY-MM-DD 日期');
  // 30/90 天仅用于排定人工复核顺序，不推断来源是否失效。
  const thresholds = { reviewDays: 30, priorityDays: 90 };
  const rows = collectSources(data);
  const grouped = new Map();
  const summary = { references: rows.length, uniqueUrls: 0, duplicateReferences: 0, invalidUrls: 0,
    byArea: {}, byReason: {}, needsReview: 0 };
  for (const { url, ...ref } of rows) {
    const area = summary.byArea[ref.area] ??= { references: 0, uniqueUrls: 0 };
    area.references++;
    if (!url) summary.invalidUrls++;
    // 缺失或不合法的地址不能合并，逐条保留文件路径供修正。
    const key = url ?? Symbol();
    if (!grouped.has(key)) grouped.set(key, { url, references: [] });
    grouped.get(key).references.push(ref);
  }

  const queue = [], current = [];
  for (const group of grouped.values()) {
    const { url, references } = group;
    if (url) {
      summary.uniqueUrls++;
      summary.duplicateReferences += references.length - 1;
      for (const area of new Set(references.map(ref => ref.area))) summary.byArea[area].uniqueUrls++;
    }
    const hasCredit = references.some(ref => ref.credit);
    const reasons = new Set();
    let oldest = null;
    for (const ref of references) {
      const checked = day(ref.verifiedAt);
      ref.ageDays = checked === null ? null : date - checked;
      const issues = [];
      if (!url) issues.push('invalidUrl');
      if (!ref.credit && !(ref.linkOnly && hasCredit)) issues.push('missingCredit');
      if (!ref.verifiedAt) issues.push('missingDate');
      else if (checked === null) issues.push('invalidDate');
      else if (ref.ageDays < 0) issues.push('futureDate');
      else if (ref.ageDays >= thresholds.reviewDays) issues.push('stale');
      if (ref.notes.length) issues.push('pending');
      ref.reasons = issues;
      for (const reason of issues) reasons.add(reason);
      if (ref.ageDays !== null && ref.ageDays >= 0) oldest = Math.max(oldest ?? 0, ref.ageDays);
    }
    if (!reasons.size) { current.push(group); continue; }
    for (const code of reasons) summary.byReason[code] = (summary.byReason[code] || 0) + 1;
    const priority = [...reasons].some(code => !['pending', 'stale'].includes(code)) ? 1
      : reasons.has('pending') || oldest >= thresholds.priorityDays ? 2 : 3;
    queue.push({ ...group, priority, oldestDays: oldest, reasons: [...reasons], actions: [...reasons].map(code => actions[code]) });
  }
  queue.sort((a, b) => a.priority - b.priority || b.oldestDays - a.oldestDays);
  summary.needsReview = queue.length;
  return { asOf, thresholds, summary, queue, current };
}

function format(report) {
  const { asOf, thresholds, summary: s, queue } = report;
  const lines = [
    `公开来源复核 · ${asOf} · 离线，只读，未检查链接可用性`,
    `${s.references} 处引用 · ${s.uniqueUrls} 个独立网址 · ${s.duplicateReferences} 处重复引用 · ${s.invalidUrls} 处地址异常 · ${s.needsReview} 项待复核`,
    `P1 补齐或纠正字段，P2 已标注待核或满 ${thresholds.priorityDays} 天，P3 满 ${thresholds.reviewDays} 天。核实原文后再手工更新记录。`,
  ];
  for (const { priority, url, references, actions } of queue) {
    lines.push('', `[P${priority}] ${url || '地址缺失或不合法'}`, actions.join(' · '));
    for (const ref of references) {
      const age = ref.ageDays === null ? '待核' : ref.ageDays < 0 ? '未来日期' : ref.ageDays + ' 天';
      lines.push(`  ${ref.file} → ${ref.field} · ${ref.title} · ${ref.credit || (ref.linkOnly ? '功能入口' : '署名缺失')} · ${ref.verifiedAt || '日期缺失'}（${age}）`);
      if (references.length > 1 && ref.reasons.length) lines.push('    ' + ref.reasons.map(code => actions[code]).join(' · '));
      for (const note of ref.notes) lines.push('    ' + note);
    }
  }
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({ options: {
      'as-of': { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    } });
    if (values.help) {
      console.log('node scripts/review-sources.mjs [--as-of YYYY-MM-DD] [--json]\n默认使用北京时间当天，结果写入标准输出。');
    } else {
      const report = reviewSources({ asOf: values['as-of'] });
      console.log(values.json ? JSON.stringify(report, null, 2) : format(report));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
