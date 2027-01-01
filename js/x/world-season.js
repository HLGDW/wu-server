import { nodes } from '../world/nodes.js';
import { beijingSlug, season } from '../v2/motion/season.js';

// Map by stable slugs only. Cities not yet in the atlas keep their calendar entry.
const cities = new Map(nodes.map(city => [city.slug, city]));
const aliases = new Map([
  [beijingSlug, 'beijing'],
  ['diamond-league-final-zurich-2027', 'zurich'],
  ['shanghai-keqiao-diamond-league-2027', 'shanghai']
]);

export function cityForMeet({slug}) {
  return cities.get(aliases.get(slug) || slug.replace(/-(?:diamond-league|asia)-2027$/, ''));
}

const calendar = new Map();
for (const event of season) {
  const city = cityForMeet(event);
  if (!city) continue;
  if (!calendar.has(city.slug)) calendar.set(city.slug, []);
  calendar.get(city.slug).push(event);
}

export const eventsForCity = slug => calendar.get(slug) || [];
export const cityCount = calendar.size;
