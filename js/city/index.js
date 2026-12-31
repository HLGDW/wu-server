import { citiesCN } from '../data/cities-cn.js';
import { citiesWorld } from '../data/cities-world.js';
import { cityPhotos } from '../data/city-photos.js';

// The city order is editorial. Codes and artwork deep links never depend on its position.
const lineup = ['hefei', 'fuyang', 'shanghai', 'beijing', 'guangzhou', 'shenzhen', 'hangzhou',
  'chengdu', 'tokyo', 'london', 'berlin', 'eugene'];
const editions = [
  ['poster', '城市海报', '1080 × 1440'], ['wallpaper', '手机壁纸', '1080 × 1920'],
  ['bib', '纪念号码布', '1080 × 1440'], ['card', '城市纪念卡', '1080 × 1080']
];

export function cityWorks(slug) {
  return editions.map(([id, name, size]) => ({
    id, name, size, href: '#/studio/city?city=' + encodeURIComponent(slug) + '&work=' + id
  }));
}

function sourceURL(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

function real(value) {
  return typeof value === 'string' && !!value.trim() && !/待补充|待填写|TODO/.test(value);
}

function readable(entry) {
  return real(entry?.name) && sourceURL(entry.url) && (!entry.access || entry.access === 'read');
}

function verifiedDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
    && new Date(value).toISOString().startsWith(value);
}

function localPhoto(value) {
  return /^assets\/cities\/[a-z0-9_-]+\.(?:webp|avif|jpe?g)$/i.test(value);
}

// This check is shared by the guide, search, Studio and the static share generator.
// Do not check the browser clock here. An incorrect device date must not hide content.
export function missingCityFields(row) {
  if (!row) return ['city'];
  const missing = [];
  const { slug, name, en, zone, tagline, verifiedAt, story, sources, photo, works } = row;
  if (!lineup.includes(slug) || ![name, en, zone, tagline].every(real) ||
      !verifiedDate(verifiedAt)) missing.push('identity');
  try { new Intl.DateTimeFormat('zh-CN', { timeZone: zone }); }
  catch { missing.push('zone'); }
  for (const key of ['org', 'venue', 'event']) {
    if (!readable(row[key]) || !real(row[key].note)) missing.push(key);
  }
  if (!real(story) || story.replace(/\s/g, '').length < 300 ||
      !Array.isArray(sources) || !sources.length || !sources.every(readable)) missing.push('story');
  if (!photo || !localPhoto(photo.src) || (photo.thumb && !localPhoto(photo.thumb)) ||
      ![photo.author, photo.license, photo.alt].every(real) ||
      ![photo.url, photo.licenseUrl].every(sourceURL)) missing.push('photo');
  if (!Array.isArray(works) || works.length !== editions.length ||
      !cityWorks(slug).every(work => works.some(item => item?.id === work.id && item.href === work.href))) {
    missing.push('works');
  }
  return missing;
}

const rows = [...citiesCN, ...citiesWorld];
export const cityCandidates = lineup.flatMap(slug => {
  const record = rows.find(row => row?.slug === slug);
  if (!record) return [];
  const image = cityPhotos[slug];
  const source = image?.source || image?.url;
  return [{
    ...record, photo: image && { ...image, url: source, source },
    works: cityWorks(slug)
  }];
});
export const cities = cityCandidates.filter(row => !missingCityFields(row).length);
export const findCity = slug => cities.find(city => city.slug === slug);

const clocks = new Map();
export function cityClock(zone, date = new Date()) {
  if (!clocks.has(zone)) {
    clocks.set(zone, new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }));
  }
  return clocks.get(zone).format(date);
}
