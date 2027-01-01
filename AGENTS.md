# HLGDW 维护约定

## 工程与品牌

- 先读 README、DESIGN_SYSTEM 和相关源码。保留零构建原生 ESM、模块化 CSS、`index.html` 和唯一 hash 路由 `js/main.js`。页面只注册一次，离开时用 AbortSignal 清理。禁止内联事件、重复页脚和定时轮询 DOM。
- 五色丝带使用 `assets/hlgdw-logo.svg`，预览可复用 SVG，导出与分享使用透明 `assets/hlgdw-logo.png`。黑底和摄影场景保留原色，品牌主标语为 `BEYOND THE FINISH.`，中文为「终点之外，世界才刚刚开始。」页脚延续 `SET THE PACE.`。复用 `css/base.css` 变量，画布 #0A0A0A，卡片 #111114，抬升层 #141416，文字 #F5F5F7 / #A1A1A6，强调色 #F2C230。版心 1200，导航 64，≤1024 不模糊卡片，底栏仅 ≤767。
- 首页以原色标志开场，按上海日期日切品牌、周切专题。6 秒轮播支持手动暂停，减动默认静止。起跑反应在 `#/reaction`，五姓故事由 `#/story` 直达 V1 导览。支持减少动效、切页暂停、键盘、Esc、滚动及焦点恢复。旧实验入口按 X 迁移，保留 `#/ai-ranking`、旧赛事路径、文章 ID、旧数字链接与 RSS GUID。

## 数据边界

- 日刊只读试运行。`.github/workflows/v2-daily.yml` 只采集和报告匿名统计，禁止提交内容、读取部署凭据或发布。人工核实后才可更新 `data/v2/daily`。日期、采样与文章时间分开，热议不可作确认消息。周榜配置独立。见 `scripts/v2/README.md`。
- V2 关注和已读为独立本机备份，使用 `hlgdw25:current:` 前缀，不合入空间 v4。新增公开文件先检查 `scripts/build-pages.py` 白名单，再执行 `python -B scripts/v2/sync-static.py`，仅允许更新 STATIC_FILES 登记块。

- 好物馆和图鉴使用全量搜索与分批显示，筛选时重置数量。使用 `history.replaceState` 时保留已有字段，返回应先还原列表再恢复滚动与焦点。实测站内返回和浏览器前进后退，禁止仅用首页截图代替。
- X 主导航保持 HOME / SIGNAL / TRACK / TRACE / GOODS & WORLD。城市巡礼、经典城市、海报和刊物在第 5 栏，保留首页与赛历的城市入口。工程、题库和模板旧链接只做归档跳转，禁止从全局搜索、个人历史、推荐或站点地图重新引入。静态分享页保留旧路径并标注 noindex。修改商品时同步 js/x/catalog.js 与 data/x/goods/catalogue.json。
- 专题按 docs/TRACE_SPEC.md 制作。分段排名保留官方原值，插值显式标注。普通定位用 at，分享才加 view=share，公开参数只用 js/x/trace-links.js 白名单。不要将笔记、照片、本机成绩或鉴权信息写入 TRACE。榜单以可核对的 Git 快照为准。条目关联见 data/x/signal/links.json。
- 5.0 历史路径为 `#/race-lab`、`#/track-mode`、`#/region`、`#/studio`、`#/features`、`#/ai/real-test` 和 `#/search`。区分官方成绩、研究拟合和模型插值。稿件、赛历、城市摄影均需来源与日期。运行 `node scripts/review-sources.mjs` 查看复核队列，核对原文后再改核实日期。NEWS 和 ARTICLES 保持可直接解析的 JSON 字面量。
- 工程盲选使用编辑样例。5.0 初版无已发布的自测模型快照。第三方双榜、个人手填值和练习成绩不能充当自测数据。遵循 `scripts/real-test/README.md`，题目、运行摘要、点评分别维护。原始答卷不进仓库。
- 本机数据沿用 `hlgdw25:` 前缀，V1 的 `#/my` 使用 v4 备份，21 组由 `js/my/schema.js` 定义，兼容 v1–v3。模板编辑器重开需重选照片。经典创作照片存入 IndexedDB `hlgdw25-studio`。空间 v3 含 10 组，不导出照片。兼容 v1、v2 导入及 v2 导出，旧备份保留未包含的分组。训练数据留在本机，节奏卡默认不勾选个人数据。起跑体验和决策台手填测试值不入库。
- 无专项授权不改 `data/*.json`、`.github/workflows/`、`rss.xml`、`rss.html`、`rss-style.xsl`、账号和二维码。后端仅在 `server.py` 的 `STATIC_FILES` 逐项登记公开资源。遇到其他后端改动或生产授权、绑定缺失，先报告。
- 不可信内容用 textContent 或转义，校验 URL。请求设超时，写入不自动重放。D1 绑定 `HLGDW_DB` 保存讨论、联系与投票，生产升级先备份并核对存量。Render 本地文件不能用作持久化。预览可能连接生产，线上只读，写入和邮件转发只在隔离环境模拟。密钥、个人数据、运行记录、测试数据和报告不进仓库、发布包或公共缓存。

## 验证与发布

- V1 归档好物馆 `js/collection.js` 汇总 102 项内容，只有 28 项为文件下载。旧好物以 `js/catalogue.js` 为准，5.0 共 50 件、28 个下载。替换文件核对字节数、许可、预览及下载。更新公开条目或配图时依次运行 `python -B scripts/share-covers.py` 和 `node scripts/generate-share.mjs`，保留旧链接。同步核对分享清单、站点地图和白名单。公开目录变更后用同一命令刷新 `js/data/search-index.js`，禁止手改索引或写入用户数据。
- 按 README 执行 Python、Node、内容与题库校验、标志和分享页检查、下载检查及四档 Chrome 烟测。增加 `python -B scripts/smoke/x-share.py --output ../landing.json`，覆盖 `routes.py`、`journeys.py`、`studio.py`、`history.py`、`mega.py`、`v1.py`、`current.py`，核对 RSS、静态 MIME、深链强刷、图片、单页脚、横向溢出与控制台。运行 `git diff --check`、`git diff -- data/`。
- 公开文件使用 UTF-8，JS 用 text/javascript，CSS 用 text/css。同步核对 `scripts/build-pages.py`、`pages/_headers` 与 `offline.js`。嵌套模块统一重新验证，整版上传，禁止单独换入口。只向新建或空目录打包，只发布白名单产物。
- 在 `js/pages/changelog.js` 维护用户可见版本。正式版按同一提交核对 GitHub、Pages 与 Render，保留上一稳定版本及部署记录。源码推送不能代替 Pages 上传。
- 官网和 Android 同步发版，见 docs/ANDROID_RELEASE.md。用 scripts/prepare-android.ps1 升版本、生成同快照签名包并刷新 downloads/android.json。原包、签名材料、分段及测试文件不进仓库。scripts/build-pages.py 必须提供 --apk，同批发布 _redirects、静态分段及精确下载路由。预览与正式站各跑 scripts/smoke/android.py，校验固定 /download、真实下载、断点续传和 SHA-256。不允许只推网页或覆盖同版本原件。
