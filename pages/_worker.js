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

async function clientHash(request) {
  // The edge supplies this header. Never take an IP from the submitted JSON.
  const ip = request.headers.get("CF-Connecting-IP") || "unknown"
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(ip))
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
    let data
    try {
      data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body))
    } catch {
      return fail(400, "请求内容无效。")
    }
    if (!data || typeof data !== "object" || Array.isArray(data) || data.website || data.honeypot) {
      return fail(400, "请求内容无效。")
    }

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

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request)
    const { method } = request
    const head = method === "HEAD"
    const fail = (status, error, headers = {}) => new Response(
      head ? null : JSON.stringify({ ok: false, error }),
      { status, headers: { ...JSON_HEADERS, ...headers } },
    )
    const allowed = ALLOW.get(pathname)
    if (!allowed) return fail(404, "not found")
    if (!allowed.includes(method)) return fail(405, "method not allowed", { Allow: allowed.join(", ") })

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
