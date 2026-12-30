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
  const api = (method, body, ip = "192.0.2.10", route = "discussions", ctx) =>
    worker.fetch(new Request("https://example.invalid/api/" + route + "?ignore", {
      method, body, headers: { "CF-Connecting-IP": ip, "Content-Type": "application/json" },
    }), env, ctx)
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
  const edgePing = await api("GET", undefined, undefined, "ping")
  assert.equal(edgePing.status, 200)
  assert.equal((await edgePing.json()).pong, true)
  assert.equal(upstream.mock.callCount(), 0)
  delete env.HLGDW_DB
  assert.equal((await (await post({ text: "旧版" })).json()).proxy, true)
  assert.equal(upstream.mock.callCount(), 1)
  assert.equal((await (await api("GET", undefined, undefined, "ping")).json()).proxy, true)
  assert.equal(upstream.mock.callCount(), 2)
})

test("D1-bound status and ping answer at the edge without calling Render", async t => {
  const { api, env, upstream } = fixture(t)
  upstream.mock.mockImplementation(() => { throw Error("Render must not be called") })
  for (const method of ["GET", "HEAD"]) {
    for (const route of ["status", "ping"]) {
      const response = await api(method, undefined, undefined, route)
      assert.equal(response.status, 200)
      assert.equal(response.headers.get("cache-control"), "no-store")
      if (method === "HEAD") {
        assert.equal(response.body, null)
        continue
      }
      const data = await response.json()
      assert.equal(data.edge, true)
      assert.equal("proxy" in data, false)
      if (route === "ping") {
        assert.equal(data.pong, true)
        assert.equal(typeof data.ts, "number")
      } else {
        assert.equal(data.ok, true)
        assert.equal(data.status, "online")
        assert.equal(data.service, "hlgdw-edge")
        assert.equal(data.db, "connected")
        assert.equal(data.region, "Hefei (China)")
        assert.match(data.server_time, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC$/)
      }
    }
  }
  assert.equal(upstream.mock.callCount(), 0)
  assert.equal((await api("POST", "{}", "192.0.2.10", "status")).status, 405)
  assert.equal((await api("POST", "{}", "192.0.2.10", "ping")).status, 405)
  assert.equal(upstream.mock.callCount(), 0)
  const realDb = env.HLGDW_DB
  env.HLGDW_DB = { prepare: () => ({}), batch: async () => { throw Error("D1 down") } }
  const degraded = await api("GET", undefined, undefined, "status")
  assert.equal(degraded.status, 200)
  assert.equal(degraded.headers.get("cache-control"), "no-store")
  const info = await degraded.json()
  assert.equal(info.ok, true)
  assert.equal(info.db, "unavailable")
  assert.equal("messages_received" in info, false)
  assert.equal("proxy" in info, false)
  assert.equal(upstream.mock.callCount(), 0)
  env.HLGDW_DB = realDb
})

test("D1 poll keeps four counts, validates issue and choices, and separates receipts from votes", async t => {
  const { api, db, upstream } = fixture(t)
  const poll = (method = "GET", body, ip) => api(method, JSON.stringify(body), ip, "poll")
  const head = await poll("HEAD")
  assert.equal(head.body, null)
  assert.equal(head.status, 200)
  assert.equal(head.headers.get("cache-control"), "no-store")
  assert.deepEqual(await (await poll()).json(), { ok: true, counts: [0, 0, 0, 0] })
  for (const body of [null, {}, "1", [], { choice: 3 }, { choice: "1" }, { choice: true },
    { choice: -1 }, { choice: 0.5 }, { choice: null, option: 1 }, { choice: 1, website: "spam" }]) {
    assert.equal((await poll("POST", body)).status, 400)
  }
  assert.equal((await poll("POST", { choice: 1, poll: "old" })).status, 409)
  assert.equal(db.prepare("SELECT count(*) AS n FROM poll_rate").get().n, 0)

  // Simulate an import and a subsequent idempotent schema application.
  db.exec("INSERT INTO poll_counts VALUES ('issue2', 2, 11), ('issue1', 0, 90)")
  db.exec(schema)
  const first = await poll("POST", { option: 2 })
  assert.deepEqual(await first.json(), { ok: true, counts: [0, 0, 12, 0] })
  assert.equal((await poll("POST", { choice: 0 })).status, 429)
  const next = await poll("POST", { poll: "issue2", choice: 0 }, "192.0.2.11")
  assert.deepEqual(await next.json(), { ok: true, counts: [1, 0, 12, 0] })
  const rates = db.prepare("SELECT * FROM poll_rate").all()
  assert.equal(rates.length, 2)
  assert.ok(rates.every(row => !("choice" in row) && /^[a-f0-9]{64}$/.test(row.ip_hash)))
  assert.equal(upstream.mock.callCount(), 0)
})

test("concurrent votes from one address count once, limits expire independently of totals", async t => {
  const { api, db } = fixture(t)
  let now = Date.now()
  t.mock.method(Date, "now", () => now)
  const send = () => api("POST", '{"choice":1}', undefined, "poll")
  const replies = await Promise.all(Array.from({ length: 6 }, send))
  assert.deepEqual(replies.map(r => r.status).sort(), [200, 429, 429, 429, 429, 429])
  now += 599999
  assert.equal((await send()).status, 429)
  now++
  assert.deepEqual((await (await send()).json()).counts, [0, 2, 0, 0])
  assert.equal(db.prepare("SELECT count(*) AS n FROM poll_rate").get().n, 1)
})

const contactData = { name: "读者", email: "reader@example.invalid", category: "技术交流", message: "测试留言" }

test("D1 contacts and legacy aliases share a receipt, send once, expose only counts", async t => {
  const { api, db, upstream } = fixture(t)
  const pending = []
  const ctx = { waitUntil: task => pending.push(task) }
  const send = (form, route) => api("POST", JSON.stringify(form), undefined, route, ctx)
  const { email, ...rest } = contactData
  const messages = await Promise.all([
    send({ ...rest, contact: email, category: "合作", name: " 读者  " }, "message"),
    send({ ...rest, email, category: "项目合作", id: 999, at: "ignored" }, "contact"),
  ])
  for (const response of messages) {
    assert.equal(response.status, 201)
    assert.equal(response.headers.get("cache-control"), "no-store")
    assert.deepEqual(await response.json(), { ok: true, id: 1, total: 1 })
  }
  await Promise.all(pending)
  assert.equal(upstream.mock.callCount(), 1)
  const [url, init] = upstream.mock.calls[0].arguments
  assert.ok(url.startsWith("https://formsubmit.co/ajax/"))
  assert.equal(init.redirect, "manual")
  assert.equal(init.credentials, "omit")
  const mail = JSON.parse(init.body)
  assert.equal(mail.留言, rest.message)
  assert.equal(mail.类型, "项目合作")
  assert.equal(mail.email, email)
  assert.equal(mail.name, "读者")
  assert.match(mail.时间, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC$/)
  db.exec(schema)
  const item = db.prepare("SELECT * FROM contacts").get()
  assert.equal(item.id, 1)
  assert.equal(item.at, mail.时间)
  assert.equal(item.category, "项目合作")
  assert.equal(item.email, email)
  assert.ok(!("ip" in item) && !("ip_hash" in item))
  assert.equal((await api("GET", undefined, undefined, "contact")).status, 405)
  assert.equal((await api("GET", undefined, undefined, "message")).status, 405)
  const status = await api("GET", undefined, undefined, "status")
  const snapshot = await status.json()
  assert.equal(status.status, 200)
  assert.equal(status.headers.get("cache-control"), "no-store")
  assert.equal(snapshot.ok, true)
  assert.equal(snapshot.status, "online")
  assert.equal(snapshot.service, "hlgdw-edge")
  assert.equal(snapshot.edge, true)
  assert.equal(snapshot.region, "Hefei (China)")
  assert.equal(snapshot.runtime, "Cloudflare Pages Functions")
  assert.equal(snapshot.db, "connected")
  assert.equal("proxy" in snapshot, false)
  assert.equal(snapshot.messages_received, 1)
  assert.match(snapshot.server_time, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC$/)
  assert.equal(upstream.mock.callCount(), 1)
  const statusHead = await api("HEAD", undefined, undefined, "status")
  assert.equal(statusHead.status, 200)
  assert.equal(statusHead.body, null)
  assert.equal(upstream.mock.callCount(), 1)
})

test("contacts validate lengths, controls and honeypots, rate limit distinct submissions, retain history", async t => {
  const { api, db, env, upstream } = fixture(t)
  let now = Date.now()
  t.mock.method(Date, "now", () => now)
  env.DISABLE_CONTACT_EMAIL = "1"
  const send = (changes = {}, ip) => api("POST", JSON.stringify({ ...contactData, ...changes }), ip, "contact",
    { waitUntil() { assert.fail("test environment should not send email") } })
  for (const bad of [
    { name: " " }, { name: "abc\r\nxyz" }, { name: "🏃".repeat(41) }, { email: "bad" },
    { email: "a".repeat(80) + "@test.org" }, { email: "x\n@y.z" }, { message: false },
    { message: " " }, { message: "字".repeat(2001) }, { website: "spam" }, { honeypot: "spam" },
  ]) assert.equal((await send(bad)).status, 400)
  assert.equal(db.prepare("SELECT count(*) AS n FROM contacts").get().n, 0)
  const messages = Array.from({ length: 6 }, (_, i) => ({ message: "留言" + i, category: "未知" }))
  const replies = await Promise.all(messages.map(msg => send(msg)))
  assert.deepEqual(replies.map(r => r.status).sort(), [201, 201, 201, 201, 201, 429])
  const saved = messages[replies.findIndex(r => r.status === 201)]
  assert.equal((await send(saved)).status, 201)
  assert.equal(db.prepare("SELECT count(*) AS n FROM contacts WHERE category='其他'").get().n, 5)
  assert.equal((await send({ message: "🏃".repeat(2000) }, "192.0.2.11")).status, 201)
  now += 600000
  assert.equal((await send(saved)).status, 201)
  assert.equal(db.prepare("SELECT count(*) AS n FROM contact_rate").get().n, 1)
  assert.equal(db.prepare("SELECT count(*) AS n FROM contacts").get().n, 7)
  assert.equal(upstream.mock.callCount(), 0)
})

test("mail failure still confirms saved contact, repeated submission never retries relay", async t => {
  const { api, db, upstream } = fixture(t)
  const pending = []
  upstream.mock.mockImplementation(() => { throw Error("relay unavailable") })
  const send = () => api("POST", JSON.stringify(contactData), undefined, "contact",
    { waitUntil: task => pending.push(task) })
  assert.equal((await send()).status, 201)
  await Promise.all(pending)
  assert.equal((await send()).status, 201)
  assert.equal(db.prepare("SELECT count(*) AS n FROM contacts").get().n, 1)
  assert.equal(upstream.mock.callCount(), 1)
})

test("D1 transaction failure rolls back both receipts and mutations, no fallback nor email", async t => {
  const { api, db, env, upstream } = fixture(t)
  db.exec(`CREATE TRIGGER block_contact BEFORE INSERT ON contact_rate
    BEGIN SELECT RAISE(ABORT,'rollback'); END;
    CREATE TRIGGER block_vote BEFORE INSERT ON poll_counts
    BEGIN SELECT RAISE(ABORT,'rollback'); END;`)
  for (const route of ["poll", "contact", "message"]) {
    const body = JSON.stringify(route === "poll" ? { choice: 1 } : contactData)
    const response = await api("POST", body, undefined, route, { waitUntil() { assert.fail() } })
    assert.equal(response.status, 500)
    assert.equal((await response.json()).ok, false)
  }
  for (const table of ["contacts", "contact_rate", "poll_counts", "poll_rate"]) {
    assert.equal(db.prepare("SELECT count(*) AS n FROM " + table).get().n, 0)
  }
  assert.equal(upstream.mock.callCount(), 0)
  db.exec("DROP TABLE poll_counts")
  assert.equal((await api("GET", undefined, undefined, "poll")).status, 500)
  const head = await api("HEAD", undefined, undefined, "poll")
  assert.equal(head.status, 500)
  assert.equal(head.body, null)
  assert.equal(upstream.mock.callCount(), 0)
  delete env.HLGDW_DB
  assert.equal((await (await api("GET", undefined, undefined, "poll")).json()).proxy, true)
})
