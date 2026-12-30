import { test } from 'node:test';
import assert from 'node:assert/strict';

test('toast 与 hashchange 路由切换：旧提示会被清除', async t => {
  const listeners = new Map();
  const classes = new Set();
  const node = {
    textContent: '',
    classList: {
      add: name => classes.add(name),
      remove: name => classes.delete(name),
      contains: name => classes.has(name),
    },
  };
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { addEventListener: (type, fn) => listeners.set(type, fn) },
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { getElementById: id => (id === 'toast' ? node : null) },
  });
  t.after(() => {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else delete globalThis.document;
  });
  const utils = await import('../js/utils.js?toast-hashchange-test');
  assert.equal(typeof listeners.get('hashchange'), 'function');
  utils.toast('已保存');
  assert.equal(node.textContent, '已保存');
  assert.equal(classes.has('show'), true);
  listeners.get('hashchange')();
  assert.equal(node.textContent, '');
  assert.equal(classes.has('show'), false);
  utils.clearToast();
  assert.equal(classes.has('show'), false);
});
