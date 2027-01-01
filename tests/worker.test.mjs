// Run with node --test tests/worker.test.mjs. External fetches are always mocked.
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createServer } from "node:http"
import { once } from "node:events"

const read = file => readFile(new URL("../pages/" + file, import.meta.url), "utf8")
const source = await read("_worker.js")
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"))
const origin = "https://wu-server.onrender.com"
const paths = {
  "/api/ping": ["GET", "HEAD"],
  "/api/status": ["GET", "HEAD"],
  "/api/discussions": ["GET", "HEAD", "POST"],
  "/api/poll": ["GET", "HEAD", "POST"],
  "/api/contact": ["POST"],
  "/api/message": ["POST"],
}
const json = (status = 200) => new Response('{"ok":true}', {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Set-Cookie": "test=1", "Cache-Control": "public", "X-Origin-Extra": "ignore",
  },
})
function run(path, method = "GET", body, headers = {}, env = {}) {
  return worker.fetch(new Request("https://example.invalid" + path, {
    method, headers, body, ...(body instanceof ReadableStream && { duplex: "half" }),
  }), env)
}

test("Pages routes and static ASSETS fallback", async t => {
  const upstream = t.mock.method(globalThis, "fetch", () => json())
  assert.deepEqual(JSON.parse(await read("_routes.json")), { version: 1, include: ["/api/*", "/downloads/hlgdw-x.apk"], exclude: [] })
  for (const path of ["/", "/index.html", "/assets/logo.png", "/data/discussions.json", "/api-v2/"]) {
    const env = { ASSETS: { fetch: req => new Response(req.url) } }
    const response = await run(path, "GET", undefined, {}, env)
    assert.equal(await response.text(), "https://example.invalid" + path)
  }
  assert.equal(upstream.mock.callCount(), 0)
})

test("only server.py method and path combinations, no query, credentials or cookies", async t => {
  const upstream = t.mock.method(globalThis, "fetch", () => json())
  for (const [path, allowed] of Object.entries(paths)) {
    for (const method of ["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"]) {
      const before = upstream.mock.callCount()
      const payload = method === "POST" ? '{"text":"测试提交"}' : undefined
      const response = await run(path + "?test=discard", method, payload, {
        Cookie: "test=discard", Authorization: "test", "X-Forwarded-For": "192.0.2.8",
        "CF-Connecting-IP": "192.0.2.20", "X-Custom": "discard",
      })
      assert.equal(response.headers.get("cache-control"), "no-store")
      if (method === "HEAD") assert.equal(response.body, null)
      if (!allowed.includes(method)) {
        assert.equal(upstream.mock.callCount(), before)
        assert.equal(response.status, 405)
        assert.equal(response.headers.get("Allow"), allowed.join(", "))
        continue
      }
      assert.equal(response.status, 200)
      assert.equal(response.headers.has("Set-Cookie"), false)
      assert.equal(response.headers.has("X-Origin-Extra"), false)
      if (method !== "HEAD") assert.deepEqual(await response.json(), { ok: true })
      assert.equal(upstream.mock.callCount(), before + 1)
      const [url, opts] = upstream.mock.calls.at(-1).arguments
      assert.equal(url, origin + path)
      assert.equal(opts.method, method)
      assert.equal(opts.redirect, "manual")
      assert.equal(opts.credentials, "omit")
      assert.equal(opts.cf.cacheTtlByStatus["100-599"], -1)
      assert.deepEqual(Object.fromEntries(opts.headers), {
        accept: "application/json", "cache-control": "no-store",
        ...(method === "POST" && { "content-type": "application/json; charset=utf-8", "x-forwarded-for": "192.0.2.20" }),
      })
      if (payload) assert.equal(new TextDecoder().decode(opts.body), payload)
      else assert.equal(opts.body, undefined)
    }
  }
  assert.equal(upstream.mock.callCount(), 12)
  for (const path of ["/api/", "/api/unknown", "/api/poll/", "/api/ping/foo"]) {
    assert.equal((await run(path)).status, 404)
  }
  assert.equal(upstream.mock.callCount(), 12)
})

test("empty and over-limit requests fail locally even without a length header", async t => {
  const upstream = t.mock.method(globalThis, "fetch", () => json())
  const stream = n => new ReadableStream({ start(controller) {
    controller.enqueue(new Uint8Array(8192))
    controller.enqueue(new Uint8Array(n))
    controller.close()
  } })
  for (const body of [undefined, "", "字".repeat(5462), stream(8193)]) {
    const response = await run("/api/poll", "POST", body)
    assert.equal(response.status, 400)
    assert.equal((await response.json()).ok, false)
  }
  assert.equal((await run("/api/poll", "POST", "{}", { "Content-Length": "16385" })).status, 400)
  assert.equal(upstream.mock.callCount(), 0)
  assert.equal((await run("/api/poll", "POST", stream(8192))).status, 200)
  assert.equal(upstream.mock.calls[0].arguments[1].body.byteLength, 16384)
})

test("JSON status codes propagate, network errors, redirects and HTML fail safely", async t => {
  let answer
  const upstream = t.mock.method(globalThis, "fetch", () => answer())
  for (const code of [201, 400, 404, 429, 500]) {
    answer = () => json(code)
    assert.equal((await run("/api/contact", "POST", "{}")).status, code)
  }
  for (answer of [() => json(302), () => new Response("<html>"), () => { throw Error("internal") }]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await run("/api/poll", method)
      assert.equal(response.status, 502)
      assert.equal(response.headers.get("cache-control"), "no-store")
      if (method === "HEAD") assert.equal(response.body, null)
      else assert.equal((await response.json()).ok, false)
    }
  }
  assert.equal(upstream.mock.callCount(), 11)
})

test("D1-bound health endpoints answer at the edge without calling Render", async t => {
  const upstream = t.mock.method(globalThis, "fetch", () => { throw Error("Render must not be called") })
  const db = {
    prepare: sql => ({ sql }),
    batch: async () => [
      { results: [{ ok: 1 }], meta: { changes: 0 } },
      { results: [{ total: 3 }], meta: { changes: 0 } },
    ],
  }
  const env = { HLGDW_DB: db }
  for (const method of ["GET", "HEAD"]) {
    for (const route of ["/api/status", "/api/ping"]) {
      const response = await run(route, method, undefined, {}, env)
      assert.equal(response.status, 200)
      assert.equal(response.headers.get("cache-control"), "no-store")
      if (method === "HEAD") {
        assert.equal(response.body, null)
        continue
      }
      const data = await response.json()
      assert.equal(data.edge, true)
      if (route === "/api/ping") {
        assert.equal(data.pong, true)
        assert.equal(typeof data.ts, "number")
      } else {
        assert.equal(data.ok, true)
        assert.equal(data.status, "online")
        assert.equal(data.db, "connected")
        assert.equal(data.region, "Hefei (China)")
        assert.equal(data.messages_received, 3)
      }
    }
  }
  for (const route of ["/api/status", "/api/ping"]) {
    assert.equal((await run(route, "POST", "{}", {}, env)).status, 405)
  }
  assert.equal(upstream.mock.callCount(), 0)
  const degraded = await run("/api/status", "GET", undefined, {}, {
    HLGDW_DB: { prepare: () => ({}), batch: async () => { throw Error("D1 down") } },
  })
  assert.equal(degraded.status, 200)
  assert.equal((await degraded.json()).db, "unavailable")
  assert.equal(upstream.mock.callCount(), 0)
})

test("loopback only: fixed Content-Length matches UTF-8 bytes for all four POST routes", async t => {
  const realFetch = globalThis.fetch
  const received = []
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    received.push([req.url, req.headers["content-length"], req.headers["transfer-encoding"], Buffer.concat(chunks).toString("utf8")])
    res.writeHead(201, { "Content-Type": "application/json" })
    res.end('{"ok":true}')
  })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  t.after(() => server.close())
  const local = "http://127.0.0.1:" + server.address().port
  t.mock.method(globalThis, "fetch", (url, init) => realFetch(local + new URL(url).pathname, init))
  const body = '{"text":"留言 🏃","choice":1}'
  for (const path of ["/api/contact", "/api/message", "/api/discussions", "/api/poll"]) {
    const response = await run(path, "POST", body)
    assert.equal(response.status, 201)
    assert.equal((await response.json()).ok, true)
    assert.deepEqual(received.at(-1), [path, String(Buffer.byteLength(body)), undefined, body])
  }
  assert.equal(received.length, 4)
})
