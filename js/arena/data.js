// Published performances only. Reaction and finish are official, intermediate
// readings belong to the stated camera study. Never mix the laser and video series.
export const sources = {
  londonMen: ['伦敦世锦赛 · 男子决赛成绩', 'https://www.worldathletics.org/en/competitions/world-athletics-championships/iaaf-world-championships-london-2017-7093740/results/men/100-metres/final-23519/heat-1-34627/result'],
  londonMenStudy: ['世界田联 · 伦敦男子生物力学报告表 2.2', 'https://images.worldathletics.org/image/private/fl_attachment/prd/s46rdmb9mldrgytrlwpf.pdf#page=18'],
  londonWomen: ['伦敦世锦赛 · 女子决赛成绩', 'https://www.worldathletics.org/en/competitions/world-athletics-championships/iaaf-world-championships-london-2017-7093740/results/women/100-metres/final-23537/heat-1-34649/result'],
  londonWomenStudy: ['世界田联 · 伦敦女子生物力学报告表 2.2', 'https://images.worldathletics.org/image/private/fl_attachment/prd/ssjsmptvaqnkqhwx0mut.pdf#page=18'],
  berlin: ['柏林世锦赛 · 男子决赛成绩单', 'https://media.aws.iaaf.org/competitiondocuments/pdf/3658/AT-100-M-F--1--.RS1.pdf#page=1'],
  berlinStudy: ['柏林世锦赛男子短跑研究 · 第 5 页', 'https://images.worldathletics.org/image/private/fl_attachment/prd/pndqjjtp8efk26hydcnc.pdf#page=5'],
  tokyo: ['东京奥运会 · 男子半决赛成绩单', 'https://media.aws.iaaf.org/competitiondocuments/pdf/7132391/AT-100-M-sf----.RS6.pdf#page=1'],
  tokyoStudy: ['刘嘉伟等 ·《体育科学》2022 年第 2 期，表 3', 'https://tykx.xml-journal.net/cn/article/pdf/preview/10.16469/j.css.202202007.pdf#page=4']
};

function profile(id, name, meeting, source, times) {
  const anchors = times.map((time, i) => {
    const kind = !i ? 'official-start' : i === times.length - 1 ? 'official-finish' : 'study-fit';
    return { distance: i * 100 / (times.length - 1), time, kind, sourceId: kind === 'study-fit' ? source + 'Study' : source };
  });
  return { id, name, meeting, source, anchors, reaction: times[0], finish: times.at(-1), gender: id.split('-')[1] };
}
export const profiles = [
  profile('race-men-100m-bolt-2009', '博尔特', '柏林世锦赛决赛 · 2009', 'berlin',
    [0.146, 2.88, 4.64, 6.31, 7.92, 9.58]),
  profile('race-men-100m-su-2021', '苏炳添', '东京奥运会半决赛 · 2021', 'tokyo',
    [0.142, 1.652, 2.738, 3.674, 4.554, 5.416, 6.279, 7.153, 8.047, 8.955, 9.83]),
  profile('race-men-100m-gatlin-2017', '加特林', '伦敦世锦赛决赛 · 2017', 'londonMen',
    [0.138, 1.88, 2.90, 3.81, 4.71, 5.59, 6.45, 7.31, 8.18, 9.05, 9.92]),
  profile('race-men-100m-coleman-2017', '科尔曼', '伦敦世锦赛决赛 · 2017', 'londonMen',
    [0.123, 1.87, 2.87, 3.77, 4.65, 5.52, 6.38, 7.26, 8.14, 9.02, 9.94]),
  profile('race-men-100m-bolt-2017', '博尔特', '伦敦世锦赛决赛 · 2017', 'londonMen',
    [0.183, 1.96, 2.98, 3.88, 4.76, 5.64, 6.49, 7.34, 8.20, 9.06, 9.95]),
  profile('race-men-100m-blake-2017', '布雷克', '伦敦世锦赛决赛 · 2017', 'londonMen',
    [0.137, 1.89, 2.92, 3.83, 4.73, 5.62, 6.50, 7.37, 8.25, 9.12, 9.99]),
  profile('race-men-100m-simbine-2017', '西姆比内', '伦敦世锦赛决赛 · 2017', 'londonMen',
    [0.141, 1.92, 2.95, 3.87, 4.79, 5.66, 6.50, 7.36, 8.23, 9.11, 10.01]),
  profile('race-men-100m-vicaut-2017', '维考特', '伦敦世锦赛决赛 · 2017', 'londonMen',
    [0.152, 1.95, 2.98, 3.88, 4.77, 5.64, 6.51, 7.39, 8.28, 9.18, 10.08]),
  profile('race-men-100m-prescod-2017', '普雷斯科德', '伦敦世锦赛决赛 · 2017', 'londonMen',
    [0.145, 2.04, 3.09, 4.01, 4.93, 5.82, 6.68, 7.54, 8.41, 9.29, 10.17]),
  profile('race-men-100m-su-2017', '苏炳添', '伦敦世锦赛决赛 · 2017', 'londonMen',
    [0.224, 2.03, 3.06, 3.98, 4.89, 5.78, 6.67, 7.56, 8.45, 9.35, 10.27]),
  profile('race-women-100m-bowie-2017', '托里·鲍伊', '伦敦世锦赛决赛 · 2017', 'londonWomen',
    [0.182, 2.07, 3.22, 4.24, 5.18, 6.11, 7.04, 7.98, 8.93, 9.88, 10.85]),
  profile('race-women-100m-ta-lou-2017', '塔卢', '伦敦世锦赛决赛 · 2017', 'londonWomen',
    [0.180, 2.01, 3.15, 4.19, 5.15, 6.09, 7.01, 7.94, 8.90, 9.87, 10.86]),
  profile('race-women-100m-schippers-2017', '席佩尔斯', '伦敦世锦赛决赛 · 2017', 'londonWomen',
    [0.155, 2.07, 3.23, 4.25, 5.20, 6.14, 7.07, 8.01, 8.98, 9.96, 10.96]),
  profile('race-women-100m-ahoure-2017', '阿胡雷', '伦敦世锦赛决赛 · 2017', 'londonWomen',
    [0.184, 2.01, 3.15, 4.18, 5.14, 6.10, 7.05, 8.00, 8.97, 9.96, 10.98]),
  profile('race-women-100m-thompson-2017', '汤普森', '伦敦世锦赛决赛 · 2017', 'londonWomen',
    [0.200, 2.06, 3.21, 4.22, 5.17, 6.13, 7.08, 8.04, 9.01, 9.99, 10.98]),
  profile('race-women-100m-ahye-2017', '艾伊', '伦敦世锦赛决赛 · 2017', 'londonWomen',
    [0.151, 2.02, 3.19, 4.23, 5.19, 6.14, 7.09, 8.05, 9.02, 10.01, 11.01]),
  profile('race-women-100m-santos-2017', '桑托斯', '伦敦世锦赛决赛 · 2017', 'londonWomen',
    [0.150, 2.04, 3.21, 4.25, 5.21, 6.17, 7.12, 8.08, 9.05, 10.05, 11.06]),
  profile('race-women-100m-baptiste-2017', '巴普蒂斯特', '伦敦世锦赛决赛 · 2017', 'londonWomen',
    [0.142, 2.01, 3.17, 4.22, 5.18, 6.13, 7.08, 8.05, 9.04, 10.05, 11.09])
];
export const getProfile = id => profiles.find(p => p.id === id);
export const defaultProfile = profiles[0].id;
