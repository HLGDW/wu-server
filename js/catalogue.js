// 展示顺序由编辑选择。首页、搜索和商店使用同一份目录，旧链接沿用原 ID。
const collection = [
  {
    id: 'slides', name: '运动视觉 PPT 模板', file: 'slides.pptx', bytes: 4721391,
    spec: '16:9 横版 · 12 页', preview: ['封面', '预算图'],
    desc: '从招募到赛后复盘，用一套演示文稿讲清赛事计划。',
    story: '把赛程、分工和预算放在同一套视觉里。先替换赛事名和日期，再逐页填入自己的内容。示例信息仅作排版参考。',
    related: ['posters', 'calendar', 'lab-notes'],
  },
  {
    id: 'training', name: '田径训练与成绩记录表', file: 'training.xlsx', bytes: 26460,
    spec: '短跑四项 · 120 条记录', preview: ['总览', '记录表'],
    desc: '记下训练和比赛中的每一趟，分开查看不同计时方式的个人最好成绩。',
    story: '手计时和电计时要分开比较。支持 60、100、200、400 米，填完明细即可查看个人最好成绩和近 8 周跑量。',
    read: ['#/pb', '打开个人 PB 档案'], related: ['calendar', 'scores', 'towel'],
  },
  {
    id: 'wallpaper-2', name: '破晓 · 跑道壁纸第二辑', file: 'wallpaper-2.zip', bytes: 2397758,
    desc: '山脊迎来日出，清晨的第一束光落在跑道上。',
    story: '桌面横版保留山脊的开阔，手机竖版沿着分道线望向远处。两张独立构图各有两种输出尺寸。',
    related: ['wallpaper', 'mat', 'posters'],
  },
  {
    id: 'mat', name: 'Circuit × Track 桌垫',
    spec: '电路走线 × 田径跑道', desc: '铜色走线穿过芯片，在桌面另一端汇成一道弯道。',
    story: '把实验台和运动场放在同一张桌垫上。信号从芯片的引脚出发，经过几次转折，顺着跑道的弧线延伸到五色标志。',
    related: ['badge', 'bottle', 'lab-notes'],
  },
  {
    id: 'calendar', name: '2027 田径精选赛历合集', file: 'calendar.ics', bytes: 2622,
    spec: '6 场赛事 · 全天日历', desc: '一次导入 2027 年精选钻石联赛分站、总决赛及北京世锦赛。',
    story: '下载后用日历应用打开，选择目标日历并确认导入。日期按主办城市当地比赛日记录，具体开赛时间请以赛事官网为准。',
    read: ['#/track', '查看赛历与来源'], related: ['training', 'posters', 'slides'],
  },
  {
    id: 'posters', name: '田径赛事海报模板包', file: 'posters.pptx', bytes: 2661537,
    spec: '3:4 竖版 · 6 张', preview: ['报名海报', '倒计时海报'],
    desc: '从招募、倒计时到成绩发布，六张可编辑的竖版赛事海报。',
    story: '选一张适合当前赛程的版式，替换标题、时间与项目，再导出图片。发布前请逐项核对示例人名、赛程和成绩。',
    read: ['#/bib', '制作纪念号码布'], related: ['slides', 'calendar', 'wallpaper-2'],
  },
  {
    id: 'scores', name: 'AI 大模型实测评分表', file: 'scores.xlsx', bytes: 17137,
    spec: '8 个模型 · 60 条评测', preview: ['得分总览', '评测表'],
    desc: '自己出题、调权重，找出最适合日常任务的模型。',
    story: '先给各模型相同的任务和输入，再记录五个维度的表现。根据自己的用途调节权重，查看百分制对比结果。',
    read: ['#/ai', '查看 AI 双榜'], related: ['handbook', 'workflows', 'training'],
  },
  {
    id: 'workflows', name: 'Agent 工作流与任务指令库', route: '#/workflows',
    spec: '4 类场景 · 12 套工作流', desc: '把学习、工程、创作和效率任务拆成可复制的操作步骤。',
    story: '选一个任务，阅读输入示例，替换成自己的材料和交付要求。复制前请先移除个人信息、账号和密钥。',
    related: ['handbook', 'scores', 'lab-notes'],
  },
  {
    id: 'lab-notes', name: '电子实验与故障排查记录单', file: 'lab-notes.docx', bytes: 17303,
    spec: 'A4 纵向 · 2 页', preview: ['测量记录', '排障复测'],
    desc: '记录测量条件、预期值和实测值，每轮排查只改一个变量。',
    story: '在实验台边先写清仪器设置和测量点，再按轮次记下故障现象、改动和复测结果。文档可编辑，也适合打印后手填。',
    related: ['mat', 'slides', 'workflows'],
  },
  {
    id: 'cap', name: 'HLGDW 轻量运动帽', spec: '黑色帽身 · 五色绣标',
    desc: '把五色标识缩成一枚绣标，留在黑色帽身上。',
    story: '在深色主调上保留小面积的彩色细节，和 Run & Build 跑衫搭成一套。欢迎在意向留言里写下喜欢的帽型。',
    related: ['tee', 'towel', 'bottle'],
  },
  {
    id: 'towel', name: 'Track 01 运动毛巾', spec: '跑道分道线 · 终点线',
    desc: '将跑道的分道线和终点线织进一条运动毛巾。',
    story: '从训练后的短暂停歇里取材，展开时能看到完整的跑道图案，折叠以后还留下一段线条。',
    related: ['bottle', 'tee', 'cap'],
  },
  {
    id: 'bottle', name: 'HLGDW 随行运动水杯', spec: '磨砂黑 · 五色细节',
    desc: '从实验桌到训练场，一只带着五色标志的深色随行杯。',
    story: '让杯身保持简洁，只在局部点出工作室的颜色。容量、杯盖结构和材质还在讨论中，欢迎留下使用偏好。',
    related: ['mat', 'towel', 'cap'],
  },
  {
    id: 'handbook', name: 'HLGDW AI 提示词与 Agent 效率手册 (v1.0)', file: 'handbook.pdf', bytes: 785994,
    short: 'AI 提示词与 Agent 效率手册', spec: '中文手册 · 16 页', preview: ['封面', '试读'],
    desc: '从三句话写清任务，到检查 Agent 的交付结果。',
    story: '遇到复杂任务时，先写清目标、限制和交付形式。用手册中的例子对照自己的任务，再配合在线工作流练习。',
    read: ['#/weekly/w2', '试读三句话方法'], related: ['workflows', 'scores', 'lab-notes'],
  },
  {
    id: 'wallpaper', name: 'HLGDW 五色丝带 × 跑道 4K 极简壁纸套装', file: 'wallpaper.zip', bytes: 2886155,
    short: '踏夜 · 跑道壁纸第一辑', desc: '夜色里的跑道，五色微光沿弯道向前延伸。',
    story: '把标志的五种颜色放回夜间跑道。横、竖两幅原稿分别适配桌面和手机，留出图标摆放的空间。',
    related: ['wallpaper-2', 'mat', 'badge'],
  },
  {
    id: 'tee', name: 'HLGDW "Run & Build" 轻量速干运动 Tee',
    short: 'Run & Build 速干 Tee', spec: '轻量跑衫 · 五色小标',
    desc: '一件为训练日设计的运动短袖，留下小小的五色标记。',
    story: '设计围绕轻量和速干展开。收集到 50 件意向后再评估打样与开团，欢迎写下偏好的尺码和配色。',
    related: ['cap', 'towel', 'badge'],
  },
  {
    id: 'badge', name: 'HLGDW 五色丝带金属徽章与贴纸套装',
    short: '五色丝带徽章与贴纸', spec: '金属徽章 · 贴纸',
    desc: '将工作室标志做成一套可以随身携带的小物件。',
    story: '同一个标志，两种用法。徽章别在背包上，贴纸留给笔记本。金属材质、贴纸工艺与编号以打样结果为准。',
    related: ['mat', 'tee', 'bottle'],
  },
];

const originals = new Set(['handbook', 'wallpaper', 'tee', 'badge']);

export async function getCatalogue() {
  return collection.map(item => {
    const mode = item.file ? 'download' : item.route ? 'online' : 'interest';
    const merch = mode === 'interest';
    const format = item.file?.split('.').pop().toUpperCase() || (merch ? '概念设计' : '在线');
    const wallpaper = format === 'ZIP';
    return {
      ...item, mode, format,
      short: item.short || item.name,
      image: '/assets/product-' + item.id + '.webp',
      href: '#/store/' + item.id,
      download: item.file ? '/downloads/' + item.file : '',
      isNew: !originals.has(item.id),
      cat: merch ? '品牌周边' : '数字资源',
      price: merch ? '登记意向' : item.route ? '免费使用' : '免费下载',
      spec: wallpaper ? '4 张 JPEG · 桌面与手机' : item.spec,
      preview: wallpaper ? ['桌面版', '手机版'] : item.preview,
    };
  });
}
