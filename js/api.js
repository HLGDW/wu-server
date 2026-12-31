import { storageGet, storageSet, toast } from './utils.js';

async function request(url, options, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { cache: 'no-store', ...options, signal: controller.signal });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || typeof data !== 'object') {
      throw new Error(typeof data?.error === 'string' ? data.error.slice(0, 140) : '服务暂时不可用，请稍后重试。');
    }
    return data;
  } catch (error) {
    if (controller.signal.aborted || error instanceof TypeError) {
      throw new Error(options.method === 'POST'
        ? '网络中断，未收到回执。请先核对是否已保存，再决定是否重试。'
        : '网络暂不可用，服务可能正在唤醒。请稍后重试。');
    }
    throw error;
  } finally { clearTimeout(timer); }
}

// No automatic replay of writes. A timeout may occur after the server has committed a change.
export async function siteAPI(path, payload) {
  if (!['poll', 'discussions', 'contact', 'message', 'ping', 'status'].includes(path)) throw new Error('未知接口');
  if (globalThis.navigator?.onLine === false) throw new Error('当前离线，请联网后重试。');
  const options = payload === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  };
  const data = await request('/api/' + path, options, 45000);
  if (data.ok !== true && path !== 'status' && path !== 'ping') throw new Error('未收到服务器确认，请稍后重试。');
  return data;
}

const pending = new Map();
const files = ['store','labs','llm-top20','discussions','field-notes','changelog','sponsors'];
// Only public editorial snapshots belong in storage. Never cache readers' submissions.
export async function getData(name) {
  if (!files.includes(name)) throw new Error('未知资源');
  if (pending.has(name)) return pending.get(name);
  const key = 'hlgdw:public:v2:' + name;
  const task = request('/data/' + name + '.json', {}, 12000)
    .then(data => { storageSet(key, JSON.stringify(data)); return data; })
    .catch(err => {
      let saved;
      try { saved = JSON.parse(storageGet(key)); } catch { /* Damaged local cache. */ }
      if (!saved || typeof saved !== 'object') throw err;
      toast('网络暂不可用，正在展示上次读取的内容。');
      return saved;
    }).finally(() => pending.delete(name));
  pending.set(name, task);
  return task;
}
