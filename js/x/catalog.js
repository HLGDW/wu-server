// The router and the offline fallback need the same allow-list before a fetch
// can finish. tests/x-delta.test.mjs checks this against the editorial JSON.
export const essentials = Object.freeze([
  'cap','mark-8k','bottle','tee','badge','wallpaper-3','towel','bib-pocket',
  'wallpaper-2','brass-bookmark','calendar','rules-card','scores','training','wallpaper','training-pro'
]);
export function isGood(id) {
  return essentials.includes(id) || /^city-[a-z0-9-]+$/.test(id);
}
