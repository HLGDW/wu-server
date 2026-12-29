import { openContact } from './contact.js';

const methods = {
  wechat: { label: '微信', src: '/assets/qr-wechat-clean.png' },
  alipay: { label: '支付宝', src: '/assets/qr-alipay-clean.png' },
};

export default function render(page, { signal }) {
  page.innerHTML = `
    <section class="sponsor-layout" aria-labelledby="sponsorTitle">
      <header class="contact-intro">
        <h1 id="sponsorTitle">赞助与合作</h1>
        <p>每一份支持，都会用在域名、云节点维护、工具订阅和每周的实测内容上。</p>
      </header>
      <section class="contact-sheet sponsor-support" aria-labelledby="supportTitle">
        <h2 id="supportTitle">支持工作室</h2>
        <div id="qrSwitch">
          <div class="seg" role="group" aria-label="赞赏方式">
            <button type="button" data-q="wechat" aria-pressed="true">微信赞赏</button>
            <button type="button" data-q="alipay" aria-pressed="false">支付宝</button>
          </div>
          <div class="sponsor-code">
            <img id="qrImg" src="${methods.wechat.src}" width="600" height="600"
                 alt="微信赞赏二维码" loading="lazy" decoding="async">
            <button type="button" class="btn ghost" id="qrRetry" hidden>重新加载</button>
          </div>
          <p id="qrHint" role="status" aria-atomic="true">微信扫一扫 · 金额随意，感谢同行</p>
          <a id="qrSave" class="btn ghost" href="${methods.wechat.src}" download>保存当前二维码</a>
        </div>
      </section>
      <section class="sponsor-partner" aria-labelledby="partnerTitle">
        <h2 id="partnerTitle">赞助与商业合作</h2>
        <ul>
          <li>每周发布专栏赞助</li>
          <li>AI 工具深度实测合作</li>
          <li>联名共创与定制开发</li>
        </ul>
        <p>合作内容同样坚持亲测，只推荐真正好用的产品。</p>
        <button class="btn primary" id="partnerGo" type="button">发起合作洽谈</button>
      </section>
    </section>`;

  const buttons = page.querySelectorAll('#qrSwitch [data-q]');
  const image = page.querySelector('#qrImg');
  const save = page.querySelector('#qrSave');
  const hint = page.querySelector('#qrHint');
  const retry = page.querySelector('#qrRetry');
  const box = image.parentElement;
  let selected = 'wechat';

  function update() {
    const { label } = methods[selected];
    const failed = image.complete && !image.naturalWidth;
    box.setAttribute('aria-busy', String(!image.complete));
    retry.hidden = !failed;
    image.hidden = failed;
    hint.textContent = failed
      ? `${label}二维码暂时无法加载，请重试。`
      : `${label}扫一扫 · 金额随意，感谢同行`;
  }

  function choose(method) {
    if (!Object.hasOwn(methods, method)) return;
    selected = method;
    const { label, src } = methods[method];
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.q === method)));
    image.alt = label + '赞赏二维码';
    image.hidden = false;
    image.src = src;
    save.setAttribute('href', src);
    update();
  }

  image.addEventListener('load', update, { signal });
  image.addEventListener('error', update, { signal });
  buttons.forEach(button => button.addEventListener('click', () => choose(button.dataset.q), { signal }));
  retry.addEventListener('click', () => {
    page.querySelector('[data-q][aria-pressed="true"]').focus();
    choose(selected);
  }, { signal });
  page.querySelector('#partnerGo').addEventListener('click', () => {
    openContact('商业合作', '品牌赞助与商业合作洽谈：');
  }, { signal });
  update();
}
