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
