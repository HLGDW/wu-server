<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
<xsl:output method="html" encoding="UTF-8"/>
<xsl:template match="/">
<html lang="zh-CN"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title><xsl:value-of select="/rss/channel/title"/></title>
<style>
body{background:#0a0a0a;color:#f5f5f7;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;margin:0}
.bar{height:2px;background:linear-gradient(90deg,#ef4444,#f97316,#eab308,#14b8a6,#3b82f6)}
.wrap{max-width:760px;margin:0 auto;padding:24px 18px 64px}
.top{display:flex;justify-content:space-between;align-items:center;padding:20px 0}
.top img{height:26px}.top a{color:#8e8e98;text-decoration:none;font-size:13px}
.card{background:#111114;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:24px;margin:16px 0}
.card:hover{border-color:rgba(255,255,255,.2)}
.eyebrow{color:#71717a;font-size:12px;letter-spacing:.14em}
h1{font-size:30px;margin:10px 0}p{color:#8e8e98;line-height:1.8}
.copy{display:flex;gap:10px;margin-top:16px}
input{flex:1;min-width:0;background:#0a0a0a;border:1px solid rgba(255,255,255,.12);border-radius:10px;color:#f5f5f7;padding:12px;font-family:monospace}
button{background:#f5f5f7;color:#0a0a0a;border:0;border-radius:999px;padding:0 20px;font-weight:600;cursor:pointer}
.item a{color:#f5f5f7;text-decoration:none;font-size:18px;font-weight:600}
.meta{color:#71717a;font-size:12px;margin-bottom:8px}
</style></head><body><div class="bar"></div><div class="wrap">
<div class="top"><a href="https://hlgdw.pages.dev/#/home"><img src="/assets/hlgdw-logo-transparent.png" alt="HLGDW"/></a>
<a href="https://hlgdw.pages.dev/#/home">← 返回官网</a></div>
<div class="card"><p class="eyebrow">RSS FEED</p>
<h1><xsl:value-of select="/rss/channel/title"/></h1>
<p>这是一个标准 RSS 2.0 订阅源。复制下方地址并粘贴到 Follow、Reeder、NetNewsWire、Feedly 或 Inoreader 等阅读器中，即可第一时间收到每周更新。</p>
<div class="copy"><input id="u" readonly="readonly" value="https://hlgdw.pages.dev/rss.xml"/>
<button onclick="const u=document.getElementById('u');Promise.resolve().then(()=>navigator.clipboard.writeText(u.value)).then(()=>this.textContent='已复制 ✓').catch(()=>{u.select();this.textContent='请手动复制'}).finally(()=>setTimeout(()=>this.textContent='复制订阅链接',2500))">复制订阅链接</button></div></div>
<xsl:for-each select="/rss/channel/item">
<div class="card item"><p class="meta"><xsl:value-of select="category"/> · <xsl:value-of select="pubDate"/></p>
<a><xsl:attribute name="href"><xsl:value-of select="link"/></xsl:attribute><xsl:value-of select="title"/></a>
<p><xsl:value-of select="description"/></p></div>
</xsl:for-each>
</div></body></html>
</xsl:template></xsl:stylesheet>
