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

## HLGDW 2.5

| 入口 | 用法 |
| --- | --- |
| [田径](https://hlgdw.pages.dev/#/track) | 阅读战报，把 2027 年比赛以全天事件导入日历。 |
| [百米实验室](https://hlgdw.pages.dev/#/track-lab) | 输入成绩，查看 60 米和冲线瞬间的距离差。页面列出原始计时、视频分析和插值方法，链接保留成绩与选中的时刻。 |
| [AI 双榜](https://hlgdw.pages.dev/#/ai) | 查看 Artificial Analysis 与 Arena Text，选 2–3 个模型跨榜对比。链接中的 `?compare=` 保存模型 ID。另有 [15 篇踩坑档案](https://hlgdw.pages.dev/#/field-notes)。 |
| [每周发布](https://hlgdw.pages.dev/#/weekly) | 读文章、复制选段、下载海报、参与选题投票和讨论，或用 [RSS](https://hlgdw.pages.dev/rss.html) 订阅。 |
| [好物](https://hlgdw.pages.dev/#/store) · [未来实验室](https://hlgdw.pages.dev/#/labs) | 9 项数字资源直接下载、1 套在线工作流、6 款周边登记意向。概念设计未量产。催更状态保存在本机。田径页和实验室页签共用一个百米模拟器。 |
| [个人成绩](https://hlgdw.pages.dev/#/pb) · [号码布](https://hlgdw.pages.dev/#/bib) · [工具箱](https://hlgdw.pages.dev/#/tools) | 对比两次成绩并导出 XLSX，制作两种尺寸的 PNG。比赛对比中的身位是估算，号码布仅用于纪念。 |
| [模型选择助手](https://hlgdw.pages.dev/#/ai-assistant) · [工作流库](https://hlgdw.pages.dev/#/workflows) | 按任务和预算偏好筛选，参考自己测出的首字耗时。查看 12 套指令范例并填入自己的材料。 |
| [我的空间](https://hlgdw.pages.dev/#/space) | 续读、保存收藏和本机历史，导出或导入备份。清除浏览器存储前请先导出。双榜趋势最多保存 26 期本机快照，首次访问不显示虚构名次变化。 |
| 全站 | 按 Ctrl / ⌘ + K 搜栏目、文章、模型，Esc 关闭当前弹层。[联系](https://hlgdw.pages.dev/#/contact) · [赞助](https://hlgdw.pages.dev/#/sponsor) · [更新记录](https://hlgdw.pages.dev/#/changelog) |

## 开发与内容维护

运行 `python server.py`，访问 `http://localhost:10000`。可用环境变量 `PORT` 更换端口。前端使用原生 ES Modules 和 CSS，无框架和编译步骤。后端只需 Python 标准库。

- `index.html` 提供入口、SEO 元信息和弹层外壳。唯一的 hash 路由在 `js/main.js`，按需加载 `js/pages/`。样式从 `css/base.css` 到 `css/mobile.css` 依次加载。共用请求、搜索、动效、海报分别在 `js/api.js`、`js/palette.js`、`js/motion.js`、`js/poster.js`。
- `js/content.js` 中的 NEWS 和 ARTICLES 供阅读器与 `scripts/generate-rss.py` 共用。新稿使用固定 id 或周刊键，设置 pubDate。旧稿保留 legacyIndex 和 RSS GUID，不按新排序重编号。支持 `#/news/:id`、`#/weekly/:id`、`#/post/:slug`。
- `data/llm-top20.json` 保留两榜原始数据。人工核验综合榜，Actions 在北京时间周一 10 点计划同步 Arena 榜及订阅源。可在 Update LLM Top 20 Ranking 手动触发。根目录 `model-notes.json` 按 model_id 保存点评，缺少固定 ID 的旧数据按 slug 或规范化模型名匹配，缺评显示“待补充点评”。重新发布 Pages 后线上才使用新数据。
- `data/` 中的档案、实验室、赞助、讨论种子和历史版本由各页读取。新版本信息在 `js/pages/changelog.js`。赛历和计时研究来源见 `js/pages/track.js` 与 `js/pages/track-lab.js`。
- 好物目录以 `js/catalogue.js` 为准，`data/store.json` 保留旧版四条记录。调整下载文件时一同核对字节数、授权、主图及预览。两套壁纸的 4K 是输出规格。作品效果图仅作设计参考。
- 修改首页外壳、商品或文章后运行 `node scripts/generate-share.mjs` 同步公开分享页与站点地图。静态页含独立标题、简介、图片及结构化数据，进入后恢复主站 hash 路由。更改记录数量时同步维护白名单。原文章链接和 RSS GUID 保持不变。
- 页面运行不依赖打包器。主站通过 `offline.js` 优先取网络资源，断网时读取已看过的公开内容。API、下载文件、带查询参数的请求以及禁止存储的响应不入此缓存。直接运行 Python 时原有 `no-store` 规则仍然生效。
- 新增公开资源必须登记在 `server.py` 的 `STATIC_FILES`。打包脚本解析该字典，只复制允许的公开路径及 Pages 配置。禁止直接上传整个仓库。

## 验证

建议使用 Python 3.12+、Node 22.13+ 和系统 Chrome。浏览器测试另需安装 Python Playwright，站点本身不依赖这些测试工具。

```sh
python -m unittest discover -s tests -v
node --test tests/*.test.mjs
node scripts/generate-share.mjs --check
python scripts/smoke/downloads.py --output ../download-check.json
python scripts/smoke/journeys.py --widths 390,768,1024,1440 --output ../journeys.json
python scripts/smoke/routes.py --jobs 4 --output ../smoke.json
git diff --check
git diff -- data/
```

烟测自行启动回环地址服务，隔离运行数据并阻止写入。检查 390、768、1024、1440 四种宽度的路由、控制台、图片、横向溢出和唯一页脚，在 AI、赞助、档案和旧新闻链接上强刷。单测会在内存核对 RSS。投票、发帖、点赞、提交表单的交互测试请隔离文件并停用邮件转发。

## 发布与维护

1. GitHub 主分支和 Pages 直接上传独立更新。维护者或 Muse 应从同一提交执行下列命令，目标目录须为空。保留子目录层次及 `_worker.js`、`_routes.json`、`_headers`。发布前核对项目和生产绑定。

   ```sh
   python scripts/build-pages.py ../hlgdw-pages
   wrangler pages deploy ../hlgdw-pages --project-name hlgdw --branch main --commit-hash "$(git rev-parse HEAD)"
   ```

2. `pages/_headers` 让首页、`/js/*`（包含 `/js/pages/*`）、`/css/*`、数据和概念图每次重新验证。完整上传同一版本，避免单独替换入口或手工拼版本号。新窗口检查入口与深层模块的响应类型、Cache-Control 和内容，已打开的页面需刷新。
3. Pages 高级模式的 `_worker.js` 接管 Functions，`/functions` 不会叠加执行。路由配置只匹配 `/api/*`，其他请求走静态资源，进入 Worker 的非 API 请求交由 `env.ASSETS.fetch(request)`。接口白名单与 Render 保持一致。
4. Render 使用 `wu-server`，启动命令 `python server.py`，使用平台提供的 `PORT`。重新部署前核对并备份实例内的留言、投票和讨论，免费实例重启可能丢失这些 JSON。确认自动部署的提交或手动部署同一提交。表单确认代表服务端保存成功，邮件投递另需核对。
5. 核对主站与 Render 的首页、`/js/pages/ai.js`、`/css/base.css`、`/rss.xml`、`/rss.html`、`/api/status`、`/api/poll` 和 `/api/discussions`。预览环境也可能连到生产后端，线上验证仅发 GET / HEAD。

### 讨论、留言和投票存储

未绑定时，Pages 同源转发到 Render。直接运行 Python 使用本地文件。启用 D1 时，在有权限的 Cloudflare 账户核对库名并执行 `wrangler d1 execute hlgdw-discussions --remote --file schema.sql`。先备份、迁移并核对原讨论和种子点赞，再在 Pages 生产环境绑定 **HLGDW_DB** 到该库并重新部署。两套存储没有自动同步，预览环境使用独立测试库。

绑定后 `/api/discussions` 使用 D1。限制正文 2–240 字，检查蜜罐，同一 IP 每 10 分钟最多发 5 条，管理时可将 hidden 设为 1 隐藏帖子。D1 故障时明确报告失败，避免把新帖写到另一套存储。

2.5 上线前先备份 D1，执行升级后的 `schema.sql`，检查主站和 Render 的现有留言、投票统计。若有存量，迁移并核对后再切换。主站 `/api/contact`、`/api/message` 和 `/api/poll` 由同一数据库持久化。每个网络 10 分钟内最多 1 次投票、5 次留言。重复留言复用回执，限频指纹随新请求清理。留言入库后异步请求 FormSubmit 转发，入库回执不能证明投递成功。模拟环境设置 `DISABLE_CONTACT_EMAIL=1`。不在浏览器日志、公开仓库或测试报告中放留言、邮箱或数据库导出。直连 Render 仍使用独立的临时数据，对外分享主站。

## 联系与支持

- 官网：https://hlgdw.pages.dev
- 后端：https://wu-server.onrender.com
- 邮箱：2899265225@qq.com
- 赞助与合作：https://hlgdw.pages.dev/#/sponsor
