import { draw } from './layout.js';
import { formats } from './catalog.js';
import { large, validDesign } from './model.js';
import { seal,types } from './export.js';

self.onmessage = async ({data:{d,logo,photo,mime}}) => {
  let out, strip;
  try {
    if (!validDesign(d) || !large.includes(d.size) || !Object.values(types).includes(mime)) throw new Error('无效的离屏任务');
    const [w,h] = formats[d.size];
    const font = new FontFace('Anton','url("/assets/anton-latin.woff2")');
    self.fonts.add(await font.load());
    out = new OffscreenCanvas(w,h);
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('设备不支持离屏画布');
    ctx.fillStyle='#fff';
    ctx.fillRect(w-64,h-64,64,64);
    if (!ctx.getImageData(w-1,h-1,1,1).data[3]) throw new Error('大画幅内存检测未通过');
    if (d.size==='wall-8k') {
      strip = new OffscreenCanvas(w,720);
      for (let y=0; y<h; y+=strip.height) {
        draw(strip,d,{logo,photo},{width:w,height:h,y});
        ctx.drawImage(strip,0,y);
      }
      strip.width = strip.height = 0;
    } else draw(out,d,{logo,photo});
    const blob = await out.convertToBlob({type:mime,quality:.94});
    out.width = out.height = 0;
    await seal(blob,mime,w,h);
    self.postMessage({blob});
  } catch {
    self.postMessage({error:'此设备暂时无法完成大画幅导出，请改用较小尺寸'});
  } finally {
    logo?.close(); photo?.close();
    if (out) out.width = out.height = 0;
    if (strip) strip.width = strip.height = 0;
  }
};
