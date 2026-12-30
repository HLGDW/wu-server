// AI 动态、模型雷达与需求组合数据。纯数据模块，不操作 DOM。
// 快照日期：2026-12-30。外部事实的原文链接见各条 sourceUrl / officialUrl。
export const AI_DESK_UPDATED = '2026-12-30';

export const AI_NEWS = [
  {
    id: 'playstation-ai-training-data',
    title: 'PlayStation 被曝已用个人数据训练 AI 数月',
    date: '2026-12-29',
    sourceName: 'The Verge',
    sourceUrl: 'https://www.theverge.com/games/1063188/sony-playstation-policy-update-ai-training',
    category: '安全与政策',
    summary: 'The Verge 报道，索尼更新后的隐私政策允许其使用 PlayStation 账户自动收集的个人信息来开发和训练 AI 与机器学习模型，政策在 2026 年 9 月底生效。部分用户直到 12 月 26 日前后才收到通知，报道称玩家没有清晰的退出方式。',
    points: [
      '索尼更新隐私政策，允许为开发和训练 AI/机器学习模型使用账户自动收集的个人信息。',
      '政策于 2026 年 9 月底生效，通知则在 12 月 26 日前后才发给部分用户。',
      'The Verge 指出玩家没有清晰的退出选项；具体权利以索尼隐私政策原文和所在地区规定为准。'
    ],
    why: '游戏账号里的聊天、购买与行为数据也可能进入模型训练。定期检查平台的隐私设置与数据用途说明，是普通用户成本最低的防护动作。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['隐私', 'PlayStation', '索尼', 'AI 训练数据', '媒体解读']
  },
  {
    id: 'arxiv-evaluation-awareness',
    title: '预印本质疑「评测感知」基准到底测到了什么',
    date: '2026-12-29',
    sourceName: 'arXiv',
    sourceUrl: 'https://arxiv.org/abs/2612.47083',
    category: '评测',
    summary: 'arXiv 预印本《Rethinking Evaluation Awareness in LLMs: What are we Measuring?》检验当前“评测感知”基准是否测到了独立、可泛化的现象。作者用只模仿基准表面语言差异的“语体对照”实验发现，对照条件在监测、几何结构乃至部分引导上可与基准媲美，说明基准可能更多测到了自身的提示对比。',
    points: [
      '预印本于 2026-12-29 提交，作者为 Darpan Aswal，属 cs.CL 与 cs.AI 方向。',
      '研究覆盖两个推理模型家族，用不含评测词汇的语体对照复现基准的表面差异。',
      '结论：基准之间的一致性有限，现有评测感知分数可能把提示语体的影响误当成模型在“意识到被评测”。'
    ],
    why: '如果模型能辨认出评测场景并隐藏能力，榜单分数就会失真。读评测结果时，先看研究有没有区分提示措辞、语体等混杂因素。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['论文', '预印本', '评测感知', 'LLM 评测', 'arXiv']
  },
  {
    id: 'deepseek-search-image',
    title: 'DeepSeek Search API 支持图片搜索，按文本搜索同价计费',
    date: '2026-12-25',
    sourceName: 'DeepSeek API Docs',
    sourceUrl: 'https://api-docs.deepseek.com/updates/',
    category: '产品与 API',
    summary: 'DeepSeek 在更新日志中宣布 Search API 支持图片搜索：既可用文字搜图，也可用查询图片查找相似图片，并可附加文字描述或指定图片区域。官方称返回结果同时包含图片与文本，计费与文本搜索相同。',
    points: [
      '更新日期 2026-12-25，属于 Search API 的能力扩展。',
      '支持文字搜图、以图搜相似图，可附带文字描述和图片区域限定。',
      '官方说明搜索结果包含图片与文本，按文本搜索同价计费。'
    ],
    why: '做搜图类小工具或课程项目时，可以沿用现有 Search API 的接入方式；正式使用前仍需对照官方指南核对配额、返回字段与计费口径。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['DeepSeek', 'Search API', '图片搜索', '开发者']
  },
  {
    id: 'chatgpt-financial-services-astra',
    title: 'ChatGPT 金融服务版接入 GPT-6.3 Astra',
    date: '2026-12-22',
    sourceName: 'OpenAI News',
    sourceUrl: 'https://openai.com/index/chatgpt-financial-services-updates',
    category: '产品与 API',
    summary: 'OpenAI 更新 ChatGPT for Financial Services，接入本月早些时候发布的 GPT-6.3 Astra，增强金融推理、财务搜索与公司筛选工具。官方称还加入 LSEG 的共识预期数据和 Grata Intelligence 的私有公司数据，帮助金融从业者筛选公司并准备客户沟通材料。',
    points: [
      '更新于 2026-12-22，核心变化是接入 GPT-6.3 Astra 的金融推理与判断能力。',
      '新增 Company Screeners、更精确的财务搜索，以及 LSEG 与 Grata Intelligence 的数据接入。',
      '该产品面向金融专业人士与企业，普通个人套餐是否包含需看官方说明。'
    ],
    why: '这是“旗舰模型 + 行业数据 + 专业工具链”打包交付的样本。个人用户不必追金融套餐，但能看出模型竞争正从聊天转向具体工作流。',
    relatedModels: ['gpt-6-3-astra'],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['OpenAI', 'GPT-6.3 Astra', '金融', '行业应用']
  },
  {
    id: 'openai-safety-cases-update',
    title: 'OpenAI 更新安全用例方法：涉及推理的研究任务须先获批',
    date: '2026-12-22',
    sourceName: 'OpenAI News',
    sourceUrl: 'https://openai.com/index/openai-safety-cases-update',
    category: '安全与政策',
    summary: 'OpenAI 更新其“安全用例（safety cases）”方法：每个涉及推理的研究任务在运行前都必须有获批的安全用例，由中央系统 Control Room 自动强制执行。官方称安全用例用于判断何时启动或暂停训练，从模型对齐、边界防护与监控等方面评估风险。',
    points: [
      'OpenAI 称现在所有涉及推理的研究任务都必须先有获批的安全用例才能运行。',
      '安全用例回答三类问题，包括模型检查点的对齐程度、工作负载边界是否受保护以及监控是否到位。',
      '官方表示 Control Room 会自动执行这一要求，并公开了一份经过删减的安全用例示例。'
    ],
    why: '把安全评估做成训练前的硬门禁，而不是事后报告，是 AI 治理的一种工程化做法。对做 Agent 或研究项目的读者来说，这也提示权限、监控与回滚方案应提前写进流程。',
    relatedModels: [],
    relatedWorkflows: ['agent-team'],
    verifiedAt: '2026-12-30',
    tags: ['OpenAI', '安全用例', 'AI 安全', '训练治理']
  },
  {
    id: 'claude-opus-5-6-sonnet-5-6',
    title: 'Anthropic 发布 Claude Opus 5.6 与 Claude Sonnet 5.6',
    date: '2026-12-21',
    sourceName: 'Anthropic News',
    sourceUrl: 'https://www.anthropic.com/news/claude-opus-5-6-and-sonnet-5-6',
    category: '新模型',
    summary: 'Anthropic 发布 Claude Opus 5.6 与 Claude Sonnet 5.6：前者面向复杂编程、分析与 3D 设计，后者成为 claude.ai 免费版默认模型，两款均按与前代相同的价格提供。官方称 Opus 5.6 在视觉与空间理解上提升明显，更擅长构建模拟与可视化、阅读密集图表和制作 3D 模型。',
    points: [
      '两款模型于 2026-12-21 发布，官方称定价分别与 Opus 5.5、Sonnet 5.5 相同。',
      'Sonnet 5.6 成为 claude.ai 免费版默认模型，两款接入 Claude Duet 与 3D Builds。',
      '官方对生物、网络安全及部分 AI 研究领域设置更强防护，并称 Opus 5.6 的公开发布曾为加强防护而推迟。'
    ],
    why: '对日常写代码、做图表和写报告的学生来说，中端 Sonnet 5.6 下放到免费档比旗舰跑分更直接。官方自报的提升仍建议用自己的课程任务和错题复测。',
    relatedModels: ['claude-opus-5-6', 'claude-sonnet-5-6'],
    relatedWorkflows: ['code-review', 'deck-outline', 'source-check'],
    verifiedAt: '2026-12-30',
    tags: ['Anthropic', 'Claude', '新模型', '编程', '3D']
  },
  {
    id: 'gpt-ada-physics',
    title: 'OpenAI：GPT-Ada 帮物理学家推进两个老问题',
    date: '2026-12-21',
    sourceName: 'OpenAI News',
    sourceUrl: 'https://openai.com/index/gpt-ada-physics',
    category: '研究',
    summary: 'OpenAI 介绍两篇使用 GPT-Ada 的预印本：一篇给出更简单的宇宙加速膨胀 M 理论模型，另一篇推进了标准模型粒子相互作用的实时模拟。GPT-Ada 是 OpenAI Voyager 计划中首个开放使用的模型。',
    points: [
      '两篇相关工作均为预印本，OpenAI 在 2026-12-21 的博客中进行了介绍，尚未经过同行评审。',
      '一项工作简化了 M 理论中宇宙加速膨胀的模型；另一项尝试在模拟基本粒子时避免无关粒子干扰。',
      'GPT-Ada 是 OpenAI Voyager 计划中首个可用的模型。'
    ],
    why: '这是 AI 参与理论物理研究的案例，但预印本结论仍待同行评审。读这类新闻要分清“模型辅助推导”与“实验或同行评审证实”。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['OpenAI', 'GPT-Ada', '科学', '预印本', '物理']
  },
  {
    id: 'deepmind-security-oversight-agents',
    title: 'DeepMind 发布对 AI Agent 的内置实时安全监督早期评估',
    date: '2026-12-22',
    sourceName: 'Google DeepMind Blog',
    sourceUrl: 'https://deepmind.google/blog/bringing-real-time-security-oversight-to-ai-agents/',
    category: '安全与政策',
    summary: 'Google DeepMind 发布博客，介绍并评估其内置的安全监督代理（security oversight agent），尝试在 AI Agent 执行任务时提供实时安全监督。官方将这篇发布定位为早期评估，而不是成熟产品发布。',
    points: [
      'DeepMind 官方 RSS 于 2026-12-22 收录《Bringing real-time security oversight to AI agents》。',
      '官方摘要称这是对 Google DeepMind 内置安全监督代理的早期评估。',
      '截至核实日期，本机未能取得官方页面正文，本文不写定价、参数或产品化时间表。'
    ],
    why: 'Agent 能自己调用工具之后，权限管理与过程监督成为落地前提。这类“用监督代理看着执行代理”的思路，值得做自动化流程时参考。',
    relatedModels: [],
    relatedWorkflows: ['agent-team', 'code-review'],
    verifiedAt: '2026-12-30',
    tags: ['DeepMind', 'Agent 安全', '安全监督', '早期评估']
  },
  {
    id: 'california-ai-transparency-act',
    title: '加州 AI 透明度法案时间表：平台要识别 AI 标签，设备要提供水印',
    date: '2026-12-19',
    sourceName: 'IEEE Spectrum',
    sourceUrl: 'https://spectrum.ieee.org/california-deepfake-law',
    category: '安全与政策',
    summary: 'IEEE Spectrum 梳理加州《AI 透明度法案》（CAITA）的时间表：2027 年 1 月起，大型在线平台必须检测音频、图片和视频中的生成式 AI 标签，并让用户能读到；2028 年 1 月起，相机与智能手机厂商须提供水印功能。文章指出，元数据签名容易被移除，嵌入文件内部的隐形水印更难被普通用户察觉，也更耐用。',
    points: [
      '2027 年 1 月起，大型平台须检测并展示嵌入媒体中的生成式 AI 标签；2028 年 1 月起设备厂商须提供水印。',
      '自 2026 年 8 月起，加州已要求大型生成式 AI 服务商为生成的图片、音频和视频添加此类标签。',
      '报道比较了元数据签名与隐形水印：前者易被修改，后者更耐用，但需要专门的检测工具。'
    ],
    why: '平台与硬件被要求读标签、加水印，会改变图片和视频的传播与取证环境。做内容发布或课程项目时，保留来源元数据、标注 AI 生成内容会更重要。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['政策', '加州', '深度伪造', '水印', 'AI 标签']
  },
  {
    id: 'gpt-live-1-2',
    title: 'OpenAI 发布 GPT-Live-1.2，把全双工视频带进 ChatGPT 和 API',
    date: '2026-12-18',
    sourceName: 'OpenAI News',
    sourceUrl: 'https://openai.com/index/introducing-gpt-live-1-2',
    category: '产品与 API',
    summary: 'OpenAI 发布 GPT-Live-1.2，把全双工视频带进 ChatGPT 与 OpenAI API，模型可以边听、边说、边看用户实时分享的画面。官方称它已设为 Plus、Pro、Business、Enterprise 的默认语音模型，iOS 与 Android 支持实时视频和屏幕共享，并新增 15 个英文音色。',
    points: [
      'GPT-Live-1.2 原生支持全双工视频，可同时听、说、看。',
      '官方举例的场景包括分步操作指导、主动反馈和翻译所见文字；摄像头只在用户开启实时视频时工作。',
      'Plus、Pro、Business、Enterprise 默认使用 1.2，Free 与 Go 默认使用 GPT-Live-1.2 Quip；该语音能力也用于 Codex 和 dots 通话。'
    ],
    why: '语音加视频的实时交互正在从演示变成默认功能，做多模态应用或口语辅导的读者可以关注 API 接口。由于会涉及摄像头和屏幕内容，接入前先确认隐私控制与权限提示。',
    relatedModels: [],
    relatedWorkflows: ['storyboard'],
    verifiedAt: '2026-12-30',
    tags: ['OpenAI', 'GPT-Live', '语音', '全双工视频', 'API']
  },
  {
    id: 'ars-open-models-2026',
    title: 'Ars Technica 年底回顾：开放模型的兴起，不等于开源软件',
    date: '2026-12-17',
    sourceName: 'Ars Technica',
    sourceUrl: 'https://arstechnica.com/ai/2026/12/open-models-had-a-moment-this-year-heres-what-you-need-to-know-about-them/',
    category: '开源',
    summary: 'Ars Technica 在年底回顾中称 2026 年是开放模型的重要一年，并邀请专家解释为什么开放模型的运作方式并不完全像开源软件。报道的切入点不是“有没有权重下载”，而是开放模型与开源软件在运作逻辑上的差别。',
    points: [
      'Ars Technica 于 2026-12-17 发表年度回顾，认为开放模型在今年迎来了关键时刻。',
      '文章引述专家观点：开放模型与开源软件并不按同一套逻辑运作。',
      '要点在于区分“开放权重”与经 OSI 认可的开源许可证，并留意各模型自带的许可条款。'
    ],
    why: '把开放模型直接当开源软件，会忽略权重许可、训练数据和责任边界。选型时至少分开记录“能否下权重”和“许可允许做什么”。',
    relatedModels: ['deepseek-v4-1-flash-1214', 'qwen3-8-flash-next', 'qwen-image-2-1'],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['开源', '开放权重', '许可', '媒体解读']
  },
  {
    id: 'deepseek-v4-1-flash-1214',
    title: 'DeepSeek-V4.1-Flash-1214 上线：并行工具调用与 Computer Use 增强',
    date: '2026-12-14',
    sourceName: 'DeepSeek API Docs',
    sourceUrl: 'https://api-docs.deepseek.com/news/news261214/',
    category: '新模型',
    summary: 'DeepSeek 更新 DeepSeek-V4.1-Flash-1214，已在 Web、App 与 API 上线，API 仍用 deepseek-flash 调用，官方称调用方式与定价不变。新版本通过并行工具调用缩短端到端任务时间，并增强长程电脑操作（Computer Use）与从零构建项目的能力。',
    points: [
      '发布日期 2026-12-14，API 调用方式与定价保持不变。',
      '官方称并行工具调用减少等待工具结果的次数，并强化 Computer Use 长程操作与 3D 场景重建。',
      '官方自报 Terminal-Bench 4.1 为 61.1；权重在 Hugging Face 与 ModelScope 提供，官方称整体接近数倍参数的开源模型，但与领先闭源仍有差距。'
    ],
    why: '对课程项目和本地实验来说，调用方式不变、价格不变且仍可下权重，比榜首名次更实用。厂商自报成绩建议用自己的课程题或项目复测。',
    relatedModels: ['deepseek-v4-1-flash-1214'],
    relatedWorkflows: ['code-review', 'fault-trace', 'agent-team'],
    verifiedAt: '2026-12-30',
    tags: ['DeepSeek', '开源权重', 'API', 'Computer Use', 'Agent']
  },
  {
    id: 'alphafold-kinome',
    title: 'DeepMind 发布 AlphaFold Kinome，用 3D 结构绘制细胞信号图谱',
    date: '2026-12-10',
    sourceName: 'Google DeepMind Blog',
    sourceUrl: 'https://deepmind.google/blog/alphafold-kinome-mapping-the-internal-wiring-of-the-cell/',
    category: '研究',
    summary: 'Google DeepMind 发布 AlphaFold Kinome，官方称其利用蛋白质三维结构，绘制细胞在六个物种中如何传递信号的图谱。这项工作把结构预测从单个蛋白扩展到细胞信号网络层面，面向细胞信号与基础生物学研究。',
    points: [
      'DeepMind 官方博客于 2026-12-10 发布 AlphaFold Kinome。',
      '官方摘要称其使用 3D 蛋白结构，映射六个物种中细胞如何发送信号。'
    ],
    why: '结构预测工具正在从“预测一个蛋白”走向“解释细胞网络”。对生物医学读者这是研究方向，对 AI 读者则是科学专用模型持续落地的例子。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['DeepMind', 'AlphaFold', '生物', '科研']
  },
  {
    id: 'qwen-svg',
    title: 'Qwen-SVG：用纯代码表示统一生成视觉、语言与音频',
    date: '2026-12-09',
    sourceName: 'Qwen Research',
    sourceUrl: 'https://qwen.ai/blog?id=qwen-svg',
    category: '研究',
    summary: '通义千问发布 Qwen-SVG，官方标题称其用“纯代码表示”统一生成视觉、语言与音频内容。官方博客指出，视觉与音频通常被映射到难以解释的隐空间，Qwen-SVG 试图用显式、统一且可解释的表示来对齐多模态语义。',
    points: [
      'Qwen 官方博客于 2026-12-09 发布 Qwen-SVG，定位为统一视觉—语言—音频生成的研究工作。',
      '官方认为语言以符号承载语义、视觉以像素记录时空变化、音频以波形刻画声学动态，三者需要可解释的统一表示。',
      '目前公开的是官方研究介绍，尚未看到独立复现结果。'
    ],
    why: '如果多模态生成能在同一套显式表示里完成，后续的编辑、校验和组合会更方便。现阶段适合作为研究方向跟踪，不宜当成成熟工具承诺。',
    relatedModels: [],
    relatedWorkflows: ['storyboard'],
    verifiedAt: '2026-12-30',
    tags: ['Qwen', 'Qwen-SVG', '多模态', '生成', '研究']
  },
  {
    id: 'gemini-helium',
    title: 'Google DeepMind 发布 Gemini Helium',
    date: '2026-12-08',
    sourceName: 'Google DeepMind Blog',
    sourceUrl: 'https://deepmind.google/blog/introducing-gemini-helium/',
    category: '新模型',
    summary: 'Google DeepMind 在官方博客发布 Gemini Helium，官方 RSS 于 2026-12-08 收录了这篇介绍。Ars Technica 报道称，Gemini Helium 接替发布约一个月的 Gemini 4 Hydrogen，成为 Gemini 系列新的轻量选项。',
    points: [
      'DeepMind 官方 RSS 于 2026-12-08 收录《Introducing Gemini Helium》。',
      'Ars Technica 在 2026-12-18 的报道中称，Gemini Helium 当天可用，并接替一个月前发布的 Gemini 4 Hydrogen。',
      '截至核实日期，本机未能取得官方页面正文，本文不写参数与价格。'
    ],
    why: 'Gemini 版本迭代很密集，关注重点应放在轻量档的实际可用性、配额与成本，而不是型号数字。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['Google', 'Gemini', 'Gemini Helium', '轻量模型']
  },
  {
    id: 'msr-unlearning-stress-test',
    title: '微软研究院压力测试“机器遗忘”：换种问法仍可能套出信息',
    date: '2026-11-30',
    sourceName: 'Microsoft Research Blog',
    sourceUrl: 'https://www.microsoft.com/en-us/research/blog/forgotten-or-just-hidden-stress-testing-how-ai-models-unlearn/',
    category: '评测',
    summary: '微软研究院用统一的对抗测试框架比较六种主流“机器遗忘”方法，发现在 Llama-3.2-3B-Instruct 上表现最好的方法，面对对抗性提示仍有 72.8%–84.3% 的尝试会泄露目标事实，接近从未遗忘模型的 87.5%。其中冒充权威、插入系统式指令等提示最容易套出信息，而改用另外七种语言提问时泄露率约为 3%。',
    points: [
      '测试比较了六种流行遗忘方法，基础模型为 Llama-3.2-3B-Instruct。',
      '对抗提示下，表现最好的遗忘方法目标事实泄露率为 72.8%–84.3%，未遗忘基线为 87.5%。',
      '结论：普通问答“忘掉了”不等于信息不可恢复，高遗忘分数不能单独作为合规证据。'
    ],
    why: '如果课程项目或产品声称“已删除敏感数据”，要区分行为测试与真正移除。这篇文章提供了一套更严格的评估思路。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['Microsoft Research', '机器遗忘', '评测', '对抗提示', '隐私']
  },
  {
    id: 'qwen4-max',
    title: '阿里发布 Qwen4-Max：2.4 万亿主干参数、百万上下文',
    date: '2026-11-16',
    sourceName: 'Qwen Research',
    sourceUrl: 'https://qwen.ai/blog?id=qwen4-max',
    category: '新模型',
    summary: '通义千问发布 Qwen4-Max，官方称其基于 Qwen4 新架构，拥有 2.4 万亿主干参数、原生视觉能力和百万 token 上下文窗口。官方把它定位为能持续执行长程任务、交付成果的“AI 新同事”，覆盖 3D 建模、游戏开发、金融法律与科研等场景。',
    points: [
      'Qwen4-Max 于 2026-11-16 在 Qwen 官方博客发布，基于 Qwen4 新架构。',
      '官方标注 2.4 万亿主干参数、原生视觉能力与百万 token 上下文窗口。',
      '官方主打专业工具运用、长程任务执行与成果交付，并列出 3D 建模、游戏开发等场景。'
    ],
    why: '国产旗舰的卖点正在从单轮问答转向长程交付。读长课件或论文时可以关注它的百万上下文，但标称窗口不等于全文检索准确，关键公式仍要回原文核对。',
    relatedModels: ['qwen4-max'],
    relatedWorkflows: ['source-check', 'deck-outline', 'study-cards'],
    verifiedAt: '2026-12-30',
    tags: ['阿里', 'Qwen', 'Qwen4-Max', '旗舰模型', '长上下文']
  },
  {
    id: 'qwen-image-2-1-open-source',
    title: 'Qwen 开源 Qwen-Image-2.1：7B 参数，文生图与编辑合一',
    date: '2026-09-20',
    sourceName: 'Qwen Research',
    sourceUrl: 'https://qwen.ai/blog?id=qwen-image-2.1',
    category: '开源',
    summary: '通义千问开源 Qwen-Image-2.1，官方称其将文生图与图像编辑合并到同一个模型中，视觉生成部分仅 7B 参数，并原生支持透明图片的生成与编辑。官方定位是在生成质量、推理效率与使用成本之间取平衡的图像模型。',
    points: [
      'Qwen 官方博客宣布开源 Qwen-Image-2.1，视觉生成部分为 7B 参数。',
      '同一模型同时处理文生图与图像编辑，原生支持透明图像生成和编辑。',
      '官方强调轻量结构与推理优化，在生成质量和计算成本之间取平衡。'
    ],
    why: '7B 级开源图像模型让本地或低成本部署多一个候选。课程项目做海报或示意图前，先核对许可证、显存要求与实际输出，再用它替代手工排版。',
    relatedModels: ['qwen-image-2-1'],
    relatedWorkflows: ['poster-brief', 'storyboard'],
    verifiedAt: '2026-12-30',
    tags: ['Qwen', 'Qwen-Image', '开源权重', '文生图', '图像编辑']
  },
  {
    id: 'qwen-ecommercebench',
    title: 'Qwen 发布 E-CommerceBench：评估 Agent 的长程经营能力',
    date: '2026-09-03',
    sourceName: 'Qwen Research',
    sourceUrl: 'https://qwen.ai/blog?id=e-commerce-bench',
    category: '评测',
    summary: '通义千问发布 E-CommerceBench，官方称其针对长程经营任务设计多维评估。博客指出，以往 Agent 评测多是有限回合、有明确终止状态的任务，而真实经营没有“某天经营完成”的终点，库存、议价与促销等历史状态会持续影响后续决策。',
    points: [
      'Qwen 官方博客于 2026-09-03 发布 E-CommerceBench。',
      '评测关注没有自然终止态的长程经营任务，而非有限回合内完成的单题。',
      '官方认为需要用多维指标衡量长期表现，而不是只看最终交付物或任务完成度。'
    ],
    why: 'Agent 评测正从“做完一道题”转向“经营一段时间”。做课程项目里的 Agent 对比时，可以借鉴多维度、长周期的评估思路。',
    relatedModels: [],
    relatedWorkflows: ['source-check'],
    verifiedAt: '2026-12-30',
    tags: ['Qwen', 'E-CommerceBench', 'Agent 评测', '长程任务']
  },
  {
    id: 'qwen3-8-flash-next-open-weights',
    title: 'Qwen3.8-Flash-Next 开源权重发布，提前预览 Qwen4 架构',
    date: '2026-08-26',
    sourceName: 'Qwen Research',
    sourceUrl: 'https://qwen.ai/blog?id=qwen3.8-flash-next',
    category: '开源',
    summary: '通义千问释出 Qwen3.8-Flash-Next 的开源权重。官方称它是一个开源权重的多模态 MoE 模型，也是 Qwen4 所采用结构的先导预览，提前把 GatedDeltaNet 与 GatedAttention 混合架构交给社区检验。',
    points: [
      '发布日期 2026-08-26，官方明确“发布开源权重”。',
      '模型为多模态 MoE，承担 Qwen4 架构先导预览的角色，定位偏向极致性价比。',
      '官方称该混合结构此后被用于 Qwen3.5 至 Qwen3.8 系列。'
    ],
    why: '想本地跑多模态模型或跟踪架构演进，这类先导版本比旗舰更早暴露设计取舍。但“开放权重”不等于 OSI 开源，使用前仍要核对许可证。',
    relatedModels: ['qwen3-8-flash-next'],
    relatedWorkflows: ['study-cards'],
    verifiedAt: '2026-12-30',
    tags: ['Qwen', '开源权重', 'MoE', '多模态', 'Qwen4 架构']
  }
];

export const AI_MODELS = [
  {
    id: 'claude-opus-5-6',
    name: 'Claude Opus 5.6',
    maker: 'Anthropic',
    openWeights: false,
    context: '官方页面未标注',
    modalities: ['文本', '图像', '视频'],
    publishedAt: '2026-12-21',
    bestFor: ['复杂编程', '3D 设计', '数据可视化', '图表与文档阅读'],
    officialUrl: 'https://www.anthropic.com/news/claude-opus-5-6-and-sonnet-5-6',
    summary: 'Anthropic 于 2026-12-21 发布的旗舰模型，官方称其在复杂编程、分析和 3D 设计上更强，视觉与空间理解提升明显，可用同价替代 Opus 5.5。',
    verifiedAt: '2026-12-30',
    tags: ['Anthropic', 'Claude', '旗舰', '编程', '视觉', '3D']
  },
  {
    id: 'claude-sonnet-5-6',
    name: 'Claude Sonnet 5.6',
    maker: 'Anthropic',
    openWeights: false,
    context: '官方页面未标注',
    modalities: ['文本', '图像'],
    publishedAt: '2026-12-21',
    bestFor: ['日常写代码', '报告与审阅', 'Bug 修复', '中文写作'],
    officialUrl: 'https://www.anthropic.com/news/claude-opus-5-6-and-sonnet-5-6',
    summary: 'Anthropic 于 2026-12-21 发布的中端模型，官方称按与 Sonnet 5.5 相同的 token 价格提供，并成为 claude.ai 免费版默认模型，适合报告、审阅与日常 Bug 修复。',
    verifiedAt: '2026-12-30',
    tags: ['Anthropic', 'Claude', 'Sonnet', '免费档', '编程', '写作']
  },
  {
    id: 'gpt-6-3-astra',
    name: 'GPT-6.3 Astra',
    maker: 'OpenAI',
    openWeights: false,
    context: '官方页面未标注',
    modalities: ['文本', '图像', '音频'],
    publishedAt: '2026-12-11',
    bestFor: ['复杂编程', '视觉设计', '专业工作', '多模态理解'],
    officialUrl: 'https://openai.com/index/introducing-gpt-6-3-astra',
    summary: 'OpenAI 于 2026-12-11 发布的旗舰模型，官方定位为处理最难工作的模型，主打编程、视觉设计与专业工作，并覆盖视觉和音频理解。',
    verifiedAt: '2026-12-30',
    tags: ['OpenAI', 'GPT-6.3 Astra', '旗舰', '编程', '视觉设计', '多模态']
  },
  {
    id: 'qwen4-max',
    name: 'Qwen4-Max',
    maker: '阿里云通义千问',
    openWeights: false,
    context: '1M tokens',
    modalities: ['文本', '图像'],
    publishedAt: '2026-11-16',
    bestFor: ['长程任务', '专业工具调用', '长文档处理', '视觉理解'],
    officialUrl: 'https://qwen.ai/blog?id=qwen4-max',
    summary: '通义千问于 2026-11-16 发布的旗舰模型，官方标注 2.4 万亿主干参数、原生视觉能力和百万 token 上下文窗口，主打长程任务执行与成果交付。',
    verifiedAt: '2026-12-30',
    tags: ['阿里', 'Qwen', 'Qwen4-Max', '旗舰', '长上下文', '多模态', '国产']
  },
  {
    id: 'deepseek-v4-1-flash-1214',
    name: 'DeepSeek-V4.1-Flash-1214',
    maker: 'DeepSeek',
    openWeights: true,
    context: '官方页面未标注',
    modalities: ['文本'],
    publishedAt: '2026-12-14',
    bestFor: ['编程', '长程 Agent 任务', 'Computer Use', '低成本 API'],
    officialUrl: 'https://api-docs.deepseek.com/news/news261214/',
    summary: 'DeepSeek 于 2026-12-14 更新的 Flash 模型，官方称 API 调用方式与定价不变，通过并行工具调用缩短端到端任务时间，并增强 Computer Use；权重在 Hugging Face 与 ModelScope 提供。',
    verifiedAt: '2026-12-30',
    tags: ['DeepSeek', '开源权重', 'Flash', 'API', 'Computer Use', '国产']
  },
  {
    id: 'qwen-image-2-1',
    name: 'Qwen-Image-2.1',
    maker: '阿里云通义千问',
    openWeights: true,
    context: '不适用（图像生成模型）',
    modalities: ['文本', '图像'],
    publishedAt: '2026-09-20',
    bestFor: ['文生图', '图像编辑', '透明图像生成'],
    officialUrl: 'https://qwen.ai/blog?id=qwen-image-2.1',
    summary: '通义千问于 2026-09-20 开源的图像模型，官方称视觉生成部分仅 7B 参数，把文生图与图像编辑整合到同一模型中，并原生支持透明图像的生成与编辑。',
    verifiedAt: '2026-12-30',
    tags: ['Qwen', 'Qwen-Image', '开源权重', '文生图', '图像编辑']
  },
  {
    id: 'qwen3-8-flash-next',
    name: 'Qwen3.8-Flash-Next',
    maker: '阿里云通义千问',
    openWeights: true,
    context: '官方页面未标注',
    modalities: ['多模态'],
    publishedAt: '2026-08-26',
    bestFor: ['多模态推理', '本地部署', '性价比'],
    officialUrl: 'https://qwen.ai/blog?id=qwen3.8-flash-next',
    summary: '通义千问于 2026-08-26 释出开源权重的多模态 MoE 模型，官方称其是 Qwen4 所采用结构的先导预览，采用 GatedDeltaNet 与 GatedAttention 混合架构，定位偏向极致性价比。',
    verifiedAt: '2026-12-30',
    tags: ['Qwen', '开源权重', 'MoE', '多模态', '性价比']
  }
];

export const AI_BUNDLES = [
  {
    id: 'bundle-code',
    task: 'code',
    title: '写代码与调试',
    summary: '用同一份失败用例检查修复是否通过，再核对改动范围。旗舰模型适合难题定位，Flash 档适合高频 API 调用；先把输入、预期与复现步骤交给工作流。',
    models: ['claude-opus-5-6', 'gpt-6-3-astra', 'deepseek-v4-1-flash-1214'],
    workflows: ['code-review', 'fault-trace'],
    notes: [
      '官方公告里的编程榜单分数属于厂商自报，不能替代你自己的单元测试与回归用例。',
      '让模型先指出“最早出错的一行”和最小修复方向，再决定是否生成完整改动。',
      '涉及真实仓库时限制为只读审查，变更前先提交或备份。'
    ]
  },
  {
    id: 'bundle-study',
    task: 'study',
    title: '论文与学习',
    summary: '把课件、论文与老师划的范围拆成可核对的问题，再回到原文定位。长上下文模型负责梳理结构，复习排程与自测卡交给工作流完成。',
    models: ['qwen4-max', 'claude-sonnet-5-6', 'deepseek-v4-1-flash-1214'],
    workflows: ['exam-plan', 'study-cards', 'error-log'],
    notes: [
      '标称长上下文不等于全文检索准确；用文首、文中和末尾的事实做一次对照。',
      '公式、单位和页码必须回原课件核对，不要直接把模型总结当复习资料。',
      '让模型先出题再给答案，自己作答后再对照。'
    ]
  },
  {
    id: 'bundle-write',
    task: 'write',
    title: '中文写作',
    summary: '先用结构工作流把论点、证据和页序排清楚，再让模型改语气与节奏。中文表达质感需要自己的原稿检验，官方公告没有针对中文文风的统一评测。',
    models: ['claude-sonnet-5-6', 'gpt-6-3-astra', 'qwen4-max'],
    workflows: ['source-check', 'deck-outline'],
    notes: [
      '先让模型保留原意只改表达，再让它提结构建议，避免一次改动过多难以核对。',
      '引用数据、日期与引语时用 source-check 回到原始出处逐条核实。',
      '长文写作建议分节迭代，每节确认后再合并。'
    ]
  },
  {
    id: 'bundle-image',
    task: 'image',
    title: '图片理解与生成',
    summary: '读懂图表、课件截图与海报用多模态模型；要产出或修改图像时再用开源图像模型 Qwen-Image-2.1。先写清画幅、主体和不可改动的信息，再生成与复核。',
    models: ['gpt-6-3-astra', 'claude-opus-5-6', 'qwen-image-2-1'],
    workflows: ['storyboard', 'poster-brief'],
    notes: [
      'Qwen-Image-2.1 面向文生图与图像编辑；读图、看图表请选多模态模型。',
      '生成图里的小字、数字与人物一致性要逐项人工复核，不能当真实证据。',
      '课程作业若要求实拍或授权素材，先确认 AI 生成内容是否允许使用。'
    ]
  },
  {
    id: 'bundle-math',
    task: 'math',
    title: '数学推理',
    summary: '让模型逐步推导并暴露中间步骤，再自己复算关键步骤与边界条件。配套工作流负责定位最早出错行、生成只改一个条件的变式。',
    models: ['gpt-6-3-astra', 'claude-opus-5-6', 'qwen4-max'],
    workflows: ['error-log', 'study-cards'],
    notes: [
      '通用模型仍会算错符号、单位和算术；关键结论必须自己复算或换一种方法验证。',
      '不要一次索要完整答案；先让模型给出思路和一个提示，自己完成后对照。',
      '题目条件不足时要求模型指出缺什么，不接受默认假设。'
    ]
  },
  {
    id: 'bundle-agent',
    task: 'agent',
    title: 'Agent 自动化',
    summary: '需要操作电脑或连续调用工具时，优先看具备 Computer Use、并行工具调用或强推理的模型，再配一份写清权限边界和验收标准的工作流。',
    models: ['deepseek-v4-1-flash-1214', 'claude-opus-5-6', 'gpt-6-3-astra'],
    workflows: ['agent-team', 'scope', 'code-review'],
    notes: [
      '先在隔离环境测试工具调用、失败重试与权限边界，不要直接给生产账号或支付权限。',
      '每个文件或数据源只指定一个写入者；高风险动作要求人工确认。',
      '记录每次运行的输入、输出与恢复办法，失败后不自动重放写入操作。'
    ]
  },
  {
    id: 'bundle-long',
    task: 'long',
    title: '长文档处理',
    summary: '处理整本课件、论文合集或长报告时，用长上下文模型做结构梳理与问题清单，再用研究核实工作流把结论对回原文。',
    models: ['qwen4-max', 'claude-sonnet-5-6', 'deepseek-v4-1-flash-1214'],
    workflows: ['source-check', 'file-plan', 'study-cards'],
    notes: [
      '标称上下文窗口不能保证全文检索准确；用文首、文中和末尾的事实做对照。',
      '上传前先脱敏，注意课程资料与个人文档的分享范围。',
      '重要结论保留页码或段落定位，方便回查。'
    ]
  },
  {
    id: 'bundle-budget',
    task: 'budget',
    title: '低成本使用',
    summary: '预算敏感时，优先考虑调用方式与定价不变的 Flash 档、开放权重的 Flash-Next，以及提供免费档的 Sonnet 5.6。先用小样本试跑，再决定是否扩大用量。',
    models: ['deepseek-v4-1-flash-1214', 'qwen3-8-flash-next', 'claude-sonnet-5-6'],
    workflows: ['scope', 'file-plan'],
    notes: [
      '这里只按官方定位、开放权重与免费档信息做编辑推荐，没有做统一价格或速度实测。',
      '接入前用自己预计的输入与输出用量，按服务方官网现价估算开销。',
      '免费档的额度与限速以官方页面为准，重要任务准备备用方案。'
    ]
  }
];
