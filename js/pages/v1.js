import { copyText, publicLink } from '../utils.js';

const journeys = [
  ['ARENA', '跑一场自己的百米', '12 秒跑完百米。冠军冲线时，你还差多少米？拖动时间轴，看身位在哪一段拉开。', 'arena/race?time=12.00', '进场回放', 'arena/baton', '把接力棒交给朋友', 'hero-lane-start'],
  ['LAB', '让一块电路板来计时', '从起跑信号到终点读数，算一算晶振、采样和人的判断各带来多少误差。', 'lab/chrono', '拆解计时链路', 'lab/intelligence', '试试模型图鉴', 'hero-lane-ai'],
  ['WORLD', '跟着日光去看一座城', '从合肥出发，看看此刻的柏林、东京和尤金。挑一座城，读一段跑道边的故事。', 'world?city=hefei', '从合肥出发', 'world/cities', '浏览城市指南', 'hero-city-960'],
  ['STUDIO', '把一秒钟印成一张海报', '从一个数字、一句话或一张照片开始。选画幅，调整图层，导出自己的作品。', 'studio/templates', '挑一张模板', 'studio/collection', '探索好物', 'hero-lane-studio'],
  ['JOURNAL', '把镜头留在终点线', '两个相同的成绩也能排出先后。翻开创刊号，读完实验，留下一句自己想记住的话。', 'journal/issues/001', '翻开创刊号', 'weekly', '读每周发布', 'hero-finish-960']
];

export default function render(page) {
  page.innerHTML = `<div class="v-tour">
    <header><img src="/assets/hlgdw-logo.svg" alt="HLGDW" width="1521" height="534">
      <p>V1 &nbsp; / &nbsp; 特别发布</p>
      <h1>BEYOND<br> THE FINISH<span>.</span></h1>
      <h2>终点之外，世界才刚刚开始。</h2>
      <div><a class="btn primary" href="#/arena">进入竞技场 ↗</a><button data-release>复制发布页链接</button></div>
    </header>
    ${journeys.map(([en,title,lead,go,action,link,extra,image], i) => `<section>
      <div><p>0${i+1} / ${en}</p><h2>${title}</h2><p>${lead}</p>
      <div><a href="#/${go}">${action} ↗</a><a href="#/${link}">${extra} ↗</a></div></div>
      <img src="/assets/${image}.webp" width="960" height="640" loading="lazy" alt="">
    </section>`).join('')}
    <div class="v-end"><h2>下一次，从这里继续。</h2><p>训练、阅读和创作记录保存在这台设备的浏览器里。换设备前，记得先导出一份。</p>
    <div><a href="#/my">打开我的空间 ↗</a><a href="#/my?tab=data">备份与恢复 ↗</a><a href="#/changelog">全部版本 ↗</a></div></div>
  </div>`;
  page.querySelector('[data-release]').onclick = e => copyText(publicLink('#/v1'), e.currentTarget);
}
