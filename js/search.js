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
