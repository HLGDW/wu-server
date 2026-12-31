// 只有注册的画幅才能分配导出画布，URL 与导入 JSON 均不可传任意像素。
export const sizes = {
  'ig-portrait': [1080, 1440, '海报'], story: [1080, 1920, '手机'],
  square: [1080, 1080, '方形'], og: [1200, 630, '链接'],
  fhd: [1920, 1080, '桌面'], uhd: [3840, 2160, '4K']
};
export const themes = {
  obsidian: '黑曜', finish: '终点线', city: '城市', editorial: '杂志', engineering: '工程'
};
export const works = { poster: '城市海报', wallpaper: '手机壁纸', bib: '纪念号码布', card: '纪念卡' };
export const limits = { title: 60, value: 24, detail: 85, note: 80 };
export const initialCrop = { x: 50, y: 50, zoom: 100 };
export const templates = [
  ['duel', '第九道', '运动', 'THE NINTH LANE', 'finish', '赛道上的距离差', '百米对决', 'LANE 09', '冠军冲线时，你在哪？', '前往第九道带入数据'],
  ['city', '城市限定', '城市', 'CITY EDITION', 'city', '实景摄影与城市纪念品', '跑过的城市', 'CITY', '记住一条新路线', '非官方纪念作品'],
  ['brand', '品牌壁纸', '品牌', 'HLGDW', 'obsidian', '五色丝带与桌面排版', '从跑道，到科技。', 'SET THE PACE.', '保持视野，持续向前。', 'HLGDW 个人工作室'],
  ['pb', '个人最佳', '运动', 'PERSONAL BEST', 'finish', '把这个数字留在跑道上', '我的百米最佳', '12.00 s', '100 米 · 电子计时', '示例成绩'],
  ['training', '训练周记', '运动', 'TRAINING LOG', 'engineering', '记录训练的距离与节奏', '速度耐力', '6 × 150 m', '把每一组的节奏跑稳', '示例训练'],
  ['weekly', '周刊封面', '阅读', 'WEEKLY', 'editorial', '编排一期自己的周刊', '沿江夜跑', 'VOL. 01', '训练手记 · 赛场观察', '周刊样稿'],
  ['article', '文章摘录', '阅读', 'JOURNAL', 'editorial', '留下读到的一句话', '同一晚，两次跑进十秒', 'TOKYO', '苏炳添的东京一夜', '田径手记 · 2021.08.01'],
  ['meet', '赛事预告', '运动', 'MEET DAY', 'editorial', '为下一场比赛留出时间', '比赛日', '100 M', '男子百米决赛', '示例赛程 · 以赛会发布为准'],
  ['result', '比赛结果', '运动', 'RESULT', 'finish', '项目、成绩与场次', '百米决赛', '11.80 s', '100 米 · 电子计时', '示例成绩'],
  ['athlete', '运动员', '运动', 'ATHLETE', 'finish', '一张运动员档案', '第九道选手', '09', '短跑 · 100 米', '示例档案'],
  ['ai-model', 'AI 模型', '科技', 'MODEL NOTES', 'engineering', '写一条独立使用笔记', '模型观察', 'MODEL A', '记录版本、任务和使用感受', '个人笔记 · 未测示例'],
  ['ai-compare', '模型对比', '科技', 'MODEL MATCH', 'engineering', '对照一次工程任务', '同一道工程题', 'A / B', '比较输出、耗时和成本', '对比样稿 · 仅供排版'],
  ['ranking', '榜单快照', '科技', 'RANKINGS', 'engineering', '保留榜源与统计日期', '模型榜单', 'TOP 20', '对照两份榜单的变化', '示例 · 请标注来源与日期'],
  ['product', '好物卡片', '品牌', 'COLLECTION', 'obsidian', '介绍一件工作室好物', '黑曜壁纸', '8K', '7680 × 4800 · 桌面壁纸', 'HLGDW 个人工作室'],
  ['annual', '年度回顾', '阅读', 'YEARBOOK', 'editorial', '用一个数字概括这一年', '年度手记', '2026', '最想记住的一个瞬间', '个人年鉴']
].map(([id, name, category, masthead, theme, description, title, value, detail, note]) => ({
  id, name, category, masthead, theme, description, sample: { title, value, detail, note },
  fields: Object.keys(limits), sizes: Object.keys(sizes)
}));

export const getTemplate = id => templates.find(t => t.id === id);
export const fieldText = (key, value) => Array.from(String(value ?? '')
  .replace(/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ''))
  .slice(0, limits[key]).join('');
export function allowedSize(id, { width, fine, memory }) {
  if (!Object.hasOwn(sizes, id)) return false;
  const [w, h] = sizes[id];
  const max = memory && memory < 4 ? 2073600 : width >= 1024 && fine ? 8294400 : 4000000;
  return w * h <= max;
}
// 模板指定的照片只作城市配图，不用作比赛现场证据。
const scenes = {duel:'berlin', weekly:'guangzhou', article:'tokyo', meet:'london', annual:'shanghai'};
export function initialState(id) {
  const t = getTemplate(id);
  if (!t) throw new TypeError('没有这个模板');
  return {
    v: 1, template: id, theme: t.theme, size: id === 'brand' ? 'fhd' : 'ig-portrait',
    fields: { ...t.sample }, source: 'sample', city: scenes[id] || '', work: 'poster',
    photo: null, crop: { ...initialCrop }
  };
}
export function cityState(item, work = 'poster') {
  const mode = Object.hasOwn(works, work) ? work : 'poster';
  const preset = {
    poster: ['ig-portrait', 'city', item.name, item.en.toUpperCase(), item.tagline],
    wallpaper: ['story', 'obsidian', item.name, item.en.toUpperCase(), 'SET THE PACE.'],
    bib: ['ig-portrait', 'finish', item.name + '  ·  ' + item.en.toUpperCase(), '0009', '城市纪念号码布'],
    card: ['square', 'editorial', item.name + '的运动记忆', item.en.toUpperCase(), item.tagline]
  }[mode];
  const [size, theme, title, value, detail] = preset;
  return {
    ...initialState('city'), city: item.slug, work: mode, size, theme, source: 'city',
    fields: {
      title: fieldText('title', title), value: fieldText('value', value),
      detail: fieldText('detail', detail), note: fieldText('note', item.venue?.name ? '城市地标 · ' + item.venue.name : 'HLGDW CITY')
    }
  };
}
export function fromFields(state, data, source = 'custom') {
  const fields = { ...state.fields };
  for (const key of Object.keys(limits)) {
    if (typeof data[key] === 'string') fields[key] = fieldText(key, data[key]);
  }
  return { ...state, source, fields };
}
