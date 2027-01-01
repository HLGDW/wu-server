<div align="center">

<img src="assets/hlgdw-logo.svg" alt="HLGDW" width="240" />

**HLGDW V2 · CURRENT**

BEYOND THE FINISH.

终点之外，世界才刚刚开始。

[今日日刊](https://hlgdw.pages.dev/#/today) · [AI 资讯](https://hlgdw.pages.dev/#/ai) · [田径](https://hlgdw.pages.dev/#/track) · [海报馆](https://hlgdw.pages.dev/#/studio/posters) · [探索](https://hlgdw.pages.dev/#/explore)

[打开 V1](https://hlgdw.pages.dev/#/v1) · [竞技场](https://hlgdw.pages.dev/#/arena) · [实验室](https://hlgdw.pages.dev/#/lab) · [世界](https://hlgdw.pages.dev/#/world) · [模板库](https://hlgdw.pages.dev/#/studio/templates) · [期刊](https://hlgdw.pages.dev/#/journal) · [个人空间](https://hlgdw.pages.dev/#/my)

[在线访问](https://hlgdw.pages.dev) · [第九道](https://hlgdw.pages.dev/#/race-lab) · [城市](https://hlgdw.pages.dev/#/region) · [创作台](https://hlgdw.pages.dev/#/studio) · [工程题库](https://hlgdw.pages.dev/#/ai/real-test) · [AI 双榜](https://hlgdw.pages.dev/#/ai/aa) · [RSS 订阅](https://hlgdw.pages.dev/rss.xml)

![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-18181B?style=flat-square&labelColor=09090B)
![Render Singapore](https://img.shields.io/badge/Render-Singapore-18181B?style=flat-square&labelColor=09090B)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-Weekly%20Sync-18181B?style=flat-square&labelColor=09090B)

</div>

## V2 · CURRENT

首页先展示原色标志。北京时间每日更换品牌排印，每七天更换 AI、田径、创意与工作室选片。手动切换会暂停播放，减少动态效果时默认静止。海报馆提供横版和竖版 PNG。新增海报请同步 `data/v2/posters/posters.json`、图片署名和两张下载文件，再运行 `python -B tests/v2/front/proof.py` 核对版式。

头版、AI 和日刊使用同一份已审快照。圈内热议按同平台采样时的评论数排序。`#/my/following` 的关注和已读只存在本机，可单独备份、合并，不改变空间 v4 的 21 组数据。田径中心保留旧赛历 UID 和文章链接。站内搜索覆盖新版日刊、海报和赛季赛历，旧工作流、实测与工具归入探索。

### 日刊试运行和验收

每天北京时间 07:17、19:17 定时尝试采集，GitHub Actions 仅在公开主分支运行。任务只读，输出匿名汇总，候选随运行器销毁。未启用自动发布。审核、来源规则和故障处理见 [维护说明](scripts/v2/README.md)。周榜仍独立更新。

```sh
python -B scripts/v2/daily/run.py --mode check
python -B scripts/v2/daily/run.py --mode daily --policy trial --dry-run --work ../current-trial
python -B -m unittest discover -s tests/v2/daily -p "test_*.py"
node --test tests/*.test.mjs tests/v2/*/*.test.mjs
python -B scripts/smoke/current.py --out ../current-check
python -B scripts/v2/sync-static.py
python -B scripts/build-pages.py ../current-release
python -B scripts/v2/daily/check.py --dist ../current-release
```

发布到 Pages 时使用生产项目已有的 HLGDW_DB 绑定。命令中的输出目录需为空，候选、预览和测试证据请放在仓库外。沿用下文完整回归、零构建缓存和回滚流程。

## V1.1 · 保留的布局与目录功能

桌面按 Ctrl/⌘ K 后可打开全部栏目，手机使用菜单。五姓故事见 [名字的由来](https://hlgdw.pages.dev/#/story)，[起跑反应](https://hlgdw.pages.dev/#/reaction) 单独计时，离开即清空。

模板库、好物馆与模型图鉴分批显示，搜索始终覆盖全量。进入详情后，站内返回和浏览器后退均应恢复原筛选、已显示数量、位置和焦点。搜索词只随当前浏览记录保留，不放进分享地址。

## 品牌释义

| 字母 | 含义 | 说明 |
| --- | --- | --- |
| H | Horizon · 视野 | 抬头看更远的地平线，不被局限在方寸之间 |
| L | Logic · 逻辑 | 用清晰的方法论拆解复杂问题，沉淀可复用工作流 |
| G | Growth · 生长 | 保持每周输出与持续迭代的长期主义 |
| D | Drive · 驱动 | 行动力至上，动手把想法真正跑通 |
| W | World · 世界 | 用体育感受身体极限，用 AI 理解技术与世界的运转 |

> 五个字母也源自五位好友的姓氏——何 · 刘 · 郭 · 戴 · 吴。HLGDW 由一人主理，带着伙伴同行的精神持续向前。

## 从一场百米开始

在 [竞技场](https://hlgdw.pages.dev/#/arena/race?time=12.00) 输入用时，选两名参照，拖到冲线时刻。个人分段为估算。把结果做成海报，或用 [接力链接](https://hlgdw.pages.dev/#/arena/baton) 邀请下一棒。链接会公开挑战文字及最近 8 棒的自填昵称、用时。

| 入口 | 能做什么 |
| --- | --- |
| [实验室](https://hlgdw.pages.dev/#/lab) · [模型图鉴](https://hlgdw.pages.dev/#/lab/intelligence) | 6 台仪器与 12 个计算器覆盖计时、采样和电路。模型图鉴读取现有双榜，可对比 3 款、记录笔记、根据输入估算成本和显存。无需配置推理服务。 |
| [世界](https://hlgdw.pages.dev/#/world) | 在球面或平面地图上找 60 座城市，阅读 16 份指南。时钟取自设备时间，日照为估算。 |
| [模板库](https://hlgdw.pages.dev/#/studio/templates) · [好物馆](https://hlgdw.pages.dev/#/studio/collection) | 40 个模板、8 种画幅。好物馆的 102 项包括 28 个下载、40 个模板、12 个计算器、13 组在线工具和 9 款概念周边。照片仅用于本次编辑，重开工程需重选。 |
| [创刊号](https://hlgdw.pages.dev/#/journal/issues/001) | 阅读三篇带试算的文章，划线、续读、制卡，或通过打印全刊保存 PDF。 |
| [个人空间](https://hlgdw.pages.dev/#/my?tab=data) | v4 备份涵盖 21 组本机数据，可导入 v1–v4。口令留空导出明文，填写则加密，遗忘口令无法恢复。照片需另存。 |

## 5.0 经典入口 · 第九道

从 [第九道](https://hlgdw.pages.dev/#/race-lab) 输入百米成绩，拖到冠军冲线的一刻，查看自己还差多少米。可以把这次对决送到创作台，或留在自己的浏览器里重放。

| 入口 | 当前版本 |
| --- | --- |
| [第九道](https://hlgdw.pages.dev/#/race-lab) · [跑道模式](https://hlgdw.pages.dev/#/track-mode) | 对照博尔特、苏炳添或过去的自己。官方成绩、研究拟合和模型插值分开标注。只填终点成绩得到的是估算。到操场可快速记组、计时休息或查看赛历。 |
| [田径](https://hlgdw.pages.dev/#/track) · [运动员](https://hlgdw.pages.dev/#/track?tab=athletes) | 5 份运动员档案、6 个赛事详情。沿用 `#/track/event/<slug>`，也支持 `#/meets/<slug>` 和 `#/athletes/<slug>`。日程可导出 ICS。 |
| [城市](https://hlgdw.pages.dev/#/region) · [城市护照](https://hlgdw.pages.dev/#/space?tab=passport) | 合肥、阜阳、上海、北京、广州、深圳、杭州、成都、东京、伦敦、柏林、尤金。查场馆、机构与赛事，手动记录到访。摄影署名和许可见 [来源页](https://hlgdw.pages.dev/#/credits)。 |
| [创作台](https://hlgdw.pages.dev/#/studio) · [节奏卡](https://hlgdw.pages.dev/#/pace) | 创作台提供 15 套模板、6 种画幅，设备能力决定可用尺寸。支持 PNG、JPEG、WebP 和排版 JSON。节奏卡先看黑底排版，预览或导出训练照片时再加载原图。 |
| [工程 AI 实测](https://hlgdw.pages.dev/#/ai/real-test) · [解法盲选](https://hlgdw.pages.dev/#/ai/real-test/blind) | 6 个领域共 12 题。可复制题面、独立作答、核对编辑题解。当前没有工作室自测模型榜。 |
| [原创专题](https://hlgdw.pages.dev/#/features) · [全站搜索](https://hlgdw.pages.dev/#/search) | 6 篇专题可按章节分享，5 篇带互动。按 Ctrl / ⌘ + K 打开命令面板，选「全部结果」继续分类检索。 |
| [好物](https://hlgdw.pages.dev/#/store) · [未来实验室](https://hlgdw.pages.dev/#/labs) | 50 件中有 28 份下载（含 15 个离线工具包）、12 个城市创作入口、1 项在线工作流和 9 款概念周边。每批显示 12 件。 |

**工程题库与双榜分开维护。** 当前 `js/data/real-test-results.js` 的快照与运行记录均为空。盲选的两份解法由编辑编写，个人选择不计模型成绩。[第三方双榜](https://hlgdw.pages.dev/#/ai) 与决策台手填值也不计入。发布自测结果需至少 5 个不同模型 ID，每个版本 12 题各独立运行 3 次，核实原始记录后按 [实测说明](scripts/real-test/README.md) 离线校验。原始答卷留在仓库外。

**旧版备份与照片。** [我的空间](https://hlgdw.pages.dev/#/space?tab=data) 的 v3 备份包含 10 组数据，新增城市护照、对决和创作草稿。草稿照片存于本机 IndexedDB，备份和排版 JSON 不含照片，请另存原图。可导入 v1、v2，旧文件不覆盖新增分组。供 4.0 使用的 v2 导出会省略新分组、新收藏类型和专题阅读进度。跨设备需手动导出和导入。

## 开发与内容维护

运行 `python server.py`，访问 `http://localhost:10000/#/race-lab`。端口可用 `PORT` 调整。Python 服务只用标准库，前端直接运行原生 ES Modules 和模块化 CSS。

| 改动范围 | 维护入口 |
| --- | --- |
| 路由、导航与搜索 | `index.html`、`js/main.js`、`js/nav.js`、`js/palette.js`、`js/search.js`、`js/pages/search.js`。页面样式按需插到 `css/mobile.css` 前。 |
| 田径与城市 | `js/race/compare.js`、`js/pages/track-mode.js`、`js/data/calendar.js`、`js/data/sports.js`、`js/track-desk.js`。城市由 `js/city/index.js` 汇总 `js/data/cities-*.js` 和 `city-photos.js`，`js/regions.js` 保留合肥详细指南。 |
| 创作、空间与好物 | `js/studio/` 负责模板、绘制与草稿，`js/space/` 管理护照、对决及年度回顾。好物以 `js/catalogue.js` 为准，`data/store.json` 仅保留旧版四条。替换文件同步核对字节数、许可、预览和下载。 |
| 文章、专题与来源 | `js/content.js` 的 NEWS 和 ARTICLES 供阅读器和 RSS 共用。新稿设固定 ID、周刊键与 pubDate，保留 legacyIndex 和 RSS GUID。专题在 `js/data/features.js`。用 `node scripts/review-sources.mjs` 列复核队列，阅读原文后再改核实日期。 |
| AI | `js/ai-desk.js` 维护动态。工程题目、答卷摘要与人工点评分放在 `js/data/real-test-*.js`。第三方榜单来自 `data/llm-top20.json`，人工点评按 model_id 写入 `model-notes.json`，缺评显示「待补充点评」。 |
| 分享与版本 | `js/share-manifest.js` 定义公开链接。V1 共 135 个分享页、136 张封面和 137 条站点地图链接，含 1200 × 630 封面、独立元数据与结构化数据。变更图片或条目时先执行 `python scripts/share-covers.py`，再执行 `node scripts/generate-share.mjs` 同步页面、站点地图和公开搜索索引。城市、运动员、专题、模板、工程题、好物或工作流改动后也要刷新索引，周榜和全文仍直接读源文件。版本条目在 `js/pages/changelog.js`。 |

每个新增公开文件都要登记在 `server.py` 的 `STATIC_FILES`，同时核对 `scripts/build-pages.py` 的目录规则及 `pages/_headers`。构建脚本只按白名单复制公开文件和固定配置。

GitHub Actions 计划于北京时间周一 10 点同步 Arena 与 RSS，也可手动触发 Update LLM Top 20 Ranking。综合榜由人工核验。任务只提交 `data/llm-top20.json` 与 `rss.xml` 的变化，工程题库和手写点评单独维护。更新数据后仍要重新发布 Pages。

## 验证

建议使用 Python 3.12+、Node 22.13+、系统 Chrome、Python Playwright 和 Pillow。报告放在仓库外。以下命令从仓库根目录执行。

```sh
python -B -m unittest discover -s tests -v
node --test tests/*.test.mjs
node scripts/verify-content.mjs
node scripts/real-test/validate.mjs
python -B scripts/export-logo.py --check
python -B scripts/share-covers.py --check
node scripts/generate-share.mjs --check
python -B scripts/smoke/downloads.py --output ../download-check.json
python -B scripts/smoke/routes.py --jobs 4 --output ../routes.json
python -B scripts/smoke/journeys.py --widths 390,768,1024,1440 --output ../journeys.json
python -B scripts/smoke/studio.py --output ../studio.json
python -B scripts/smoke/history.py --output ../history.json
python -B scripts/smoke/mega.py --output ../mega.json
python -B scripts/smoke/v1.py --jobs 3 --output ../v1.json
git diff --check
git diff -- data/
```

`v1.py` 检查新版入口、模块与旧路由兼容性。`routes.py` 核对通用页面、旧链接与商品，`mega.py` 覆盖 5.0 交互和路由矩阵。四档宽度为 390、768、1024、1440。检查控制台、HTTP 状态、图片解码、横向溢出、单页脚、返回位置与焦点。单测核对 RSS，下载脚本检查文件与部署清单。无专项数据改动时 `git diff -- data/` 应为空。标志复核可加 `--strict` 检查像素。写入测试只在隔离环境模拟，禁用邮件转发。

## 发布与维护

1. 以通过回归的同一 Git 提交作为正式版基线。保存提交 SHA、Pages 部署 ID、Render 部署记录与上一稳定版本。分阶段测试无需逐阶段打标签。发布前核对目标项目和生产 D1 绑定。以下命令将白名单文件复制到新建或空目录，再发布到生产分支。

   ```sh
   python -B scripts/build-pages.py ../hlgdw-pages
   wrangler pages deploy ../hlgdw-pages --project-name hlgdw --branch main --commit-hash "$(git rev-parse HEAD)"
   ```

2. GitHub 推送、Pages 直接上传和 Render 部署分别核验。只上传发布目录，保留子目录及 `_worker.js`、`_routes.json`、`_headers`。Muse 副本只同步公开前端，另核对响应头与 API 转发。Render 新加坡服务 `wu-server` 按 `render.yaml` 用 `python server.py` 启动，使用平台 `PORT`。重部署前备份其独立临时数据。
3. Pages 由 `pages/_headers` 统一要求入口、分享页、`/js/*`（含嵌套模块）、`/css/*` 和数据重新验证。全量同步同版文件，避免手工拼版本号。`offline.js` 网络优先，断网时尝试已访问的公开资源。API、下载、带查询参数的请求和私有响应不缓存。更新缓存策略时同步检查缓存名与旧缓存清理。直连 Python 的响应头独立。
4. Pages 高级模式由 `_worker.js` 接管，`/functions` 不叠加执行。`_routes.json` 只匹配 `/api/*`，进入 Worker 的其他请求由 `env.ASSETS.fetch(request)` 交还静态资源。生产与预览都只做 GET / HEAD 验证。
5. 发布后分别核对主站与 Render 的首页、`/js/pages/race-lab.js`、`/js/race/compare.js`、`/css/base.css`、`/rss.xml`、`/rss.html`、`/api/status`、`/api/poll` 和 `/api/discussions`，检查 MIME、缓存及深链刷新。回退时恢复上一稳定 Pages 部署或从稳定提交重新打包，核对 Render 版本，保留 D1 数据。

### 讨论、留言和投票存储

生产绑定为 **HLGDW_DB**。绑定后，状态和探活由边缘响应，讨论、留言与投票写入 D1。未绑定时 Worker 转发到 Render，直连 Python 使用本地文件，两套存储不会自动同步。免费实例重启可能丢失本地记录。绑定缺失时先核对环境，不能把 Render 临时数据当作生产持久化。

仅新建或升级数据库时，在确认库名、备份与迁移方案后按需执行 `wrangler d1 execute hlgdw-discussions --remote --file schema.sql`，核对存量、种子点赞及生产绑定后再部署。预览写入测试使用隔离库。留言入库回执不证明邮件已送达，模拟环境设 `DISABLE_CONTACT_EMAIL=1`。不把留言、邮箱、原始答卷或数据库导出写入公开报告。

讨论正文限 2–240 字，保留蜜罐与隐藏标记。每个网络在 10 分钟内最多投票 1 次、留言 5 次、发讨论 5 条。重复留言复用回执。D1 写入失败时直接报告错误，避免跨存储写入。

## 版本沿革

以下数量与功能按各版本发布时记录。当前目录、备份和发布方式见上文。

<details>
<summary>查看 4.0、3.1、3.0 与 2.5 记录</summary>

### HLGDW 4.0 · 我的节奏

| 入口 | 可以做什么 |
| --- | --- |
| [起跑反应](https://hlgdw.pages.dev/#/reaction) | 看到 GO 再按一次，比较最近十轮。含显示与输入延迟，仅供体验。刷新即清空。 |
| [训练日](https://hlgdw.pages.dev/#/training) | 保存每组训练，查看周累计与趋势，导入或导出 CSV，导出 Excel。带入个人最佳后仍需确认。 |
| [节奏卡](https://hlgdw.pages.dev/#/pace) | 拍摄自己的照片并调整取景，或选训练、创作、夜色及纯黑主题。按需加入个人数据。导出 1080 × 1440 或 1200 × 630 PNG，也可导出 JSON。 |
| [AI 决策台](https://hlgdw.pages.dev/#/ai-assistant) | 对照不超过三款模型的单次成本、预计用量和实测速度，导出 Markdown 或图片。留空表示未知。 |
| [好物](https://hlgdw.pages.dev/#/store) | 23 件好物含 13 份下载、9 款概念周边及 1 项在线工作流。新增 [黑曜 8K](https://hlgdw.pages.dev/#/store/mark-8k)。 |
| [来源与许可](https://hlgdw.pages.dev/#/credits) | 复核图注、署名和更正记录。合肥场馆开放与赛事状态以主办方新公告为准。 |

本机训练最多 2000 条。[我的空间](https://hlgdw.pages.dev/#/space) 的 v2 备份含训练，旧 v1 仅覆盖原六组。导入前先导出一份现有备份。站点间、浏览器间不会自动同步。节奏卡 JSON 只含选中的内容，恢复数据请用空间备份。模型测试数字只在当前页面临时使用。

### HLGDW 3.1

五色丝带标志以 [SVG](assets/hlgdw-logo.svg) 为源稿，原始 `assets/hlgdw-logo-transparent.png` 保留供历史页面使用。用本机 Chrome、Playwright 和 Pillow 运行 `python scripts/export-logo.py`，可重导 [1521 × 534 透明 PNG](assets/hlgdw-logo.png)。可加 `--check` 检查源稿和当前 PNG。标志更新后按下方说明刷新分享图。

首页直达时播放一次原标开场，键盘、点击、滚轮均可跳过。减少动效或从分享入口进入时跳过。用 `js/history.js` 按访问记录恢复滚动和焦点，保留多级返回。4.0 导航分为发现、田径、训练、AI、工作室。保留五姓故事和模型排名变化。

`python -B scripts/smoke/history.py` 在本地四档视口检查片头、深链、滚动、焦点与好物筛选。

Anton 字体仅加载本地拉丁子集，授权见 `anton-OFL.txt`。

### HLGDW 3.0

五姓故事保留在首页，不设独立的「关于我」页。

3.0 在 2.5 基础上新增以下入口与能力，旧入口全部保留。同时修复 `/api/status` 与 `/api/ping` 冷启动、好物空态、个人成绩到号码布示例态，并把 AI 选型结果接入工作流。

| 入口 | 用法 |
| --- | --- |
| [田径资料台](https://hlgdw.pages.dev/#/track-desk) | 查看规则卡、赛事详情、官方入口与导读。赛事详情地址为 `#/track/event/<slug>`。 |
| [AI 动态](https://hlgdw.pages.dev/#/ai-desk) | 阅读 AI 动态、模型雷达与需求组合。模型详情地址为 `#/ai-desk/model/<id>`。 |
| [合肥地区](https://hlgdw.pages.dev/#/region/hefei) | 地区首期只收录合肥（Hefei），入口为 `#/region`，列出的事实逐条标注来源与核实日期（2026-12-30）。 |
| [隐私与数据说明](https://hlgdw.pages.dev/#/privacy) · [内容准则](https://hlgdw.pages.dev/#/standards) · [制作手记](https://hlgdw.pages.dev/#/notes) | 说明本机数据与隐私、内容与来源准则、制作过程。手记支持 `#/notes/<slug>`。 |
| [好物](https://hlgdw.pages.dev/#/store) | 从 16 件增至 22 件，包括12 项数字资源直接下载、1 套在线工作流、9 款概念周边登记意向。新增田径规则速查卡、HLGDW 训练记录表 2.0、五色分道线 · 壁纸第三辑、Circuit × Track PCB 参考尺、Bib Pocket 号码布收藏夹与 Track Tick 黄铜刻度书签。 |
| [我的空间](https://hlgdw.pages.dev/#/space) | 加入关注模型的排名变化摘要。收藏、续读、本机历史与备份继续保留。 |
| 全站 | 共用搜索（Ctrl / ⌘ + K）并修复好物空态。模型排名变化、五姓故事保留。 |

### HLGDW 2.5（旧入口仍可用）

| 入口 | 用法 |
| --- | --- |
| [田径](https://hlgdw.pages.dev/#/track) | 阅读战报，把 2027 年比赛以全天事件导入日历。 |
| [百米实验室](https://hlgdw.pages.dev/#/track-lab) | 输入成绩，查看 60 米和冲线瞬间的距离差。页面列出原始计时、视频分析和插值方法，链接保留成绩与选中的时刻。 |
| [AI 双榜](https://hlgdw.pages.dev/#/ai) | 查看 Artificial Analysis 与 Arena Text，选 2–3 个模型跨榜对比。链接中的 `?compare=` 保存模型 ID。另有 [15 篇踩坑档案](https://hlgdw.pages.dev/#/field-notes)。 |
| [每周发布](https://hlgdw.pages.dev/#/weekly) | 读文章、复制选段、下载海报、参与选题投票和讨论，或用 [RSS](https://hlgdw.pages.dev/rss.html) 订阅。 |
| [好物](https://hlgdw.pages.dev/#/store) · [未来实验室](https://hlgdw.pages.dev/#/labs) | 3.0 共 22 件，包括12 项数字资源直接下载、1 套在线工作流、9 款概念周边登记意向（2.5 时为 16 件）。概念设计未量产。催更状态保存在本机。田径页和实验室页签共用一个百米模拟器。 |
| [个人成绩](https://hlgdw.pages.dev/#/pb) · [号码布](https://hlgdw.pages.dev/#/bib) · [工具箱](https://hlgdw.pages.dev/#/tools) | 对比两次成绩并导出 XLSX，制作两种尺寸的 PNG。比赛对比中的身位是估算，号码布仅用于纪念。 |
| [模型选择助手](https://hlgdw.pages.dev/#/ai-assistant) · [工作流库](https://hlgdw.pages.dev/#/workflows) | 按任务和预算偏好筛选，参考自己测出的首字耗时。查看 12 套指令范例并填入自己的材料。 |
| [我的空间](https://hlgdw.pages.dev/#/space) | 续读、保存收藏和本机历史，导出或导入备份。清除浏览器存储前请先导出。双榜趋势最多保存 26 期本机快照，首次访问不显示虚构名次变化。 |
| 全站 | 按 Ctrl / ⌘ + K 搜栏目、文章、模型，Esc 关闭当前弹层。[联系](https://hlgdw.pages.dev/#/contact) · [赞助](https://hlgdw.pages.dev/#/sponsor) · [更新记录](https://hlgdw.pages.dev/#/changelog) |

</details>

## 联系与支持

- [官网](https://hlgdw.pages.dev)
- [Render 后端](https://wu-server.onrender.com)
- 邮箱 2899265225@qq.com
- [赞助与合作](https://hlgdw.pages.dev/#/sponsor)
