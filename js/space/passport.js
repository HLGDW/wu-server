// Visiting a page never creates a stamp. A failed read must not overwrite existing records.
const key = 'hlgdw25:passport';
export const emptyPassport = () => ({ version: 1, cities: [], updatedAt: 0 });
const token = s => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(s);
const timestamp = t => Number.isSafeInteger(t) && t >= 0 && t <= 253402214399999;
const has = (value, names) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === names.length && names.every(n => Object.hasOwn(value, n));

export function validPassport(value) {
  return Boolean(has(value, ['version', 'cities', 'updatedAt']) && value.version === 1 &&
    timestamp(value.updatedAt) && Array.isArray(value.cities) && value.cities.length <= 500 &&
    value.cities.every(row => has(row, ['slug', 'at', 'stampId']) && token(row.slug) &&
      timestamp(row.at) && token(row.stampId)) &&
    new Set(value.cities.map(row => row.slug)).size === value.cities.length);
}

function checkedPassport(storage) {
  const raw = storage.getItem(key);
  if (raw === null) return emptyPassport();
  const value = JSON.parse(raw);
  if (!validPassport(value)) throw new Error('城市护照格式异常');
  return value;
}

export function readPassport(storage) {
  try { return checkedPassport(storage ?? localStorage); }
  catch { return emptyPassport(); }
}

export function toggleStamp(slug, stampId = slug, storage) {
  if (!token(slug) || !token(stampId)) return 'error';
  try {
    storage ??= localStorage;
    const previous = checkedPassport(storage);
    const cities = previous.cities.filter(row => row.slug !== slug);
    const added = cities.length === previous.cities.length;
    const updatedAt = Date.now();
    if (added) cities.unshift({ slug, at: updatedAt, stampId });
    const next = { version: 1, cities, updatedAt };
    if (!validPassport(next)) return 'error';
    storage.setItem(key, JSON.stringify(next));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('hlgdw:passport'));
    return added ? 'added' : 'removed';
  } catch { return 'error'; }
}
