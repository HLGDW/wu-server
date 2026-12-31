# HLGDW Design System V1 · BEYOND THE FINISH.

> 黑底、五色丝带标志、赛场实拍。保持标志比例，字内留空透明。首页直达只进场一次，深链、返回和减少动效模式均跳过。

参考：Linear（hairline/层级）、Vercel（瑞士网格/tabular-nums）、Raycast（暗色玻璃高光边）、
Apple MacBook Pro（暗色叙事节奏/CTA 克制）、Mediastorm ysjf（100vh hero/窥视轮播/1+4/单行页脚）、
xAI（黑曜石极简）、OpenAI（杂志阅读节奏）、On（跑步摄影×瑞士字体）。

## 1. 品牌与标志
- 页面用 `assets/hlgdw-logo.svg`，Canvas 小预览可用同源 SVG，高清导出与分享封面用透明 `assets/hlgdw-logo.png`。画幅 1521 × 534，26px 高时约 74px 宽。标志不做灰度、提白、反相或滤色处理，照片上的对比度由背景局部渐暗保证。
- 丝带基色为 H `#E63946`、L `#F4842C`、G `#F2C230`、D `#1FB6A6`、W `#2E7CD6`。保留 H 的长尾、L 的连续竖笔、G 与 D 的穿插和 W 的回折。
- 跑道分道线与计时刻度是图形母题：细线、道次编号 01–05、分段计时、代码注释；五色是刻度上的点缀，不是背景色。
- 首页主标语用两行英文 **BEYOND / THE FINISH.**，照片轮播时主标固定。中文行用「终点之外，世界才刚刚开始。」页脚沿用 **SET THE PACE.**。展示字体在本地加载 `assets/anton-latin.woff2`，授权见 `anton-OFL.txt`。中文和正文沿用系统字体。
- 每句主标语下必须有可查内容承接（栏目入口、数据、来源）；不写无法核实的数据、价格、排名、链接。
- 世界页收录 60 城，16 份指南。经典城市页收录合肥、阜阳、上海、北京、广州、深圳、杭州、成都、东京、伦敦、柏林与尤金。合肥保留场地筛选和公告。读者出发前须能找到原始来源，未核实开放时段不写成承诺。
- 界面与文案使用中文；注释语气克制，像训练日志上的批注，不写营销号式夸张句。

## 2. 样式文件与加载顺序
共享样式由 `index.html` 引入。`js/main.js` 负责按路由在 `css/mobile.css` 前插入专属 CSS，`js/hints.js` 只预取已知初始路由的公开资源。字体定义放在 `css/base.css`，保证深链直达和首页进入的读数外观一致。
- `css/base.css`：色彩/版心变量、重置、按钮/折叠标题 44px 热区、`focus-visible` 焦点环。
- `css/nav.css`：64px 顶栏、主导航与工具下拉、≤1024 移动抽屉。
- `css/brand.css`：3.0 增量层，定义 `--hlgdw-*` token 与五色分道/注释/来源/外链/徽章类；不引入外部字体或依赖。
- `css/pages.css`：跨页共享规则（更新记录、离线提示）与 3.0 热区/字号/详情面包屑兼容补丁。
- `css/mobile.css`：全站移动兜底、卡片去模糊、≤1024 不透明抽屉、减少动效。
- 页面专属 CSS 由各自模块维护；新组件优先组合 `brand.css` 的类，不在页面里复制五色色值。

## 3. 色彩层级（锁定 Dark Obsidian）
--bg0:#050505; --bg1:#0A0A0A; --card:#111114; --surface:#141416; --elevated:#1C1C20;
--border:rgba(255,255,255,.08); --line:rgba(255,255,255,.12); --text:#F5F5F7; --muted:#A1A1A6; --accent:#f2c230。

### 五色分道 token（`brand.css` 的 `:root`，取自主标志与首页丝带）
| Token | 色值 | 角色 |
| --- | --- | --- |
| `--hlgdw-red` | `#e63946` | 道次 01 / 起跑（与个人矩阵红一致） |
| `--hlgdw-orange` | `#f4842c` | 道次 02 |
| `--hlgdw-gold` | `#f2c230` | 道次 03 / 主强调（同 `--accent`）/ 注释线 / 当前项 |
| `--hlgdw-teal` | `#1fb6a6` | 道次 04 |
| `--hlgdw-blue` | `#2e7cd6` | 道次 05 |
| `--hlgdw-ribbon` | 五色线性渐变 | 仅用于 2px 细线 `.lane-rule` |
| `--hlgdw-tick` | `rgba(245,245,247,.34)` | 刻度细线 / 注释左侧细线 |
| `--hlgdw-tick-strong` | `var(--hlgdw-gold)` | 强调刻度 |
| `--hlgdw-annotation` | `var(--hlgdw-gold)` | 注释块金色细线 |

五色规则：**只做刻度、2px 细线、当前项下划线与状态徽章**；单屏五色元素越少越好。禁止大面积铺底、渐变按钮和给正文上五色；正文用 `--text` / `--muted`，目标对比度 ≥4.5:1。

## 4. Dark Liquid Glass
```css
background:linear-gradient(135deg,rgba(255,255,255,.09),rgba(255,255,255,.03));
backdrop-filter:blur(24px) saturate(180%);
border:1px solid rgba(255,255,255,.14);
box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 18px 40px rgba(0,0,0,.42);
```
仅用于 >1024 的卡片/浮层；≤1024 时 `mobile.css` 一律取消卡片毛玻璃，抽屉保持不透明。

## 5. 字体与数字
- 标题 tracking `-0.02em`，`text-wrap: balance`；正文 16px/1.7；长文阅读栏 `max-width: 720px`，`line-height: 1.85`。
- 元数据/标签 `12px` 起，`letter-spacing: .12em`；数字一律 `tabular-nums`（`font-variant-numeric` 已全站开启）。
- **不加载外部字体/webfont**：中文用系统无衬线（PingFang SC / Microsoft YaHei），等宽用 `--hlgdw-font-mono`（仅限注释、刻度编号、来源日期、外链域名、计量读数）。
- 字号下限：元数据、标签、徽章、注释 ≥ `12px`（`--hlgdw-meta: .75rem`）；注释/来源正文 `13px`（`--hlgdw-note: .8125rem`）；输入框移动端 `16px` 起防止 iOS 聚焦放大。
- 中文正文不用 300 以下细字重；标题字重 600–800，正文 400–500。

## 6. 网格、卡片与 CTA
- 版心 `max-width: 1200px`，`padding-inline: clamp(20px, 4vw, 48px)`，并用 `--gutter` 兼容安全区；章节 `padding-block: 112px`（移动 72px），`scroll-margin-top: 96px`。
- 首页 H1 两行不被顶栏遮挡：`#page` 上留白 `padding-block: 112px`（≤768 为 88px/72px）；首页主视觉区自行处理 64px 导航偏移。
- 卡片：底色 `--card`、1px hairline、圆角 16px、内边距 `clamp(20px, 3vw, 32px)`；一卡一事，不重复区块/重复卡片；卡片只进站内详情，不放裸外链。
- CTA：每视口最多 **1 个实心白 `.btn.primary`**，其余为 `.btn.ghost` 或文字链；最小高度 44px（首页主 CTA 50px），圆角 12px；禁用态透明度 `.58`；按钮文案写清动作与对象。
- 五色刻度（`.lane-ticks`）与五色细线（`.lane-rule`）优先放在分区眉题、标题旁或分隔线上，不叠加到卡片内部做花纹。

## 7. 3.0 可复用组件（`css/brand.css`）
| 类名 | 用途 | 规范 |
| --- | --- | --- |
| `.lane-ticks` | 五色短刻度 01–05 索引 | `ul/ol.lane-ticks > li` 或 `span.lane-ticks > i/span/b`；子项 4×14px 色条，按红橙金青蓝循环；空子项自动生成 `01`–`05`；纯装饰时加 `aria-hidden="true"` |
| `.annotation` / `.annotation-note` | 细线 + 等宽注释块 | 13px 等宽、`--muted` 文字；`.annotation` 左侧 1px 细线 + 金色短横；独立 `.annotation-note` 为带圆角的浅底块；嵌套时不重复描边 |
| `.subnav` | 分区/详情子导航 | 横向可滚动、不换行；链接/按钮最小高度 44px；当前项 `aria-current="page"` 显示白字 + 2px 金色下划线；键盘焦点内缩 3px |
| `.detail-source` | 来源与核实日期块 | 14px 圆角、hairline、13px 正文；标题 12px/600；来源链接最小 44px；时间与核实日期用等宽 12px；**无来源也必须渲染**并写「暂无来源记录，内容为本站整理」 |
| `.external-link` | 外链 | 通过内联 SVG mask 追加外链图标（不依赖图标字体）；可内嵌 `.external-domain` / `.external-host` / `<small>` 显示可见域名（12px 等宽）；图标随 hover 轻移 1px |
| `.badge-sample` / `.badge-official` / `.badge-verified` / `.badge-community` / `.badge-unverified` | 数据/来源状态徽章 | 24px 高、12px/600；`.badge-sample` 与 `.badge-unverified` 为虚线中性样式；`.badge-official`/`.badge-verified` 为金色 + 圆点，**必须有已核实官方来源才可用** |
| `.lane-rule` / `.lane-rule--short` | 2px 五色细线 | 仅作分隔或短眉线，不铺大面积 |

## 8. 动效 token
`--hlgdw-dur-fast: 160ms`、`--hlgdw-dur-base: 240ms`、`--hlgdw-dur-slow: 420ms`、`--hlgdw-ease: cubic-bezier(.22,1,.36,1)`（全站共用 `--ease`）。
- 常规转场 240–300ms；只动画 `transform` / `opacity` / 颜色，不用弹跳和无限闪烁；hover 位移只在 `@media (hover: hover) and (pointer: fine)` 内生效。
- `prefers-reduced-motion: reduce` 下：`mobile.css` 关闭全部动画与过渡，`#ribbonMotion` 隐藏；保留手动轮播和键盘操作；`brand.css` 的图标位移动画同步归零。
- 新组件若加动画，必须同时给出 reduced-motion 终态，且不依赖 JS 定时器轮询 DOM。

## 9. 移动触控与可读性标准
- **热区**：所有可点控件最小高度 44px——顶栏链接、抽屉链接（46px，粗指针 48px）、按钮、分段筛选/标签页、`summary`、`.pb-links` / `.space-links` / `.wf-top` / `.ai-actions` / `.track-actions` / 赛事标题与来源链接、`.subnav` 链接、来源外链、`.store-breadcrumb` 链接。必要时用 `min-height` + `inline-flex` 扩大热区，不放大图标本身。
- **焦点**：全站 `:focus-visible` 为 2px `--accent` 实线、偏移 4px（滚动容器内可内缩 2–3px）；卡片类链接允许把焦点环转移到卡片或伪元素，但必须保留可见焦点，禁止无替代的 `outline: none`。
- **导航**　64px 单行顶栏。竞技场、实验室、世界、创作、期刊五项主导航，标志回首页。≤1024px 收进抽屉，≤767px 底栏保留五项主导航，避开安全区。
- **抽屉**：≤1024 显示，`inset: 64px 0 0`、背景 `#0b0b0e` 不透明、无 `backdrop-filter`；两列网格，分组间距 4px 16px；顶栏 ≤1024 模糊不超过 10px。
- **字号**：元数据/标签 ≥12px（`pages.css` 已覆盖 `.wk-byline` ≤600px、`.race-name span` ≤360px、`.matrix-letters span[lang]` 全宽）；输入框 ≤768px 字号 16px。
- **溢出**：长链接与注释 `overflow-wrap: anywhere`；`.subnav` 在容器内横向滚动；图片 `max-width: 100%`；不产生页面级横向滚动，不隐藏 `focus` 外框。
- 触控：`touch-action: manipulation`、透明点击高亮；同类操作间距 ≥8px；安全区使用 `env(safe-area-inset-*)`。

## 10. 统一详情页壳与来源规范
- **详情页壳**：`.store-breadcrumb` 面包屑（可换行、链接 44px）→ 标题区（类型标签 + 唯一 `h1` + 副标题/别名 + 状态徽章 `.badge-*` + 最多 2 个主操作外链）→ 事实区 → 类型专属区块 → `.detail-source` 来源与更新 → 返回列表/上一篇下一篇。
- **来源块必渲染**：每条来源包含标题（外链）、发布方、发布日期、核实/访问日期（统一写 **2026-12-30**）。没有来源时写「暂无来源记录，内容为本站整理」，不得标「官方」「已核实」。
- **外链规则**：所有外部事实必须给出真实来源 URL、来源名、核实日期（2026-12-30）；外链统一 `target="_blank" rel="noopener noreferrer"`，带 `.external-link` 图标与 `.external-domain` 可见域名，读屏补「（外部网站，新窗口打开）」；只允许 `http:`/`https:`；不得编造数据、价格、排名或链接，不确定就省略或明确标「未验证」/「未收录」。
- **渲染安全**：外部文本用 `textContent` 或转义后插入，不拼未过滤 HTML；卡片、面包屑、关联项只走站内链接；`javascript:`、`data:`、`vbscript:` 与协议相对 URL 一律拒绝。
- **返回**：详情页「返回」优先 `history.back()` 保留列表筛选/滚动；直达或新标签打开时退化为指向该类型列表的真实链接。
- **空值兜底**：缺字段显示「未收录」「未标注」等诚实文案，不渲染假地图、假价格、假徽章；归档条目顶部提示「该条目已归档，内容可能过时」。

## 11. Forbidden Clutter
- 禁白色药丸按钮刷屏；每视口最多 1 个实心白 CTA
- 禁重复区块/重复卡片（如多哈站出现两次）
- 禁 logo 深色矩形框/黑边（只用真透明资产）
- 禁导航换行挤压、标题被顶栏切；1025–1440 桌面导航不得换行或重叠
- 禁图文不对应（人物图必须本人）；概念图必须标清用途
- 禁浅色主题（锁定 Dark Obsidian）；禁大面积五色铺底或五色渐变按钮
- 禁编造数据、价格、排名、外链；禁无来源却标「官方」「已核实」或使用 `.badge-official`
- 禁元数据/标签低于 12px；禁移除焦点环且不给替代；禁依赖外部字体、CDN 或新依赖

## 12. 4.0 摄影封面与读数
- 封面在文字侧局部压暗，右侧保留照片原色。两行标题使用本地 Anton，金色句点与分道刻度呼应。手机上保留选手身体和冲线动作，按钮可直接触发起跑体验。
- 计时区保持尺寸不变，状态同时使用文字与颜色。GO 仅在计时区域内出现，无倒数、声音或闪烁。数字必须标出单位、来源或估算性质。
- 保留旧入口链接。工具按频道组织，详情返回保留位置。节奏卡导出前可放大预览，按选择加入真实数据。禁止把未授权的比赛摄影当作可再发行的素材。

## 13. 5.0 交互与作品

- V1 首屏提供「进入竞技场」及随画面变化的辅助链接。轮播首图按屏宽选图，触摸、悬停或切到后台时暂停。开启减少动态效果时静态显示，手动切换仍可用。
- 第九道把官方成绩、研究拟合、模型插值和个人输入分开标注，读数有单位。工程题库把编辑样例和模型实跑隔开，样本不全时不展示虚拟排名。
- 城市概览图用小图或中图，非概览页跳过封面预取。更换照片时同步来源、许可、裁切焦点和模板导出取景，复测 12 城。
- 创作台提供五组共 15 个模板。保留商标完整比例，预览与导出共用取景。作品使用本机照片时不在公共链接中包含照片和草稿 ID。
- 390 / 768 / 1024 / 1440 逐档验收。进入详情再返回时恢复筛选和阅读位置。命令面板、抽屉和图片放大支持 Esc、键盘焦点回到触发控件。

## 14. V1 交互与访问

- 首页与世界页在接近照片时才挂载下方图像。五色标志保留本色，优先保证读数及正文对比度。
- 竞技场、实验、地图提供文字读数与控件。减少动效时保留可手动操作的静态视图，不能让动画承担唯一信息。
- 40 个新模板和 15 个经典模板并存。个人图片不可自动上传。批量与高分辨率导出须根据设备能力给出反馈。
- 期刊手机单栏阅读。全刊打印保留彩标、目录、图表和来源，去掉网页操作按钮。个人空间与旧版空间按各自备份格式明确标记。
