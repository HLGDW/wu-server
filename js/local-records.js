import { blank, storageKey, valid } from './my/schema.js';

// Only read the requested group. Preserve malformed or newer records for the backup UI.
export async function loadGroup(name) {
  try {
    const raw = localStorage.getItem(storageKey(name));
    const value = raw === null ? blank(name) : JSON.parse(raw);
    if (await valid(name,value)) return {raw,value};
  } catch { /* storage may be disabled */ }
  return {raw:undefined,value:blank(name)};
}

export async function saveGroup(name,state,value) {
  if (state.raw === undefined || !await valid(name,value)) return false;
  try {
    const raw = JSON.stringify(value), key = storageKey(name);
    if (localStorage.getItem(key) !== state.raw) return false;
    localStorage.setItem(key, raw);
    Object.assign(state,{raw,value});
    return true;
  } catch { return false; }
}
