# HLGDW 工程实测 v0.1

从仓库根目录运行，使用 Node 内置模块。脚本离线处理已取得的答卷，不读取账号配置，不调用服务，不执行答卷中的代码。只核对指定数值、位串或序列。未测试代码生成、编译、部署或开放式论述能力。

## 题目与答卷

1. `node scripts/real-test/validate.mjs` 检查题库封版摘要、六领域配额、静态快照及独立点评。
2. `node scripts/real-test/run.mjs --prompts` 输出纯题面 JSON。独立作答时只发送每题的 `input` 字段，保留 `taskId` 与 `promptHash`。勿向被测模型提供参考答案、盲选解法、其他轮次回答或本站源码。
3. 将真实原始答卷存入仓库以外的 UTF-8 JSON 文件。顶层只有 `snapshots` 与 `runs` 两个数组，字段如下。每一模型版本的 12 道题每题独立运行 3 次。逐条记录失败和重跑，不挑选分数最高的一轮。失败记录在私有原始台账保留，重新发起一轮时使用新的快照标识。
4. `node scripts/real-test/run.mjs ../batch.json` 从原始答卷重算自动分、总延迟均值和美元成本合计。输入有缺项或错误时整批拒绝。此命令只输出摘要。
5. 编辑人工核对服务方、模型版本、实际调用参数、价格来源、运行日志和隐私。核验通过后执行 `node scripts/real-test/publish.mjs --reviewed ../batch.json`。正式集合至少五个不同的模型 ID，不能覆盖已有快照。程序仅更新 `js/data/real-test-results.js`，原文只留下 SHA-256 摘要。费用来源只写可公开访问的计价页，不得填私人账单或带签名的地址。
6. `node --test tests/eval5.test.mjs tests/real5.test.mjs` 并复跑校验。按仓库规程检查静态包与线上结果。脚本未接入周榜同步，更新静态数据后仍需重新发布。

## 输入字段

每个快照都要有以下字段。

| 字段 | 写法 |
|---|---|
| id | 小写字母、数字和连字符组成的不可复用批次标识 |
| modelId、name、version、provider | 服务端模型标识、可读名称、版本、提供方 |
| harnessVersion | 0.1.0 字符串 |
| runDate | 北京时间自然日 YYYY-MM-DD，跨日须另选同日完整批次 |
| params | 对象，含 temperature、topP、maxTokens。前两项未指定时用 null |
| priceSource、priceDate | 不带查询参数的公开 HTTPS 计价地址和核验日期。缺价格依据时两者均为 null |

每条答卷都要有以下字段。

| 字段 | 写法 |
|---|---|
| snapshotId、taskId、promptHash | 对应快照和所发题面的标识、摘要 |
| run、status、output | 独立序号 1 到 3、成功状态 success、原始回答文本 |
| runAt | 带时区偏移或 Z 的 ISO 时间，精度到秒或毫秒 |
| latencyMs、ttftMs | 总延迟与首字延迟，未返回首字延迟时该项为 null |
| inputTokens、outputTokens | 非负整数，确无数据可填 null |
| costUSD、costBasis | 美元金额和来源标识 billed 或 estimated。无价格依据时两者均为 null，不填零 |

人工点评仅写 `js/data/real-test-editorial.js` 的 reviews，每条包含 snapshotId、taskId、raterA、raterB、editorNote、publish。分数为 0 到 4 的整数，缺席者填 null。不同评分者独立提交后再汇总，不写真实人名、联系方式或私有信息。未审核内容不得放进公开模块。人工评价不参与自动分。样本小，不构成通用能力结论。
