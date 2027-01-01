import { cities } from '../city/index.js';
import { ARTICLES, NEWS } from '../content.js';
import { esc } from '../utils.js';
import { openContact } from './contact.js';

// 图注只能说明旧稿怎样使用这张图。未取得原始摄影署名或许可，不根据文件名补写作者。
const photos = [
  ['hero-relay.jpg', '蓝色跑道 · 过线', '沿用工作室原有照片和小幅版本。原始摄影署名与授权记录待补。'],
  ['su-bingtian.jpg', '苏炳添 · 东京奥运会', '原稿图注标有 SCMP，未附原图链接或摄影署名。'],
  ['hero-finish.jpg', '巴黎奥运会 · 百米冲线', '首页与田径周报共用。原稿标为新闻图片，未列发布方。'],
  ['hero-start.jpg', '巴黎奥运会 · 百米起跑', '首页、田径报道和纪念号码布用图。原稿未列发布方。'],
  ['chen-yujie.jpg', '女子短跑起跑', '按画面描述动作，拍摄场次和人物身份未核实。'],
  ['yan-ziyi.jpg', '女子标枪投掷', '按画面描述动作，拍摄场次和人物身份未核实。'],
  ['join-ai.jpg', 'OpenAI DevDay 现场', '原稿图注记录活动名称，未列摄影师或图片提供方。'],
  ['ai-time.jpg', '《时代》2025 年度人物封面', '原稿图注为「AI 的建筑师们」。封面创作者与使用许可未核实。'],
];

function photoRows() {
  const articles = [
    ...NEWS.map(item => [item, '#/news/' + encodeURIComponent(item.id)]),
    ...Object.entries(ARTICLES).map(([key, item]) => [item, '#/weekly/' + encodeURIComponent(key)]),
  ];
  return photos.map(([file, title, note]) => {
    const article = articles.find(([item]) => item.img === '/' + file && !item.hidden && !item.deleted);
    const label = article
      ? `<a href="${esc(article[1])}" aria-label="${esc(title)}，查看配图原文">${esc(title)} <span aria-hidden="true">→</span></a>`
      : esc(title);
    return `<li>
      <div><h3>${label}</h3><p>${esc(note)}</p><code>${esc(file)}</code></div>
      <button type="button" data-credit="${esc(title + ' / ' + file)}" aria-label="更正${esc(title)}的图片信息">更正</button>
    </li>`;
  }).join('');
}

export default function render(page, { signal } = {}) {
  page.innerHTML = `<article class="trust credits" aria-labelledby="creditTitle">
    <header class="credits-head">
      <span lang="en" aria-hidden="true">CREDITS</span>
      <h1 id="creditTitle">来源、许可与更正</h1>
    </header>
    <div class="credits-layout">
      <aside class="credits-aside" aria-label="来源核对与反馈">
        <img src="/assets/hlgdw-logo.svg" width="1521" height="534" alt="HLGDW">
        <p>本页汇总城市摄影、往期配图、字体许可、好物使用说明及更正记录。</p>
        <p>往期配图核对日期 <time datetime="2026-12-30">2026.12.30</time></p>
        <a class="trust-action" href="#/contact" data-credit="来源、许可与更正">提交更正或授权问题 <span aria-hidden="true">→</span></a>
      </aside>
      <div class="credits-main">
        <section aria-labelledby="creditCity">
          <h2 id="creditCity">城市实景摄影</h2>
          <p>城市页、海报馆与城市分享封面共用以下照片。点摄影师姓名可打开原始发布页。单张照片的使用范围以对应许可为准。</p>
          <details><summary>查看 ${cities.length} 座城市的照片与授权</summary>
            <ul class="city-credits">${cities.map(({ slug, name, photo }) =>
              `<li><div><h3><a href="#/region/${esc(slug)}">${esc(name)}</a></h3>
                <p><a href="${esc(photo.url)}" target="_blank" rel="noopener noreferrer">${esc(photo.author)} ↗</a>
                · <a href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(photo.license)} ↗</a></p>
                <p>核对日期 ${esc(photo.verifiedAt)}</p></div>
                <button type="button" data-credit="${esc(name)}摄影" aria-label="更正${esc(name)}照片信息">更正</button></li>`).join('')}</ul>
          </details>
        </section>
        <section aria-labelledby="creditPhoto">
          <h2 id="creditPhoto">摄影与封面</h2>
          <p>下列图片的使用许可均未核实，本站不授权再分发。点图片标题可查看站内原文。若你知道摄影师或原始发布页，请在对应条目点「更正」。</p>
          <ul class="credit-photos">${photoRows()}</ul>
          <p>旧版首页轮播中的场馆和机房照片，以及节奏卡、分享海报所用的跑道和工作台配图，暂无完整的摄影署名与许可记录。转发内容时，建议分享原文链接。</p>
        </section>
        <section aria-labelledby="creditBrand">
          <h2 id="creditBrand">品牌、字体与好物</h2>
          <div class="credit-use">
            <h3>HLGDW 五色丝带</h3>
            <p>站内导航使用工作室的五色原标，卡片与海报使用透明版本。黑曜 8K 壁纸供个人桌面使用，商用、转发原文件或单独使用标志，请先联系工作室确认授权。</p>
            <a href="#/store/mark-8k">查看黑曜 8K 使用说明 →</a>
          </div>
          <div class="credit-use">
            <h3>Anton 字体</h3>
            <p>英文标题使用本地 Anton 拉丁字形。版权所有 2020 The Anton Project Authors。字体随附 SIL Open Font License 1.1，使用和再发布字体时请核对完整条款。</p>
            <a href="/anton-OFL.txt" target="_blank" rel="noopener noreferrer">阅读字体许可原文 ↗<span class="sr-only">（新窗口打开）</span></a>
          </div>
          <div class="credit-use">
            <h3>数字资源与概念图</h3>
            <p>表格、模板和手册供个人学习、训练和创作。商业使用或转发完整资源包，请先联系工作室。第三辑壁纸仅限个人设备使用，请勿商用或二次分发。具体范围以各项「来源与授权」为准。</p>
            <p>周边效果图含 AI 辅助制作的设计示意，尚未量产。本站未提供商品图的再分发许可。</p>
            <a href="#/store/wallpaper-3">查看第三辑壁纸说明 →</a>
          </div>
        </section>
        <section aria-labelledby="creditData">
          <h2 id="creditData">资料与个人数据</h2>
          <p>田径规则、赛历与模型资料的原始发布页列在对应条目中。比赛回放中的插值和决策台的个人估算，仅供对照。</p>
          <nav aria-label="资料来源"><a href="#/track-desk">田径资料台 →</a><a href="#/ai-desk">AI 动态 →</a><a href="#/standards">内容准则 →</a></nav>
          <p>训练记录留在当前浏览器。节奏卡的短句与勾选项、决策台的实测值可随导出文件带走，分享前请检查预览和文件内容。</p>
          <a href="#/privacy">查看本机保存、导出与清除范围 →</a>
        </section>
        <section aria-labelledby="creditFixes">
          <h2 id="creditFixes">更正记录</h2>
          <time datetime="2026-12-30">2026.12.30</time>
          <p>两篇田径报道的旧图注误写了男子百米与鸟巢，现已按画面改为「女子短跑起跑瞬间」和「女子标枪投掷瞬间」。</p>
          <nav aria-label="已更正的文章"><a href="#/news/chen-yujie-1106">女子短跑报道 →</a><a href="#/news/yan-ziyi-7174">标枪报道 →</a></nav>
          <p>申请更正署名、补充来源或移除作品时，请附上站内页面、原始出处与希望调整的内容。联系表单仅在你确认提交后发送。</p>
          <a href="#/contact" data-credit="内容或署名更正">前往联系表单 →</a>
        </section>
      </div>
    </div>
  </article>`;
  page.querySelector('.credits').addEventListener('click', event => {
    const button = event.target.closest('[data-credit]');
    if (!button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    openContact('意见反馈', `【${button.dataset.credit}】\n站内页面或条目：\n原始出处或依据：\n希望调整的内容：`);
  }, { signal });
}
