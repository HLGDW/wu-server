import { getProfile } from './data.js';

const utf8 = new TextEncoder();
const invalid = '接力链接不完整或已损坏，请向上一棒重新索取链接。';
const fail = (message = invalid, field) => { throw Object.assign(new RangeError(message), { field }); };
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;

export function cleanLabel(raw, field = 'nick') {
  if (typeof raw !== 'string' || raw.length > 256) fail('文字太长，请精简后再试。', field);
  const challenge = field === 'challenge', limit = challenge ? 24 : 12;
  const text = raw.normalize('NFC').replace(/[\p{Cc}\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/gu, '')
    .trim().replace(/\s+/gu, ' ');
  if (Array.from(text).length > limit) fail(`${challenge ? '挑战' : '昵称'}最多 ${limit} 个字符。`, field);
  const rest = text.replace(/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*)*/gu, '')
    .replace(/[\p{L}\p{M}\p{N} ·'’._\p{Regional_Indicator}-]/gu, '');
  if (challenge ? /[^，。！？、：；,!?:;]/u.test(rest) : rest.length > 0) fail('含不支持的符号，请使用文字、数字或表情。', field);
  return text;
}

function canonical(data) {
  if (!data || data.v !== 1 || !getProfile(data.r) || !integer(data.o, 0, 99999)
      || !Array.isArray(data.e) || !integer(data.e.length, 1, 8)) fail();
  const chain = { v: 1, r: data.r };
  if ('c' in data) {
    if (!data.c || cleanLabel(data.c, 'challenge') !== data.c) fail();
    chain.c = data.c;
  }
  chain.o = data.o;
  chain.e = data.e.map(row => {
    if (!Array.isArray(row) || ![2, 3].includes(row.length) || cleanLabel(row[0]) !== row[0]
        || !integer(row[1], 500, 6000) || row.length === 3 && !integer(row[2], 80, 500)) fail();
    return [...row];
  });
  if (Object.keys(data).length !== Object.keys(chain).length) fail();
  return chain;
}

export function appendLeg(prev, { perfId, nick, challenge, timeCs, reactionMs }) {
  const entry = [cleanLabel(nick ?? ''), timeCs];
  if (reactionMs != null) entry.push(reactionMs);
  const c = prev ? prev.c : cleanLabel(challenge ?? '', 'challenge');
  const rows = [...(prev?.e ?? []), entry];
  const omitted = (prev?.o ?? 0) + Math.max(0, rows.length - 8);
  if (omitted > 99999) fail('这条接力已达上限，请重新发起。');
  return canonical({ v: 1, r: prev?.r ?? perfId, ...(c && { c }), o: omitted, e: rows.slice(-8) });
}

// FNV detects broken copies, never trust a link as proof of identity or time.
function checksum(bytes) {
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
const base64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unpack(token) {
  if (typeof token !== 'string' || token.length > 1400 || !/^b[12]\.[\w-]+\.[a-f0-9]{8}$/.test(token)) fail();
  const [format, encoded, hash] = token.split('.');
  let bytes;
  try { bytes = Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); }
  catch { fail(); }
  if (bytes.length > 1050 || base64(bytes) !== encoded) fail();
  return { format, bytes, hash };
}
function checked(bytes, hash) {
  if (bytes.length > 1024 || checksum(bytes) !== hash) fail();
  try {
    const raw = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    const chain = canonical(JSON.parse(raw));
    if (JSON.stringify(chain) !== raw) fail();
    return chain;
  } catch { fail(); }
}
export function encodeBaton(chain) {
  const bytes = utf8.encode(JSON.stringify(canonical(chain)));
  if (bytes.length > 1024) fail('接力数据过长，请缩短文字。');
  return 'b1.' + base64(bytes) + '.' + checksum(bytes);
}
export function decodeB1(token) {
  const { format, bytes, hash } = unpack(token);
  if (format !== 'b1') fail();
  return checked(bytes, hash);
}

async function stream(bytes, transformer, limit) {
  const reader = new Blob([bytes]).stream().pipeThrough(transformer).getReader();
  const out = new Uint8Array(limit);
  let offset = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return out.slice(0, offset);
    if (offset + value.length > limit) {
      await reader.cancel();
      fail();
    }
    out.set(value, offset);
    offset += value.length;
  }
}
export async function compactBaton(chain) {
  const token = encodeBaton(chain);
  try {
    const { bytes, hash } = unpack(token);
    const zipped = await stream(bytes, new CompressionStream('deflate-raw'), 1050);
    const next = 'b2.' + base64(zipped) + '.' + hash;
    return next.length <= token.length * .9 ? next : token;
  } catch { return token; }
}
export async function decodeBaton(token) {
  const { format, bytes, hash } = unpack(token);
  if (format === 'b1') return checked(bytes, hash);
  let inflater;
  try { inflater = new DecompressionStream('deflate-raw'); }
  catch { fail('浏览器不支持压缩链接，请向上一棒索取兼容链接。'); }
  try { return checked(await stream(bytes, inflater, 1024), hash); }
  catch { fail(); }
}
export const batonPath = '#/arena/baton?r=';
