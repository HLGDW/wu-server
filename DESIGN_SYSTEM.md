# HLGDW Design System — Dark Obsidian + 5-Color Ribbon + Dark Liquid Glass

参考：Linear（hairline/层级）、Vercel（瑞士网格/tabular-nums）、Raycast（暗色玻璃高光边）、
Apple MacBook Pro（暗色叙事节奏/CTA 克制）、Mediastorm ysjf（100vh hero/窥视轮播/1+4/单行页脚）、
xAI（黑曜石极简）、OpenAI（杂志阅读节奏）、On（跑步摄影×瑞士字体）。

## 色彩层级
--bg0:#050505; --bg1:#0A0A0A; --surface:#141416; --elevated:#1C1C20;
--border:rgba(255,255,255,.08); --text:#F5F5F7; --muted:#A1A1A6;
五色丝带仅作点缀：红/橙/金/青/蓝，禁止大面积铺满。

## Dark Liquid Glass
background:linear-gradient(135deg,rgba(255,255,255,.09),rgba(255,255,255,.03));
backdrop-filter:blur(24px) saturate(180%);
border:1px solid rgba(255,255,255,.14);
box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 18px 40px rgba(0,0,0,.42);

## 字体
标题 tracking:-0.02em；正文 16px/1.7；元数据 12px uppercase tracking:.12em；
数字一律 tabular-nums。阅读栏 max-width:720px，line-height:1.85。

## 网格与节奏
容器 max-width:1200px，padding-inline:clamp(20px,4vw,48px)；
章节 padding-block:112px（移动 72px），scroll-margin-top:96px；
每视口最多 1 个实心白 CTA，其余幽灵按钮。

## Forbidden Clutter
- 禁白色药丸按钮刷屏
- 禁重复区块/重复卡片（如多哈站出现两次）
- 禁 logo 深色矩形框/黑边（只用真透明资产）
- 禁导航换行挤压、标题被顶栏切
- 禁图文不对应（人物图必须本人）
- 禁浅色主题（锁定 Dark Obsidian）
