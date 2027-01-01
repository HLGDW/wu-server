// Exercise the actual Pages handler with synthetic bytes only. No signed APK or external network needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../../pages/_worker.js', import.meta.url));
const { default: worker } = await import('data:text/javascript;base64,' + source.toString('base64'));
const base = 'https://example.invalid/downloads/';
const chunk = 16 * 1024 * 1024;
const bytes = chunk + 131101;
const data = Buffer.allocUnsafe(bytes);
for (let i = 0; i < bytes; i++) data[i] = i % 251;
const sha256 = createHash('sha256').update(data).digest('hex');
const meta = { bytes, sha256, fileName: 'HLGDW-X-1.2.3.apk' };
const tag = '"' + sha256 + '"';
const part = i => 'android-' + sha256 + '-' + i + '.bin';

function segment(index) {
  const start = index * chunk;
  const end = Math.min(bytes, start + chunk);
  let cursor = start;
  return new Response(new ReadableStream({
    pull(controller) {
      if (cursor === end) return controller.close();
      const next = Math.min(end, cursor + 65521);
      controller.enqueue(data.subarray(cursor, next));
      cursor = next;
    },
  }), {
    headers: { 'Content-Length': String(end - start), 'Content-Type': 'application/octet-stream' },
  });
}

function fixture(t) {
  const requests = [];
  const external = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected external fetch'); });
  t.after(() => {
    assert.equal(external.mock.callCount(), 0);
    for (const req of requests) {
      assert.equal(req.method, 'GET');
      assert.equal(req.url, base + new URL(req.url).pathname.split('/').pop());
      assert.deepEqual([...req.headers.keys()], []);
    }
  });
  return async ({ method = 'GET', headers = {}, json = () => Response.json(meta), binary = segment } = {}) => {
    const offset = requests.length;
    const request = new Request(base + 'hlgdw-x.apk?ignore=private', {
      method, headers: { Cookie: 'ignore=private', Authorization: 'ignore', Referer: 'https://example.invalid/secret', ...headers },
    });
    const env = { ASSETS: { fetch(req) {
      requests.push(req);
      if (req.url === base + 'android.json') return json();
      if (req.url === base + part(0)) return binary(0);
      if (req.url === base + part(1)) return binary(1);
      throw new Error('unexpected asset');
    } } };
    const response = await worker.fetch(request, env);
    return { response, files: requests.slice(offset).map(req => req.url.slice(base.length)) };
  };
}

function checkHeaders(response, size) {
  assert.equal(response.headers.get('Content-Type'), 'application/vnd.android.package-archive');
  assert.equal(response.headers.get('Content-Disposition'), 'attachment; filename="' + meta.fileName + '"');
  assert.equal(response.headers.get('Content-Length'), String(size));
  assert.equal(response.headers.get('ETag'), tag);
  assert.equal(response.headers.get('Accept-Ranges'), 'bytes');
  assert.match(response.headers.get('Cache-Control'), /no-store/);
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
}

test('APK GET concatenates the exact bytes, HEAD returns only headers, no requester metadata is forwarded', async t => {
  const run = fixture(t);
  const { response, files } = await run();
  assert.equal(response.status, 200);
  assert.deepEqual(files, ['android.json', part(0), part(1)]);
  checkHeaders(response, bytes);
  assert.equal(response.headers.has('Content-Range'), false);
  const hash = createHash('sha256');
  for await (const block of response.body) hash.update(block);
  assert.equal(hash.digest('hex'), sha256);
  const head = await run({ method: 'HEAD', headers: { Range: 'bytes=3-10' } });
  assert.equal(head.response.status, 200);
  checkHeaders(head.response, bytes);
  assert.equal(head.response.body, null);
  assert.deepEqual(head.files, ['android.json']);
});

test('APK 206 reads only the required parts across boundaries, open-ended and suffix ranges', async t => {
  const run = fixture(t);
  for (const [range, start, end, indexes] of [
    ['0-0', 0, 0, [0]],
    [`${chunk - 5}-${chunk + 7}`, chunk - 5, chunk + 7, [0, 1]],
    [`${chunk}-`, chunk, bytes - 1, [1]],
    [`${chunk + 65518}-${chunk + 65524}`, chunk + 65518, chunk + 65524, [1]],
    [`${bytes - 6}-${bytes + 6}`, bytes - 6, bytes - 1, [1]],
    ['-12', bytes - 12, bytes - 1, [1]],
  ]) {
    const { response, files } = await run({ headers: { Range: 'bytes=' + range, 'If-Range': tag } });
    assert.equal(response.status, 206);
    assert.deepEqual(files, ['android.json', ...indexes.map(part)]);
    checkHeaders(response, end - start + 1);
    assert.equal(response.headers.get('Content-Range'), `bytes ${start}-${end}/${bytes}`);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(data.subarray(start, end + 1)));
  }
});

test('APK stale If-Range restarts at byte zero, never splices two releases', async t => {
  const { response } = await fixture(t)({ headers: { Range: 'bytes=12-', 'If-Range': '"old-version"' } });
  assert.equal(response.status, 200);
  checkHeaders(response, bytes);
  assert.equal(response.headers.has('Content-Range'), false);
  const hash = createHash('sha256');
  for await (const block of response.body) hash.update(block);
  assert.equal(hash.digest('hex'), sha256);
});

test('APK rejects invalid or multiple ranges and unsupported methods before reading parts', async t => {
  const run = fixture(t);
  for (const Range of ['bytes=10-9', 'bytes=-0', 'bytes=-', 'bytes=0-1,5-6', 'bytes=' + bytes + '-', 'items=0-1']) {
    const { response, files } = await run({ headers: { Range } });
    assert.equal(response.status, 416);
    assert.equal(response.headers.get('Content-Range'), 'bytes */' + bytes);
    assert.deepEqual(files, ['android.json']);
  }
  const { response, files } = await run({ method: 'POST' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('Allow'), 'GET, HEAD');
  assert.deepEqual(files, []);
});

test('APK never returns HTML, incomplete parts or malformed metadata as a download', async t => {
  const run = fixture(t);
  const shell = () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } });
  for (const json of [shell, ...[{ bytes: 0 }, { bytes: 1.5 }, { bytes: 13 * chunk },
    { fileName: '../file.apk' }, { sha256: 'invalid' }].map(fields => () => Response.json({ ...meta, ...fields }))]) {
    const { response, files } = await run({ json });
    assert.equal(response.status, 503);
    assert.deepEqual(files, ['android.json']);
  }
  for (const missing of [shell, () => new Response(null, { status: 404 }), () => new Response(new Uint8Array(1), {
    headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': '1' },
  })]) {
    const { response } = await run({ binary: index => index ? missing() : segment(0) });
    assert.equal(response.status, 503);
    assert.equal(response.headers.has('Content-Disposition'), false);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
    assert.equal(response.body, null);
  }
  const { response } = await run({ json: () => { throw new Error('network'); } });
  assert.equal(response.status, 502);
  assert.equal(response.headers.has('Content-Disposition'), false);
});
