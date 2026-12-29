# HLGDW 维护约定

- 先读 README、DESIGN_SYSTEM 和相关源码。站点保持零构建，入口为 `index.html` 和原生 ESM `js/main.js`。页面只注册一次，卸载时用 AbortSignal 清理；禁止内联事件、重复页脚和定时轮询 DOM。
- 只用深色和透明五色标志。共用 `css/base.css` 变量，画布 #0A0A0A，卡片 #111114，抬升层 #141416，文字 #F5F5F7 / #A1A1A6。版心 1200，导航 64。≤1024 不模糊卡片。支持键盘、Esc、焦点恢复和减少动态效果。
- 保留 `#/labs` 商店实验室页签、`#/ai-ranking`、旧数字深链和已发布的文章 ID。新闻及周刊常量保持纯 JSON，见 `js/content.js`。稿件、模型、赛历和图片均需有依据。
- 没有专项授权时，禁止改 `data/*.json`、`.github/workflows/`、`rss.xml`、`rss.html`、`rss-style.xsl`、账号与二维码。后端仅允许在 `server.py` 的 `STATIC_FILES` 逐项登记公开文件。JS 用 text/javascript，CSS 用 text/css，统一 UTF-8。同步检查 `scripts/build-pages.py` 和 `pages/_headers`，包括嵌套模块。
- 不可信内容使用 textContent 或转义，限制 URL。请求设超时，写入不自动重放。密钥、运行时 JSON、测试数据和烟测报告不能进仓库或发布包。预览与正式站共用后端，写入测试只在隔离环境运行。
- 提交前执行 README 的 Python、Node 和四视口 Chrome 检查，核对 RSS、静态 MIME、深链强刷、图片、单页脚、横向溢出、控制台和 `git diff --check`、`git diff -- data/`。用打包脚本生成空目录中的发布包。GitHub、Pages、Render 分别验证，授权或绑定缺失时明示状态。
