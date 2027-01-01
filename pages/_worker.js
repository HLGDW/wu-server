// Cloudflare Pages advanced mode. Keep this list in sync with server.py.
const ORIGIN = "https://wu-server.onrender.com"
const ALLOW = new Map([
  ["/api/status", ["GET", "HEAD"]],
  ["/api/ping", ["GET", "HEAD"]],
  ["/api/poll", ["GET", "HEAD", "POST"]],
  ["/api/discussions", ["GET", "HEAD", "POST"]],
  ["/api/contact", ["POST"]],
  ["/api/message", ["POST"]],
])
const MAX_BODY = 16384
const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
}

// Bound reads even if Content-Length is missing. A fixed-size byte array lets
// Workers generate the Content-Length that BaseHTTPRequestHandler needs.
async function readBody(request) {
  if (!request.body || Number(request.headers.get("Content-Length")) > MAX_BODY) return null
  const bytes = new Uint8Array(MAX_BODY)
  const reader = request.body.getReader()
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return size ? bytes.subarray(0, size) : null
      if (size + value.byteLength > MAX_BODY) {
        await reader.cancel()
        return null
      }
      bytes.set(value, size)
      size += value.byteLength
    }
  } finally {
    reader.releaseLock()
  }
}

const POST_WINDOW_MS = 600_000
const POST_LIMIT = 5
const encoder = new TextEncoder()

async function clientHash(request, scope = "") {
  // The edge supplies this header. Never take an IP from the submitted JSON.
  const ip = request.headers.get("CF-Connecting-IP") || "unknown"
  return sha256(scope ? scope + "/" + ip : ip)
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
}

// Use the same topic and seed definitions as the UI, including future edits.
async function discussionTopics(request, env) {
  const url = new URL("/data/discussions.json", request.url)
  const asset = await env.ASSETS.fetch(new Request(url))
  if (!asset.ok) throw new Error("Discussion topics unavailable")
  const { topics } = await asset.json()
  if (!Array.isArray(topics)) throw new Error("Invalid discussion topics")
  return topics
}

async function discussions(request, env, body, fail) {
  const db = env.HLGDW_DB
  const writes = []
  let reaction = false
  if (request.method === "POST") {
    const data = readData(body)
    if (!data) return fail(400, "请求内容无效。")

    if (data.like) {
      reaction = true
      const id = data.like
      if (typeof id !== "string") return fail(400, "请求内容无效。")
      if (id.startsWith("seed:")) {
        const topics = await discussionTopics(request, env)
        if (!topics.some(t => t.seed.some((_, i) => id === "seed:" + t.id + ":" + i))) {
          return fail(404, "未找到这条讨论，请刷新后重试。")
        }
        writes.push(db.prepare(`
          INSERT INTO discussion_seed_likes (id, likes) VALUES (?, 1)
          ON CONFLICT(id) DO UPDATE SET likes = likes + 1`).bind(id))
      } else {
        writes.push(db.prepare(`
          UPDATE discussions SET likes = likes + 1 WHERE id = ? AND hidden = 0`).bind(id))
      }
    } else {
      const text = typeof data.text === "string" ? data.text.trim() : ""
      const length = [...text].length
      if (length < 2 || length > 240) return fail(400, "请填写 2 到 240 字的观点。")
      const { topic = "track" } = data
      const topics = await discussionTopics(request, env)
      if (!topics.some(t => t.id === topic)) return fail(400, "请选择讨论话题。")
      const label = (value, fallback, max) =>
        [...(typeof value === "string" && value.trim() || fallback)].slice(0, max).join("")
      const nick = label(data.nick, "匿名读者", 20)
      const badge = label(data.badge, "读者", 10)
      const id = crypto.randomUUID()
      const hash = await clientHash(request)
      const now = Date.now()
      const date = new Date(now).toISOString().slice(0, 10)
      // The check and insert share one D1 transaction across all isolates.
      writes.push(
        db.prepare("DELETE FROM discussion_rate WHERE posted_at < ?").bind(now - POST_WINDOW_MS),
        db.prepare(`
          INSERT INTO discussions (id, topic, nick, badge, text, date)
          SELECT ?, ?, ?, ?, ?, ?
          WHERE (SELECT count(*) FROM discussion_rate WHERE ip_hash = ?) < ?`)
          .bind(id, topic, nick, badge, text, date, hash, POST_LIMIT),
        db.prepare(`
          INSERT INTO discussion_rate (ip_hash, posted_at)
          SELECT ?, ? FROM discussions WHERE id = ?`).bind(hash, now, id),
      )
    }
  }

  // Mutations and the response snapshot succeed or roll back together.
  const results = await db.batch([
    ...writes,
    db.prepare(`
      SELECT id, topic, nick, badge, text, date, likes FROM discussions
      WHERE hidden = 0 ORDER BY seq DESC LIMIT 200`),
    db.prepare("SELECT id, likes FROM discussion_seed_likes"),
  ])
  if (writes.length && results[writes.length - 1].meta.changes === 0) {
    return reaction
      ? fail(404, "未找到这条讨论，请刷新后重试。")
      : fail(429, "发布太频繁，请稍后再试。")
  }
  const items = results[writes.length].results.reverse()
  const seedLikes = Object.fromEntries(results[writes.length + 1].results.map(row => [row.id, row.likes]))
  return new Response(request.method === "HEAD" ? null : JSON.stringify({ ok: true, items, seedLikes }), {
    headers: JSON_HEADERS,
  })
}

// Match js/pages/weekly.js. A stale form must not vote in a different issue.
const POLL = "issue2"
const CATEGORIES = new Set(["意见反馈", "加入我们", "技术交流", "项目合作", "其他",
  "选题建议", "工具投稿", "加入共创", "商业合作"])

function readData(body) {
  try {
    const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body))
    return data && typeof data === "object" && !Array.isArray(data) &&
      !data.website && !data.honeypot ? data : null
  } catch {
    return null
  }
}

function reply(request, data, status = 200) {
  return new Response(request.method === "HEAD" ? null : JSON.stringify(data), {
    status, headers: JSON_HEADERS,
  })
}

async function poll(request, db, body, fail) {
  const writes = []
  if (request.method === "POST") {
    const data = readData(body)
    if (!data) return fail(400, "请求内容无效。")
    const choice = "choice" in data ? data.choice : data.option
    if (!Number.isInteger(choice) || choice < 0 || choice > 2) {
      return fail(400, "请选择有效的投票选项。")
    }
    if ("poll" in data && data.poll !== POLL) return fail(409, "投票已更新，请刷新后再投。")

    const now = Date.now()
    const hash = await clientHash(request, "poll/" + POLL)
    const nonce = crypto.randomUUID()
    // Only the writer that acquired this receipt can increment the aggregate.
    // Both operations and the snapshot are in one D1 transaction.
    writes.push(
      db.prepare("DELETE FROM poll_rate WHERE posted_at <= ?").bind(now - POST_WINDOW_MS),
      db.prepare(`INSERT INTO poll_rate(issue, ip_hash, nonce, posted_at)
        VALUES (?, ?, ?, ?) ON CONFLICT(issue, ip_hash) DO NOTHING`).bind(POLL, hash, nonce, now),
      db.prepare(`INSERT INTO poll_counts(issue, choice, votes)
        SELECT issue, ?, 1 FROM poll_rate WHERE issue = ? AND ip_hash = ? AND nonce = ?
        ON CONFLICT(issue, choice) DO UPDATE SET votes = votes + 1`).bind(choice, POLL, hash, nonce),
    )
  }
  const results = await db.batch([
    ...writes,
    db.prepare("SELECT choice, votes FROM poll_counts WHERE issue = ?").bind(POLL),
  ])
  if (writes.length && !results[writes.length - 1].meta.changes) {
    return fail(429, "当前网络近 10 分钟内已投票，请稍后再试。")
  }
  const counts = [0, 0, 0, 0]
  for (const { choice, votes } of results[writes.length].results) counts[choice] = votes
  return reply(request, { ok: true, counts })
}

// Use the same mail relay as server.py. No second call to Render, redirects,
// logging of personal fields or retries. Acceptance only confirms D1 storage.
async function notifyOwner({ name, email, category, message, at }) {
  try {
    const response = await fetch("https://formsubmit.co/ajax/2899265225@qq.com", {
      method: "POST", redirect: "manual", credentials: "omit", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        name, email, _subject: "HLGDW 网站新留言 · " + category + " · " + name,
        类型: category, 留言: message, 时间: at, _template: "table",
      }),
    })
    await response.body?.cancel()
  } catch {
    // A relay failure cannot invalidate a committed message.
  }
}

async function contact(request, env, ctx, body, fail) {
  const data = readData(body)
  if (!data) return fail(400, "请求内容无效。")
  const field = value => typeof value === "string" ? value.trim() : ""
  const name = field(data.name)
  const email = field("email" in data ? data.email : data.contact)
  const message = field(data.message)
  let category = field(data.category)
  if (category === "合作") category = "项目合作"
  if (!CATEGORIES.has(category)) category = "其他"
  if (!name || [...name].length > 40 || /[\u0000-\u001f\u007f\u2028\u2029]/.test(name)) {
    return fail(400, "请填写 1 到 40 字的称呼。")
  }
  if ([...email].length > 80 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
      /[\u0000-\u001f\u007f]/.test(email)) return fail(400, "请填写有效的邮箱。")
  if (!message || [...message].length > 2000 || message.includes("\u0000")) {
    return fail(400, "请填写 1 到 2000 字的留言。")
  }

  const db = env.HLGDW_DB
  const now = Date.now()
  const at = new Date(now).toISOString().slice(0, 19).replace("T", " ") + " UTC"
  const ip = await clientHash(request, "contact")
  const fingerprint = await sha256(JSON.stringify([ip, name, email, category, message]))
  const receipt = crypto.randomUUID()
  const [, saved, , response] = await db.batch([
    db.prepare("DELETE FROM contact_rate WHERE posted_at <= ?").bind(now - POST_WINDOW_MS),
    db.prepare(`INSERT INTO contacts (name, email, category, message, at, receipt)
      SELECT ?, ?, ?, ?, ?, ?
      WHERE (SELECT count(*) FROM contact_rate WHERE ip_hash = ?) < ?
      AND NOT EXISTS (SELECT 1 FROM contact_rate WHERE fingerprint = ?)`)
      .bind(name, email, category, message, at, receipt, ip, POST_LIMIT, fingerprint),
    db.prepare(`INSERT INTO contact_rate(fingerprint, ip_hash, posted_at, contact_id)
      SELECT ?, ?, ?, id FROM contacts WHERE receipt = ?`).bind(fingerprint, ip, now, receipt),
    db.prepare(`SELECT contact_id AS id, (SELECT count(*) FROM contacts) AS total
      FROM contact_rate WHERE fingerprint = ?`).bind(fingerprint),
  ])
  const record = response.results[0]
  if (!record) return fail(429, "提交太频繁，请稍后再试。")
  if (saved.meta.changes && ctx?.waitUntil && env.DISABLE_CONTACT_EMAIL !== "1") {
    ctx.waitUntil(notifyOwner({ name, email, category, message, at }))
  }
  return reply(request, { ok: true, id: record.id, total: record.total }, 201)
}

// Bound deployments answer health checks at the edge, so a sleeping Render
// instance cannot turn them into 502s. Only GET/HEAD reach this path. D1 is
// checked with read-only queries (SELECT 1 plus an aggregate count); no contact
// fields, messages, or other business record content are selected or exposed.
async function edgeStatus(request, db) {
  let dbState = "unavailable"
  let messagesReceived
  try {
    const [, counts] = await db.batch([
      db.prepare("SELECT 1 AS ok"),
      db.prepare("SELECT count(*) AS total FROM contacts"),
    ])
    dbState = "connected"
    const total = counts?.results?.[0]?.total
    if (Number.isInteger(total)) messagesReceived = total
  } catch {
    dbState = "unavailable"
  }
  const data = {
    ok: true,
    status: "online",
    service: "hlgdw-edge",
    edge: true,
    region: "Hefei (China)",
    runtime: "Cloudflare Pages Functions",
    db: dbState,
    server_time: new Date().toISOString().slice(0, 19).replace("T", " ") + " UTC",
  }
  if (messagesReceived !== undefined) data.messages_received = messagesReceived
  return reply(request, data)
}

// Only this static download exceeds the Pages single-file limit. The packer
// verifies the signed APK and names each asset by the digest of the complete file.
const APK_CHUNK = 16 * 1024 * 1024
async function androidAsset(request, env) {
  const head = request.method === "HEAD"
  const error = (status, headers = {}) => new Response(null, {
    status, headers: { "Cache-Control": "no-store", ...headers },
  })
  if (!head && request.method !== "GET") return error(405, { Allow: "GET, HEAD" })
  const asset = name => env.ASSETS.fetch(new Request(new URL("/downloads/" + name, request.url)))
  const meta = await asset("android.json")
  if (meta.status !== 200 || !meta.headers.get("Content-Type")?.includes("application/json")) return error(503)
  const { bytes, sha256, fileName } = await meta.json()
  if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > APK_CHUNK * 12 ||
      !/^[a-f0-9]{64}$/.test(sha256) || !/^HLGDW-X-\d+\.\d+\.\d+\.apk$/.test(fileName)) return error(503)

  const etag = '"' + sha256 + '"'
  let start = 0, end = bytes - 1, status = 200
  const range = request.headers.get("Range")
  const match = request.headers.get("If-Range")
  if (!head && range && (!match || match === etag)) {
    const spec = /^bytes=(\d*)-(\d*)$/i.exec(range)
    const invalid = () => error(416, { "Content-Range": "bytes */" + bytes })
    if (!spec || (!spec[1] && !spec[2])) return invalid()
    if (spec[1]) {
      start = Number(spec[1])
      if (spec[2]) end = Math.min(end, Number(spec[2]))
    } else {
      start = Math.max(0, bytes - Number(spec[2]))
    }
    if (start > end) return invalid()
    status = 206
  }
  const length = end - start + 1
  const headers = {
    "Content-Type": "application/vnd.android.package-archive",
    "Content-Disposition": 'attachment; filename="' + fileName + '"',
    "Content-Length": String(length),
    "Accept-Ranges": "bytes", "ETag": etag,
    "Cache-Control": "no-store, no-transform", "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  }
  if (status === 206) headers["Content-Range"] = "bytes " + start + "-" + end + "/" + bytes
  if (head) return new Response(null, { headers })

  // Validate all responses before sending any bytes. A missing segment may
  // resolve to the HTML shell with a misleading 200 status on Pages.
  const parts = []
  for (let index = Math.floor(start / APK_CHUNK); index <= Math.floor(end / APK_CHUNK); index++) {
    const pos = index * APK_CHUNK
    const size = Math.min(APK_CHUNK, bytes - pos)
    const part = await asset("android-" + sha256 + "-" + index + ".bin")
    if (part.status !== 200 || !part.body || !part.headers.get("Content-Type")?.startsWith("application/octet-stream") ||
        (part.headers.has("Content-Length") && Number(part.headers.get("Content-Length")) !== size)) {
      await part.body?.cancel()
      for (const prev of parts) await prev.body.cancel()
      return error(503)
    }
    parts.push({ body: part.body, from: Math.max(0, start - pos), to: Math.min(size, end + 1 - pos), size })
  }

  // Workers derive Content-Length from FixedLengthStream. Pipe full pieces
  // natively, slicing only for resumed transfers. Never buffer the whole APK.
  const stream = typeof FixedLengthStream === "function" ? new FixedLengthStream(length) : new TransformStream()
  async function transfer() {
    for (const { body, from, to, size } of parts) {
      if (from === 0 && to === size) {
        await body.pipeTo(stream.writable, { preventClose: true })
      } else {
        const reader = body.getReader()
        const writer = stream.writable.getWriter()
        try {
          for (let offset = 0; offset < to;) {
            const { done, value } = await reader.read()
            if (done) throw new Error("APK segment truncated")
            if (offset + value.length > from) {
              await writer.write(value.subarray(Math.max(0, from - offset), to - offset))
            }
            offset += value.length
          }
        } finally {
          writer.releaseLock()
          await reader.cancel()
        }
      }
    }
    await stream.writable.close()
  }
  transfer().catch(() => stream.writable.abort()).catch(() => {})
  return new Response(stream.readable, { status, headers })
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url)
    if (!pathname.startsWith("/api/")) {
      try {
        if (pathname === "/downloads/hlgdw-x.apk") return await androidAsset(request, env)
        return await env.ASSETS.fetch(request)
      } catch {
        return new Response(request.method === "HEAD" ? null : "服务暂时不可用，请稍后重试。", {
          status: 502,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        })
      }
    }
    const { method } = request
    const head = method === "HEAD"
    const fail = (status, error, headers = {}) => new Response(
      head ? null : JSON.stringify({ ok: false, error }),
      { status, headers: { ...JSON_HEADERS, ...headers } },
    )
    const allowed = ALLOW.get(pathname)
    if (!allowed) return fail(404, "not found")
    if (!allowed.includes(method)) return fail(405, "method not allowed", { Allow: allowed.join(", ") })

    // Edge-local health checks when D1 is bound. Unbound deployments keep the
    // Render fallback below. Only GET/HEAD are allowed on these two routes.
    if (env.HLGDW_DB && (pathname === "/api/status" || pathname === "/api/ping")) {
      if (method !== "GET" && method !== "HEAD") {
        return fail(405, "method not allowed", { Allow: "GET, HEAD" })
      }
      if (pathname === "/api/ping") return reply(request, { pong: true, ts: Date.now() / 1000, edge: true })
      return edgeStatus(request, env.HLGDW_DB)
    }

    // server.py uses paths and JSON only. Never copy queries, cookies,
    // Authorization, or arbitrary forwarding headers to the backend.
    const headers = new Headers({ Accept: "application/json", "Cache-Control": "no-store" })
    let body
    if (method === "POST") {
      body = await readBody(request).catch(() => null)
      if (!body) return fail(400, "请求内容无效。")
      headers.set("Content-Type", "application/json; charset=utf-8")
      const ip = request.headers.get("CF-Connecting-IP")
      if (ip) headers.set("X-Forwarded-For", ip)
    }

    // An unbound deployment keeps the Render API. Never split writes between
    // databases if D1 is temporarily unavailable on a bound deployment.
    if (pathname === "/api/poll" && env.HLGDW_DB) {
      try {
        return await poll(request, env.HLGDW_DB, body, fail)
      } catch {
        return fail(500, method === "POST" ? "投票未保存，请稍后再试。" : "票数暂时无法读取。")
      }
    }
    if ((pathname === "/api/contact" || pathname === "/api/message") && env.HLGDW_DB) {
      try {
        return await contact(request, env, ctx, body, fail)
      } catch {
        return fail(500, "未收到留言回执，请改用邮箱联系。")
      }
    }
    if (pathname === "/api/discussions" && env.HLGDW_DB) {
      try {
        return await discussions(request, env, body, fail)
      } catch {
        return fail(500, method === "POST" ? "讨论未保存，请稍后再试。" : "讨论暂时无法读取。")
      }
    }

    try {
      const response = await fetch(ORIGIN + pathname, {
        method, headers, body, redirect: "manual", credentials: "omit",
        cf: { cacheTtlByStatus: { "100-599": -1 } },
      })
      if ((response.status >= 300 && response.status < 400) ||
          !/^application\/json(?:\s*;|$)/i.test(response.headers.get("Content-Type") || "")) {
        return fail(502, "服务暂时不可用，请稍后重试。")
      }
      return new Response(head ? null : response.body, { status: response.status, headers: JSON_HEADERS })
    } catch {
      return fail(502, "服务暂时不可用，请稍后重试。")
    }
  },
}
