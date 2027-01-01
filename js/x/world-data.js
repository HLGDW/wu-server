// Shared by the catalogue and TRACK. Leave route changes in control of cancellation.
export async function loadItems(path, signal) {
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (signal.aborted) return [];
  signal.addEventListener('abort', stop, {once:true});
  const timer = setTimeout(stop, 6500);
  try {
    const response = await fetch(path, {signal:controller.signal});
    if (!response.ok) return [];
    const {items} = await response.json();
    return Array.isArray(items) ? items.filter(row => row && /^[a-z0-9-]+$/.test(row.id)) : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
