import { duelCard } from '../race/compare.js';

const key = 'hlgdw25:duels';
const prefix = '#/race-lab?';

// Rebuild results from the model and its inputs. Never trust a score from an imported file.
export function savedCard(url) {
  if (typeof url !== 'string' || !url.startsWith(prefix) || url.length > 200) return null;
  try {
    const card = duelCard(new URLSearchParams(url.slice(prefix.length)));
    return card?.url === 'https://hlgdw.pages.dev/' + url ? card : null;
  } catch { return null; }
}

export function validDuels(rows) {
  return Array.isArray(rows) && rows.length <= 50 && rows.every(row =>
    row && Object.keys(row).length === 2 && Number.isSafeInteger(row.at) &&
    row.at >= 0 && row.at <= 253402214399999 && savedCard(row.url)) &&
    new Set(rows.map(row => row.url)).size === rows.length;
}

export function saveDuel(url, storage) {
  if (!savedCard(url)) return false;
  try {
    storage ??= localStorage;
    const rows = JSON.parse(storage.getItem(key) ?? '[]');
    if (!validDuels(rows)) return false;
    const next = [{ url, at: Date.now() }, ...rows.filter(row => row.url !== url)].slice(0, 50);
    storage.setItem(key, JSON.stringify(next));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('hlgdw:duels'));
    return true;
  } catch { return false; }
}
