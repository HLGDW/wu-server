<div align="center">

<img src="assets/hlgdw-logo-transparent.png" alt="HLGDW" width="240" />

**从跑道，到科技。保持视野，持续向前。**

[在线访问](https://hlgdw.pages.dev) · [AI Top 20 双榜](https://hlgdw.pages.dev/#/ai) · [田径与 2027 赛历](https://hlgdw.pages.dev/#/track) · [每周发布](https://hlgdw.pages.dev/#/weekly) · [真实踩坑档案](https://hlgdw.pages.dev/#/field-notes) · [RSS 订阅](https://hlgdw.pages.dev/rss.xml)

![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-18181B?style=flat-square&labelColor=09090B)
![Render Singapore](https://img.shields.io/badge/Render-Singapore-18181B?style=flat-square&labelColor=09090B)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-Weekly%20Sync-18181B?style=flat-square&labelColor=09090B)

</div>

## 品牌释义

| 字母 | 含义 | 说明 |
| --- | --- | --- |
| H | Horizon · 视野 | 抬头看更远的地平线，不被局限在方寸之间 |
| L | Logic · 逻辑 | 用清晰的方法论拆解复杂问题，沉淀可复用工作流 |
| G | Growth · 生长 | 保持每周输出与持续迭代的长期主义 |
| D | Drive · 驱动 | 行动力至上，动手把想法真正跑通 |
| W | World · 世界 | 用体育感受身体极限，用 AI 理解技术与世界的运转 |

> 五个字母也源自五位好友的姓氏——何 · 刘 · 郭 · 戴 · 吴。HLGDW 由一人主理，带着伙伴同行的精神持续向前。

## 核心模块一览

| 模块 | 路由 | 核心能力 |
| --- | --- | --- |
| AI 实验室 & Top 20 双榜 | `#/ai` | Artificial Analysis 综合能力榜人工核验，Arena Text 人类盲测榜每周自动同步到仓库 |
| 真实踩坑档案 | `#/field-notes` | 15 款 AI 工具与免费云服务的亲测红黑榜 |
| 田径频道 & 2027 赛历 | `#/track` | 焦点大赛实时倒计时、一键导出 `.ics` 日程、图文战报 |
| 每周发布 & 互动 | `#/weekly` | 图文杂志阅读页、下期选题投票、公开讨论墙、标准 `/rss.xml` |
| 好物与未来实验室 | `#/store` | 数字资源、概念周边与待开发项目催更路线图 |
| 全局体验 | `⌘K` | 全局指令面板、Canvas 品牌分享海报、更新日志 `#/changelog`、赞助与联系 `#/sponsor` `#/contact` |

## 系统架构

```mermaid
flowchart LR
    A[GitHub Actions 每周一] --> B[更新 Arena 榜与 rss.xml]
    B --> C[HLGDW/wu-server]
    C -->|手动打包并发布| D[Cloudflare Pages<br/>hlgdw.pages.dev]
    D <--> E[Render Singapore 后端<br/>wu-server.onrender.com]
    E --> F[状态 / 留言 / 投票 / 讨论 API]
```

## 目录结构

```text
wu-server/
├── index.html              # 前端入口（单文件应用）
├── server.py               # 后端入口（Python 标准库，零依赖）
├── DESIGN_SYSTEM.md        # 设计系统规范
├── rss.xml                 # RSS 订阅源
├── assets/                 # 透明 Logo 与赞助二维码
├── data/
│   ├── llm-top20.json      # AI Top 20 双榜数据
│   ├── field-notes.json    # 踩坑档案
│   ├── store.json          # 好物
│   ├── labs.json           # 未来实验室
│   ├── sponsors.json       # 赞助与合作
│   ├── discussions.json    # 讨论墙种子内容
│   └── changelog.json      # 更新日志
├── pages/                  # 同源 /api/* 转发与调用范围
├── tests/                  # 本地回归测试
├── scripts/
│   ├── build-pages.py
│   ├── update-llm-ranking.py
│   └── generate-rss.py
└── .github/workflows/
    └── update-llm-ranking.yml
```

## 内容维护与自动化指南

| 想做的事 | 改哪个文件 |
| --- | --- |
| 更新 AI 榜单 | `data/llm-top20.json`（Arena 榜每周自动同步，AA 榜手动核验） |
| 新增踩坑档案 | `data/field-notes.json` |
| 更新好物 / 实验室 | `data/store.json` / `data/labs.json` |
| 更换赞助二维码 | `assets/qr-wechat-clean.png` / `assets/qr-alipay-clean.png` |
| 发布更新日志 | `data/changelog.json` |

执行 `python server.py`，打开 `http://localhost:10000`。设置了 `PORT` 时改用对应端口。运行以下检查可以验证本地功能，不会向线上发帖、投票或转发邮件。

```sh
python -m unittest discover -s tests -v
node --test tests/worker.test.mjs
python scripts/generate-rss.py
```

在 GitHub Actions 中选择 `Update LLM Top 20 Ranking → Run workflow` 可手动触发周更。需要仓库内容写权限。脚本保留 AA 榜和已有简评。数据不完整时会失败并保留原文件。

## 发布与验证

Cloudflare Pages 使用直接上传。推送到 GitHub 后，主站需要单独发布。使用有该项目权限的 Wrangler 账号，在仓库根目录将公开资源和同源转发程序打包到新目录中。

```sh
python scripts/build-pages.py ../hlgdw-pages
wrangler pages deploy ../hlgdw-pages --project-name hlgdw --branch preview
```

在预览地址打开 `/#/news/0`、`/#/weekly`、`/#/discuss` 和 `/rss.html`，检查 `/api/status`、`/api/poll`、`/api/discussions` 返回 JSON。预览和生产共用 Render 服务，写入测试请用本地隔离数据。核对通过后执行 `wrangler pages deploy ../hlgdw-pages --project-name hlgdw --branch main`，再复查主站。同一发布包中的 `_worker.js` 和 `_routes.json` 用于保留同源 API。

Render 当前使用免费实例。留言、投票和讨论写在实例的本地 JSON 文件中，重启或重新部署可能丢失。联系表单确认的是服务器保存结果，邮件转发还取决于邮箱激活和投递情况。不要把运行时记录加入仓库或发布包。

## 联系与支持

- 官网：https://hlgdw.pages.dev
- 后端：https://wu-server.onrender.com
- 邮箱：2899265225@qq.com
- 赞助与合作：https://hlgdw.pages.dev/#/sponsor
