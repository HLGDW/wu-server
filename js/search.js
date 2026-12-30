// 共享搜索归一化与匹配：全半角、大小写、空白和标点统一处理。纯函数，无 DOM 依赖。
export function normalizeSearch(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\s+/gu, ' ');
}

export function compactSearch(text) {
  return normalizeSearch(text).replace(/[^\p{L}\p{N}]+/gu, '');
}

// 按空白拆分查询并压缩每个词，去重后保持首次出现的顺序。
export function searchTokens(query) {
  const tokens = new Set();
  for (const part of normalizeSearch(query).split(' ')) {
    const token = compactSearch(part);
    if (token) tokens.add(token);
  }
  return [...tokens];
}

// fields 可以是字符串或字符串数组；空查询（或只含标点）匹配全部。
export function matchesSearch(query, fields) {
  const tokens = searchTokens(query);
  if (!tokens.length) return true;
  const list = Array.isArray(fields) ? fields : [fields];
  const haystack = compactSearch(
    list.filter(value => typeof value === 'string' || typeof value === 'number').join(' ')
  );
  return tokens.every(token => haystack.includes(token));
}

// 搜索面板按来源预建索引。字段间留分隔，避免把标题末字和下一个别名拼成命中。
export function indexSearch({ title, aliases = [], terms = [], summary = '' }) {
  const name = compactSearch(title);
  const names = aliases.map(compactSearch).filter(Boolean);
  return {
    name,
    aliases: names,
    terms: [name, ...names, ...terms.map(compactSearch)].join('\n'),
    detail: compactSearch(summary),
  };
}

// 只在较长的标题词上尝试一次错字、漏字、多字或相邻交换。
// 短中文词和纯数字容错会把「训练表」匹配到「训练日」，或混淆成绩。
function nearTitle(text, word) {
  if (word.length < 3 || word.length > 32 || /^\d+$/.test(word) ||
      (word.length < 4 && /\p{Script=Han}/u.test(word))) return false;
  for (let i = 0; i <= text.length - word.length + 1; i++) {
    let j = 0;
    while (j < word.length && text[i + j] === word[j]) j++;
    const tail = word.slice(j + 1);
    if (text.startsWith(tail, i + j + 1) || text.startsWith(tail, i + j) ||
        text.startsWith(word.slice(j), i + j + 1) ||
        (j + 1 < word.length && text[i + j] === word[j + 1] && text[i + j + 1] === word[j] &&
          text.startsWith(word.slice(j + 2), i + j + 2))) return true;
  }
  return false;
}

// 同级保留来源顺序，异步读取完成的先后不会改变排名。
export function rankSearch(entries, query, tokens = searchTokens(query)) {
  const full = compactSearch(query);
  if (!full) return [];
  const buckets = [[], [], [], [], [], [], []];
  for (const item of entries) {
    if (item.name === full) buckets[0].push(item);
    else if (item.aliases.includes(full)) buckets[1].push(item);
    else if (item.name.startsWith(full)) buckets[2].push(item);
    else if (tokens.every(word => item.name.includes(word))) buckets[3].push(item);
    else if (tokens.every(word => item.terms.includes(word))) buckets[4].push(item);
    else if (tokens.every(word => item.terms.includes(word) || item.detail.includes(word))) buckets[5].push(item);
    else if (tokens.every(word => item.name.includes(word) || nearTitle(item.name, word))) buckets[6].push(item);
  }
  return buckets.flat();
}

// 搜索历史和「我的空间」共用 30 项、每项 256 字符的备份格式。
export function searchHistory(rows) {
  const seen = new Set();
  const history = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (typeof row !== 'string' || row.length > 256) continue;
    const key = normalizeSearch(row);
    if (!key || seen.has(key)) continue;
    history.push(row.trim());
    seen.add(key);
    if (history.length === 30) break;
  }
  return history;
}
