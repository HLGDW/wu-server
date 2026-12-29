// node --test tests/d1.test.mjs (Node with built-in node:sqlite).
// Execute the worker's SQL against isolated in-memory SQLite. No external IO.
import { test } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { readFile } from "node:fs/promises"

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8")
const source = await read("pages/_worker.js")
const schema = await read("schema.sql")
const topics = await read("data/discussions.json")
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"))

function fixture(t) {
  const db = new DatabaseSync(":memory:")
  t.after(() => db.close())
  db.exec(schema)
  const upstream = t.mock.method(globalThis, "fetch", () => Response.json({ ok: true, proxy: true }))
  const env = {
    ASSETS: { fetch(req) {
      assert.equal(req.url, "https://example.invalid/data/discussions.json")
      assert.equal(req.method, "GET")
      return new Response(topics)
    } },
    HLGDW_DB: {
      prepare(sql) {
        return { sql, args: [], bind(...args) { return { sql, args } } }
      },
      async batch(statements) {
        db.exec("BEGIN")
        try {
          const result = statements.map(({ sql, args }) => {
            const stmt = db.prepare(sql)
            if (/^\s*SELECT/i.test(sql)) return { results: stmt.all(...args), meta: { changes: 0 } }
            return { results: [], meta: { changes: stmt.run(...args).changes } }
          })
          db.exec("COMMIT")
          return result
        } catch (error) {
          db.exec("ROLLBACK")
          throw error
        }
      },
    },
  }
  const api = (method, body, ip = "192.0.2.10", route = "discussions") =>
    worker.fetch(new Request("https://example.invalid/api/" + route + "?ignore", {
      method, body, headers: { "CF-Connecting-IP": ip, "Content-Type": "application/json" },
    }), env)
  const post = (payload, ip) => api("POST", JSON.stringify(payload), ip)
  return { db, env, api, post, upstream }
}

test("bound GET/HEAD, anonymous post defaults, Unicode limits and response shape", async t => {
  const { api, post, upstream } = fixture(t)
  const initial = await api("GET")
  assert.equal(initial.headers.get("cache-control"), "no-store")
  assert.deepEqual(await initial.json(), { ok: true, items: [], seedLikes: {} })
  const head = await api("HEAD")
  assert.equal(head.status, 200)
  assert.equal(head.body, null)
  const text = "🏃".repeat(240)
  const result = await (await post({ text: " " + text + " ", website: "" })).json()
  assert.equal(result.items.length, 1)
  const { id, date } = result.items[0]
  assert.match(id, /^.+$/)
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/)
  assert.deepEqual(result.items[0], { id, topic: "track", nick: "匿名读者", badge: "读者", text, date, likes: 0 })
  const next = await (await post({
    topic: "ai", text: "A & B < C", nick: "跑".repeat(25), badge: "🏃".repeat(11),
    likes: 88, hidden: 1, id: "client", date: "wrong",
  })).json()
  const item = next.items[1]
  assert.equal(item.text, "A & B < C")
  assert.equal(item.nick, "跑".repeat(20))
  assert.equal(item.badge, "🏃".repeat(10))
  assert.equal(item.likes, 0)
  assert.equal(item.topic, "ai")
  assert.notEqual(item.id, "client")
  assert.notEqual(item.id, id)
  assert.deepEqual(await (await api("GET")).json(), next)
  assert.equal(upstream.mock.callCount(), 0)
})

test("malformed JSON, invalid UTF-8, length, topic and honeypots all reject before writing", async t => {
  const { api, post, db } = fixture(t)
  for (const body of ["", "null", "[]", "{", "x".repeat(16385), new Uint8Array([255])]) {
    assert.equal((await api("POST", body)).status, 400)
  }
  for (const payload of [
    { text: " 🏃 " }, { text: "字".repeat(241) }, { text: 123 }, { text: "测试", topic: "missing" },
    { text: "测试", website: "filled" }, { like: "seed:track:0", honeypot: "filled" },
  ]) {
    const response = await post(payload)
    assert.equal(response.status, 400)
    assert.equal((await response.json()).ok, false)
  }
  assert.equal(db.prepare("SELECT count(*) AS n FROM discussion_rate").get().n, 0)
  assert.deepEqual(await (await api("GET")).json(), { ok: true, items: [], seedLikes: {} })
})

test("migrated IDs stay strings, likes increment atomically, hidden posts disappear and cannot be liked", async t => {
  const { api, post, db } = fixture(t)
  const id = "1780000000000000001"
  db.prepare("INSERT INTO discussions(id,topic,text,date,likes) VALUES(?,?,?,?,?)")
    .run(id, "ai", "旧记录", "2026-01-01", 3)
  db.exec("INSERT INTO discussion_seed_likes(id, likes) VALUES ('seed:track:0', 2)")
  db.exec(schema)
  const actions = [id, id, "seed:track:0", "seed:track:0", "seed:ai:0"]
  const replies = await Promise.all(actions.map(like => post({ like })))
  assert.ok(replies.every(reply => reply.status === 200))
  const state = await (await api("GET")).json()
  assert.equal(state.items[0].id, id)
  assert.equal(state.items[0].likes, 5)
  assert.deepEqual(state.seedLikes, { "seed:track:0": 4, "seed:ai:0": 1 })
  db.prepare("UPDATE discussions SET hidden = 1 WHERE id = ?").run(id)
  assert.deepEqual((await (await api("GET")).json()).items, [])
  for (const like of [id, "missing", "seed:track:99", "seed:unknown:0"]) {
    assert.equal((await post({ like })).status, 404)
  }
  assert.equal(db.prepare("SELECT likes FROM discussions WHERE id = ?").get(id).likes, 5)
})

test("five posts per address in a rolling ten-minute window, only successful posts count", async t => {
  const { api, post, db } = fixture(t)
  let now = Date.now()
  t.mock.method(Date, "now", () => now)
  const send = () => post({ text: "测试观点" })
  const replies = await Promise.all(Array.from({ length: 6 }, send))
  assert.deepEqual(replies.map(r => r.status).sort(), [200, 200, 200, 200, 200, 429])
  const hash = db.prepare("SELECT ip_hash FROM discussion_rate LIMIT 1").get().ip_hash
  assert.match(hash, /^[a-f0-9]{64}$/)
  assert.equal((await post({ text: "其他读者" }, "192.0.2.11")).status, 200)
  now += 599999
  assert.equal((await send()).status, 429)
  now += 2
  assert.equal((await send()).status, 200)
  assert.equal(db.prepare("SELECT count(*) AS n FROM discussion_rate").get().n, 1)
  assert.equal((await (await api("GET")).json()).items.length, 7)
})

test("returns the latest 200 visible items in original order without deleting stored data", async t => {
  const { api, db } = fixture(t)
  const insert = db.prepare("INSERT INTO discussions(id,topic,text,date) VALUES(?, 'track', '测试', '2026-01-01')")
  for (let i = 0; i < 202; i++) insert.run(String(i))
  db.exec("UPDATE discussions SET hidden = 1 WHERE id = '200'")
  const { items } = await (await api("GET")).json()
  assert.equal(items.length, 200)
  assert.equal(items[0].id, "1")
  assert.equal(items.at(-2).id, "199")
  assert.equal(items.at(-1).id, "201")
  assert.equal(db.prepare("SELECT count(*) AS n FROM discussions").get().n, 202)
})

test("D1 failures roll writes back, never retry on Render; unbound and other routes still proxy", async t => {
  const { api, post, env, db, upstream } = fixture(t)
  db.exec("DROP TABLE discussion_seed_likes")
  const failed = await post({ text: "不能半写入" })
  assert.equal(failed.status, 500)
  assert.deepEqual(await failed.json(), { ok: false, error: "讨论未保存，请稍后再试。" })
  assert.equal(db.prepare("SELECT count(*) AS n FROM discussions").get().n, 0)
  assert.equal(db.prepare("SELECT count(*) AS n FROM discussion_rate").get().n, 0)
  assert.equal((await api("GET")).status, 500)
  const head = await api("HEAD")
  assert.equal(head.status, 500)
  assert.equal(head.body, null)
  assert.equal(upstream.mock.callCount(), 0)
  assert.equal((await (await api("GET", undefined, undefined, "poll")).json()).proxy, true)
  delete env.HLGDW_DB
  assert.equal((await (await post({ text: "旧版" })).json()).proxy, true)
  assert.equal(upstream.mock.callCount(), 2)
})
