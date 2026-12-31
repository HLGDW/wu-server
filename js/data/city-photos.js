// 城市页、创作台与静态分享页共用的实景摄影目录。
// 站内图片是保留原构图的创作源片与首屏裁切版，仅作内容配图及有独立版式的作品素材。
// 作者和许可归属原页，单独列出另取自公共领域转载页的两份压缩副本。
const licenses = {
  pexels: ['Pexels License', 'https://www.pexels.com/license/'],
  unsplash: ['Unsplash License', 'https://unsplash.com/license'],
  cc0: ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/']
};

function photo(slug, width, height, title, alt, author, rights, url, via) {
  const base = 'assets/cities/' + slug;
  const src = base + '.webp';
  const thumb = base + '-sm.webp';
  const hero = base + '-md.webp';
  const [license, licenseUrl] = licenses[rights];
  return Object.freeze({
    title, alt, author, url, source: url, license, licenseUrl, verifiedAt: '2026-12-31',
    ...(via && { via }), src, thumb, hero, width, height,
    srcset: thumb + ' 480w, ' + hero + ' 1200w'
  });
}

export const cityPhotos = Object.freeze({
  hefei: photo('hefei', 1920, 1080, '合肥上空', '从高处看合肥的街区与穿过楼群的长路',
    'Joanie xie', 'pexels', 'https://www.pexels.com/photo/aerial-view-of-hefei-city-skyline-in-daylight-30607308/'),
  fuyang: photo('fuyang', 1600, 1200, '阜阳西湖', '柳枝下的阜阳西湖，芦苇与石桥横过水面',
    'Huihermit', 'cc0', 'https://commons.wikimedia.org/wiki/File:Anhui_Fuyang_West_Lake.jpeg',
    'https://www.hetuzhi.com/gonglue/anhui/%E9%98%9C%E9%98%B3%E5%B8%82/'),
  shanghai: photo('shanghai', 1440, 1800, '外滩光影', '从上海外滩望向陆家嘴，金色天光倒映在江上',
    'Ismail Merad', 'unsplash', 'https://unsplash.com/photos/city-skyline-across-body-of-water-during-daytime-_3IJsvJkA2E'),
  beijing: photo('beijing', 1920, 1080, '北京故宫', '北京故宫金色屋顶与白色石栏，背景是蓝天和流云',
    '__ drz __', 'unsplash', 'https://unsplash.com/photos/empty-brown-and-white-building-during-daytime-wXyf-U8HqiI'),
  guangzhou: photo('guangzhou', 1920, 1282, '猎德大桥', '暮色下的广州猎德大桥与沿江亮灯的楼宇',
    'Wally Yang', 'unsplash', 'https://unsplash.com/photos/city-skyline-during-night-time-8HzjyDDgbJg'),
  shenzhen: photo('shenzhen', 1920, 618, '隔湾望福田', '从深圳湾公园望向夜色中的福田天际线',
    'Cai Fang', 'unsplash', 'https://unsplash.com/photos/a-city-skyline-at-night-with-the-lights-on-JrLvUhwywQ4'),
  hangzhou: photo('hangzhou', 1920, 1281, '钱江新城', '从钱江世纪公园望向杭州钱江新城的灯影',
    'SHAN LU', 'unsplash', 'https://unsplash.com/photos/city-skyline-during-night-time-xdPIDeZYYYU'),
  chengdu: photo('chengdu', 1600, 1203, '安顺廊桥', '成都安顺廊桥的金色拱门倒映在锦江上',
    'Travel Coffee Book', 'cc0', 'https://commons.wikimedia.org/wiki/File:Anshun_Bridge_at_night.jpg',
    'https://www.hetuzhi.com/gonglue/sichuan/%E6%88%90%E9%83%BD%E5%B8%82/'),
  tokyo: photo('tokyo', 1440, 2159, '东京塔', '日落时分，红白相间的东京塔从密集的楼群中升起',
    'Diego Padilla', 'unsplash', 'https://unsplash.com/photos/tokyo-tower-in-tokyo-urban-skyline-ExuxwWB6hfY'),
  london: photo('london', 1920, 1280, '伦敦塔桥', '暮色中的伦敦塔桥横跨泰晤士河',
    'Jack White', 'unsplash', 'https://unsplash.com/photos/tower-bridge-in-london-at-dusk-eb4f7uqeb3U'),
  berlin: photo('berlin', 1440, 2160, '柏林电视塔', '栏杆外的柏林电视塔与暮色中的城市剪影',
    'Morgane Le Breton', 'unsplash', 'https://unsplash.com/photos/silhouette-of-city-buildings-during-sunset-swdd7fV5FoY'),
  eugene: photo('eugene', 1440, 2160, '尤金的秋天', '俄勒冈州尤金，一名骑行者从秋日逆光中经过',
    'Tim Mossholder', 'unsplash', 'https://unsplash.com/photos/a-man-riding-a-bike-down-a-street-next-to-a-lush-green-field-NWdyBqvuo8w')
});