# HLGDW

Personal website — 电子信息科学与技术，关注 AI Agent 与信号系统。

Live: https://wu-server.onrender.com (Singapore, Render free tier)

## Structure

- `index.html` — the whole page (light editorial theme by default, carbon dark toggle,
  system font stack, hero live panel, project diagrams, changelog)
- `favicon.svg`, `og.jpg` — icon and social share image
- `studio-desk.jpg`, `studio-corner.jpg`, `signal.jpg` — studio photography
- `fan-desk.jpg`, `fan-corner.jpg`, `fan-signal.jpg` — portrait crops for the hero fan cards
- `llms.txt`, `robots.txt`, `sitemap.xml` — machine-readable site index
- `site-data.json` — **edit this file** to change the contact email, GitHub / Bilibili
  links, the project list, the workflow table, and the changelog. Leave a link as `""` to show it
  as “链接待补充” instead of a dead link.
- `server.py` — Python standard library only, zero dependencies (~25 MB RAM)
- `render.yaml` — Render service definition

## Endpoints

- `GET /api/status` — live uptime, Python version, memory usage, message count
- `GET /api/ping` — latency probe
- `POST /api/contact` — contact form; validated and rate limited (5 per IP per
  10 minutes), stored in `contacts.json` next to `server.py`
- `POST /api/message` — legacy alias of `/api/contact`

Note: Render's free tier filesystem is ephemeral, so `contacts.json` is lost when
the instance restarts or redeploys. The free instance also sleeps when idle;
the first visit after that takes a while to wake.

## Run locally

```bash
python server.py   # PORT env, default 10000
```
