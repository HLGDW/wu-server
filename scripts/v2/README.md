# HLGDW CURRENT 日刊维护

使用 Python 3.12 标准库。在仓库根目录执行命令。生成器只写入经过校验的公开日刊与分享页。网页端读取同源 JSON，日刊采集不依赖模型服务、D1 或 Render 文件系统。

## 来源与可信度

- 公开源登记在 `scripts/v2/daily/sources.py`。2027-01-01 检查的五个官方 RSS 来自通义、OpenAI、Google DeepMind、Microsoft Research 和 AWS。另有三份项目发布记录来自 Transformers、vLLM、Ollama 的 GitHub Releases。量子位使用公开 RSS，Hacker News 只读取提名帖的标题、发布日期、原帖链接、分数和评论数快照。
- 只采集元数据。不转载正文、图像或评论。链接限制在来源所属站点，默认拒绝重定向。单轮每个主机串行访问，最多重试一次，社区帖详情不重试。单源失效保留其他内容。全源异常会停止发布。来源改版或权限不清时先通过 `--skip` 暂停相关源，复核公开接口与许可再恢复。
- 时间统一存 UTC。日刊按北京时间编期，每期保存最多 90 条近期已审消息。条目的实际发布时间和编期是两个不同字段。社区讨论即使有高分也保持社区标签，不能作为新闻头条。含价格、政策、安全、评测等敏感表达的自动候选留给人工复核。
- 同一来源链接有固定 ID，忽略追踪参数。标题非常接近且相差不超过 48 小时的条目只提示人工核对，不强行合并。媒体、GitHub 发布记录和社区讨论都要求人工签发。未经人工中文编选的低风险官方公告保留原题和原链。

## 本机编辑

选用仓库外的私有工作目录。下面的 PowerShell 示例以仓库上一级的独立目录存放待审稿。候选、原始响应、维护记录和凭据严禁进入公开仓库、构建目录及 Actions 日志。

```powershell
$desk = Join-Path (Split-Path (Get-Location) -Parent) 'hlgdw-wire-private'
python -B scripts/v2/daily/run.py --mode daily --work $desk --dry-run
```

1. 打开私有目录的 `review.json`，核对来源原文、时间和分类。`hold` 保留待审，`reject` 忽略。只对核实过的条目填写 `title_zh`、`summary` 并把 `decision` 改为 `publish`。不要修改原始时间、原题、来源或 ID。`related_id` 提醒检查同事件是否重复。候选保留至原文发布满 30 天。
2. 执行下方命令演练，核对私有目录的 `preview/` 和 `summary.json`。无新合格条目时不生成新期。正式写入再去掉 `--dry-run`。命令本身不提交、不上传。
3. 修改后同步 `server.py` 中的静态登记，检查变更范围。只提交 `data/v2/daily/`、`share/v2/` 和本次新增的登记。按既有发布流程上线。此处的编辑命令不接触账号或生产站。

```powershell
python -B scripts/v2/daily/run.py --mode review --work $desk --dry-run
python -B scripts/v2/daily/run.py --mode review --work $desk
python -B scripts/v2/sync-static.py
python -B scripts/v2/daily/run.py --mode check
python -B -m unittest discover -s tests/v2/daily -p 'test_*.py'
git diff --check
```

更正已刊内容时，在私有目录中创建 `corrections.json` 数组，每条写入原始 `id`、更正后的 `title_zh`、`summary` 与理由 `reason`。执行 `python -B scripts/v2/daily/run.py --mode correct --work $desk --dry-run` 后确认预览，再去掉演练标志。所有包含该条目的历史期次与分享页同步更正。保留原始发布时间和核验时间，另记更正时间及说明。重放同一更正不会重复追加。

## 只读试运行

.github/workflows/v2-daily.yml 仅在所属公开仓库的 main 分支运行。计划于北京时间 07:17、19:17 触发，实际执行可能延迟。自动与手动执行均固定为 trial 和 --dry-run，作业只有 contents: read 权限，检出不保留凭据。工作流没有发布开关，不读取部署密钥，不提交、不推送、不部署。设置仓库变量也不能打开发布。

GitHub Actions 的本次运行摘要显示北京时间、已刊日期、每个来源的状态、候选条数和待核总数。候选文件随临时执行环境销毁，不上传制品。摘要不含未审稿的标题、正文或链接。在本机再次采集并集中审核，可按上文保存私人队列。来源随时间变化，本机结果可能与早晚统计不同。

本机运行采集后可用 python -B scripts/v2/daily/report.py <私有目录>/summary.json 生成同样的统计表。表中 ok 表示成功解析，partial 表示部分社区条目读取失败。所有来源异常时任务标红，网站内容维持原状。

若后续明确决定开放自动签发，还需单独评审发布工作流。现有本机筛选器保留 steady 模式，要求自首期起满 14 天，且归档内至少 40 个不同 ID 经人工审阅。两项任一不足都会保留 trial。达到条件后仍需人工确认没有重大事实错误。筛选器仅对最近 48 小时、通过标题和链接筛选的官方 RSS 产品发布或更新开放。当前 GitHub 任务禁止调用该模式。

## 离线核验

- `python -B scripts/v2/daily/run.py --mode check` 校验所有快照、索引、记录来源和对应分享入口。
- `python -B scripts/build-pages.py <空发布目录> --apk <签名包>` 按白名单和安卓清单构建，随后运行 `python -B scripts/v2/daily/check.py --dist <同一发布目录>` 对照源文件与发布目录。
- `python -B scripts/v2/daily/check.py --live` 只在所测提交已经上线后执行。只读检查首页、最新一期、日期页、索引、分享页和 RSS。失败不会触发部署。
