# TRACE 专题制作与核验

TRACE 带读者回到一个可以复查的瞬间。每条计时读数都要能回到原表，每个引述都要能找到发布主体、日期和原文。读者在同一界面就能识别观测、估算、观点和未知项。

## 文件与版本

- `data/x/traces/index.json` 是公开目录，数组各项只放 `id`、`title`、`revision`、`latestFrameId` 和 `verifiedAt`。这些字段须与 `data/x/traces/{id}.json` 一致。Delta 据此识别修订。`latestFrameId` 指向本次值得读者重看的帧。
- `revision` 从 1 开始。新证据、纠错或改变结论时加 1。`verifiedAt` 写编辑实际回查原文的日期。比赛日期、发布日、报告首次提交日分别保留。不要随发布批次批量刷新核验日期。
- `js/main.js` 注册路由，`js/x/trace.js` 负责场景和控件，`js/x/trace-model.js` 负责读数。`js/x/trace-links.js` 负责公开参数和静态页键，`js/x/share.js` 负责 Canvas 海报。`css/x/trace.css` 只作用于判读页。
- 目录 `#/trace`，巴黎 `#/trace/paris?at=90m&compare=lyles,thompson`，成本专题 `#/trace/deepseek?at=paper`。数据按专题加载。直接进入专题不依赖目录请求成功。

## TraceRecord JSON Schema

下列 JSON 可单独复制到支持 Draft 2020-12 的校验器。根节点表示一篇专题，`#/$defs/index` 用于目录数组。校验器开启日期与 URI 格式检查。当前内容与校验都按两个实际专题收紧，新专题在新增分支中声明自己的单位和数据约束。

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "TraceRecord",
  "oneOf": [{"$ref":"#/$defs/race"},{"$ref":"#/$defs/study"}],
  "$defs": {
    "text": {"type":"string","pattern":"\\S"},
    "date": {"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},
    "url": {"type":"string","format":"uri","pattern":"^https://[^\\s]+$"},
    "id": {"type":"string","pattern":"^[a-z][a-z0-9-]*$"},
    "core": {
      "type":"object",
      "required":["id","title","revision","latestFrameId","verifiedAt"],
      "properties":{
        "id":{"enum":["paris","deepseek"]},
        "title":{"$ref":"#/$defs/text"},
        "revision":{"type":"integer","minimum":1},
        "latestFrameId":{"type":"string","pattern":"^[a-z0-9.-]+$"},
        "verifiedAt":{"$ref":"#/$defs/date"}
      }
    },
    "index":{
      "type":"array","minItems":2,"maxItems":2,"uniqueItems":true,
      "items":{"$ref":"#/$defs/core","unevaluatedProperties":false}
    },
    "athlete":{
      "type":"object","additionalProperties":false,
      "required":["id","name","english","country","lane","rt","times","ranks","finishMs"],
      "properties":{
        "id":{"enum":["lyles","thompson","kerley","simbine","jacobs","tebogo","bednarek","seville"]},
        "name":{"$ref":"#/$defs/text"},
        "english":{"$ref":"#/$defs/text"},
        "country":{"type":"string","pattern":"^[A-Z]{3}$"},
        "lane":{"type":"integer","minimum":2,"maximum":9},
        "rt":{"type":"number","exclusiveMinimum":0,"exclusiveMaximum":1},
        "times":{"type":"array","minItems":10,"maxItems":10,"items":{"type":"number","exclusiveMinimum":0}},
        "ranks":{"type":"array","minItems":10,"maxItems":10,"items":{"type":"integer","minimum":1,"maximum":8}},
        "finishMs":{"enum":[9784,9789,null]}
      }
    },
    "race":{
      "$ref":"#/$defs/core",
      "type":"object","unevaluatedProperties":false,
      "required":["date","wind","source","results","athletes"],
      "properties":{
        "id":{"const":"paris"},
        "latestFrameId":{"type":"string","pattern":"^(?:[1-9]0|100)m$"},
        "date":{"const":"2024-08-04"},
        "wind":{"const":1},
        "source":{"$ref":"#/$defs/url"},
        "results":{"$ref":"#/$defs/url"},
        "athletes":{"type":"array","minItems":8,"maxItems":8,"uniqueItems":true,"items":{"$ref":"#/$defs/athlete"}}
      }
    },
    "source":{
      "type":"object","additionalProperties":false,
      "required":["name","date","url"],
      "properties":{"name":{"$ref":"#/$defs/text"},"date":{"$ref":"#/$defs/date"},"url":{"$ref":"#/$defs/url"}}
    },
    "stage":{
      "type":"object","additionalProperties":false,
      "required":["name","hours","cost"],
      "properties":{
        "name":{"enum":["预训练","上下文扩展","后训练"]},
        "hours":{"type":"integer","minimum":1},
        "cost":{"type":"integer","minimum":1}
      }
    },
    "frameId":{"enum":["v3","paper","r1","market","open-r1","open"]},
    "frame":{
      "type":"object","additionalProperties":false,
      "required":["id","date","channel","badge","headline","summary","claim","evidence","terms","sources"],
      "properties":{
        "id":{"$ref":"#/$defs/frameId"},
        "date":{"oneOf":[{"$ref":"#/$defs/date"},{"type":"null"}]},
        "channel":{"enum":["red","orange","gold","teal","blue"]},
        "badge":{"$ref":"#/$defs/text"},
        "headline":{"$ref":"#/$defs/text"},
        "summary":{"$ref":"#/$defs/text"},
        "claim":{"$ref":"#/$defs/text"},
        "evidence":{"$ref":"#/$defs/text"},
        "terms":{"type":"array","uniqueItems":true,"items":{"$ref":"#/$defs/id"}},
        "sources":{"type":"array","minItems":1,"items":{"$ref":"#/$defs/source"}}
      }
    },
    "study":{
      "$ref":"#/$defs/core",
      "type":"object","unevaluatedProperties":false,
      "required":["stages","frames"],
      "properties":{
        "id":{"const":"deepseek"},
        "latestFrameId":{"$ref":"#/$defs/frameId"},
        "stages":{"type":"array","minItems":3,"maxItems":3,"uniqueItems":true,"items":{"$ref":"#/$defs/stage"}},
        "frames":{"type":"array","minItems":6,"maxItems":6,"uniqueItems":true,"items":{"$ref":"#/$defs/frame"}}
      }
    }
  }
}
```

类型约束之外，`node --test tests/trace.test.mjs` 校验来源、实际数值、ID 对应、名次并列、金额合计、帧序、术语关联与参数清洗。外部资料如有修订，保留原始来源和更正说明，复核新的证据后再更新相应断言。

## 巴黎男子 100 米决赛

1. 在 `results` 对应的成绩册第 3 页逐项读取道次、运动员、反应时、终点成绩和顺风值。到 `source` 的第 5 页 Race Analysis 按英文姓名、国家代码和道次交叉核对，分别录入累计用时与官方名次。从终点回读到 10 米，避免漏列。八名运动员的稳定 ID 与道次必须分别唯一。
2. `rt` 为秒，`times[0..9]` 为 10 至 100 米的累计秒数，严格递增，`ranks[0..9]` 按原表逐列抄录。10 米按开枪计时，含反应时。60 米汤普森和科尔利同显 6.41 秒，名次分别为 1、2。30 米两位并列第 4。严禁按舍入后的成绩重新计算名次。
3. `finishMs` 只在官方给出了千分秒读数时填写。莱尔斯 9784 ms，汤普森 9789 ms，两人的 `times[9]` 都保留 9.79 秒。五格时间差示意仅表达 5 ms。不得当作摄影图、身体位置或确定的反超距离。
4. 0 米展示反应时，不赋比赛名次。0 到 10 米按反应后至首个节点估算，其余相邻节点用分段线性插值。`t(x) = t₀ + (t₁ − t₀) × (x − x₀) / 10`。播放用各人的逆函数取得领跑者对应的距离。每 10 米实心点为官方记录，空心点、虚线、约等号和“插值示意”对应推算。推算只在内存生成，不覆盖原表，任何插值排名均需标明估算。
5. 图表只比较 10 米节点。区间平均速度为 `10 / (t₁ − t₀)` m/s，首段含反应。落后值为同一距离的用时减去全场最快用时，单位毫秒。终点金银牌用千分秒，其他选手保留原始精度。图表按时间差展示，横轴不可作为实际相距米数解读。

## DeepSeek 成本专题

| 帧 ID | 日期 | 允许陈述的范围 |
|---|---|---|
| `v3` | 2024-12-26 | DeepSeek 发布 V3 |
| `paper` | 2024-12-27 | 技术报告首次提交 arXiv，核对 v1 表 1 及表后成本排除项 |
| `r1` | 2025-01-20 | R1 发布，不能把 V3 估算直接转记为 R1 成本 |
| `market` | 2025-01-27 | Hacker News 单条讨论样本，不外推全网意见 |
| `open-r1` | 2025-01-28 | Hugging Face 介绍 Open-R1，复现计划不构成财务审计 |
| `open` | `null` | “尚未证实”保留未获核实的项目，不给未知事件编日期 |

`stages` 依次为预训练、上下文扩展、后训练。各 2,664,000、119,000、5,000 H800 GPU 小时，合计 2,788,000。按报告假设每 GPU 小时 2 美元折算，合计 5,576,000 美元。不包含前期架构探索和消融实验，不可写成实际付费凭据、公司总支出或独立审计结论。

每帧须有明确问题、证据和至少一条可追查原文。`sources` 保留各自发布日期。`terms` 按稳定 ID 关联 `data/x/signal/concepts.json`，词条请求失败只影响释义抽屉。所有文字按纯文本录入，链接限可公开访问的 HTTPS 来源。

## 分享、可访问性和错误处理

- 站内标尺以 `history.replaceState` 更新当前帧并保留原有历史状态。`at` 用米数或证据 ID，巴黎可带 `compare` 两至三位合法选手。只接受 0 到 100 米、至多一位小数。只有 `view=share` 启用精简分享布局。通过公开字段重新生成 URL，丢弃其他参数。钉住记录仅存本机，公开链接、二维码、图片不得携带读者备注、备份、浏览记录或设备信息。
- 两篇专题有各自的静态分享页。巴黎 40、90、100 米与 DeepSeek `paper` 使用独立关键帧页。其余距离和比较组合靠 URL 片段精准恢复。静态预览标题描述对应专题或关键帧，自选组合由客户端海报表达。
- 标尺用原生 range，左右键前后一步，Home / End 到首尾，Enter 打开信源，Esc 关闭并还原焦点。手机仅进入互动场景时用操作坞替换底栏。保留纵向滚动。减动模式下手动播放只逐个显示 10 米节点。离开页面或切到后台时停止计时。
- 专题加载失败或缺失重要字段时，展示“重新加载”和专题目录。术语库中断可以关闭后重开。切换页面会中止在途请求。独立来源临时失效应记录待查状态，保留原始出处，不用推断补值。

## 单人发稿检查清单

- [ ] 记下原文链接、发布时间、页码、表号、单位、统计范围和核查日期。分开事实、引述、推算、尚未证实。录入后反向逐项复核。需要更正时在变更记录说明原因和读数变动，保留已有 ID 和旧链接。
- [ ] 新专题增加唯一 ID、目录摘要、场景与对应 Schema 分支。更新 `js/main.js` 路由匹配、TRACE 目录、链接白名单、Delta 来源、搜索和静态分享清单。跨域关联写入 `data/x/links.json`。发布清单不打包本文件、测试数据或日志。
- [ ] 依次更新分享封面、静态分享和搜索索引，按仓库维护说明刷新 `scripts/build-pages.py` 白名单和 `server.py` 的 `STATIC_FILES`，再执行 `python -B scripts/v2/sync-static.py`。确认没有引入后端业务差异。执行 `node --test tests/trace.test.mjs`、全站校验和空目录打包，核对缓存、站点地图、RSS GUID 和日历 UID。
- [ ] 在 390、768、1024、1440 像素测试两篇专题。检查 90 米到终点、40 米、92.5 米与两至三人组合，切换道次和名次，核对插值说明与时间差图。逐帧查看 AI 证据、知识卡、费用表和原文。模拟断网后重试。检查减动、键盘、触摸、返回位置与焦点。
- [ ] 导出 16:9 与 9:16 两种 PNG，逐行确认无压字、错别字和断开的数字。新窗口打开分享地址，核对帧、选手、分享态、社交预览、二维码与公开字段。普通浏览不进入分享态。真机用 Chrome DevTools Performance 或 Safari Web Inspector 时间线录制左右拖动、慢放与退出操作，检查长帧和反复强制布局。浏览器模拟不代表手机实测。
- [ ] 记录发布提交与可恢复版本。发布后只读抽查正式站、静态关键帧页、JSON、图片与缓存更新。读数或出处错误时撤回错误稿件并重新发布整套静态产物，同步更正目录与分享页，复查旧链仍可抵达。
