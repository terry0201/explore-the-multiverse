(() => {
'use strict';

const REGIONS = [
  { id: 'east_asia', name: '東亞地區', lat: 33, lon: 124, zoom: 1.95 },
  { id: 'southeast_asia', name: '東南亞地區', lat: 10, lon: 108, zoom: 1.95 },
  { id: 'europe_west', name: '西歐與北歐', lat: 53, lon: 4, zoom: 2.0 },
  { id: 'europe_south', name: '南歐與東歐', lat: 43, lon: 18, zoom: 2.0 },
  { id: 'north_america', name: '北美洲', lat: 42, lon: -102, zoom: 1.85 },
  { id: 'south_america', name: '南美洲', lat: -20, lon: -62, zoom: 1.85 },
  { id: 'oceania', name: '大洋洲', lat: -28, lon: 142, zoom: 1.9 },
  { id: 'africa_me', name: '非洲與中東', lat: 8, lon: 25, zoom: 1.85 }
];

const THEMES = {
  forest: { skyTop: '#0d2b2b', skyBottom: '#235952', mountainFar: '#123d38', mountainNear: '#0b2b26', ground: '#133022', road: '#2c3533', sceneryColor: '#34d399' },
  ocean: { skyTop: '#081b2e', skyBottom: '#1c4b6e', mountainFar: '#0f2d45', mountainNear: '#091f30', ground: '#171d24', road: '#232830', sceneryColor: '#38bdf8' },
  city: { skyTop: '#241b35', skyBottom: '#593b5e', mountainFar: '#332447', mountainNear: '#231933', ground: '#26242d', road: '#36323d', sceneryColor: '#f59e0b' },
  alpine: { skyTop: '#0f2947', skyBottom: '#3b6ea5', mountainFar: '#27476e', mountainNear: '#1a3352', ground: '#1d362c', road: '#2b323d', sceneryColor: '#e2e8f0' },
  canyon: { skyTop: '#2b1614', skyBottom: '#6b3829', mountainFar: '#47241c', mountainNear: '#2e1612', ground: '#2d1e18', road: '#382f2c', sceneryColor: '#fb923c' },
  highland: { skyTop: '#13243b', skyBottom: '#355c7d', mountainFar: '#1f3b57', mountainNear: '#162c42', ground: '#1e3528', road: '#2b303a', sceneryColor: '#2dd4bf' }
};

const FANTASY_THEMES = {
  cyberpunk: {
    style: 'fantasy',
    skyTop: '#070312',
    skyBottom: '#2a0e4a',
    mountainFar: '#160a2e',
    mountainNear: '#0d0620',
    ground: '#090614',
    road: '#141026',
    sceneryColor: '#22d3ee',
    railColor: '#f43f5e',
    stars: true,
    neonGrid: true,
    neonRails: true,
    landmark: 'skyscraper'
  },
  synthwave: {
    style: 'fantasy',
    skyTop: '#14052b',
    skyBottom: '#ff4d79',
    mountainFar: '#32104d',
    mountainNear: '#1e0836',
    ground: '#120524',
    road: '#1d1033',
    sceneryColor: '#f472b6',
    railColor: '#38bdf8',
    stars: true,
    synthSun: true,
    neonGrid: true,
    neonRails: true,
    landmark: 'skyscraper'
  },
  wormhole: {
    style: 'fantasy',
    skyTop: '#03010a',
    skyBottom: '#1e1b4b',
    mountainFar: '#110e2e',
    mountainNear: '#09071c',
    ground: '#050312',
    road: '#13112e',
    sceneryColor: '#a855f7',
    railColor: '#38bdf8',
    stars: true,
    neonGrid: true,
    neonRails: true,
    landmark: 'ring'
  },
  atlantis: {
    style: 'fantasy',
    skyTop: '#021324',
    skyBottom: '#084c61',
    mountainFar: '#063246',
    mountainNear: '#042233',
    ground: '#051d29',
    road: '#0e3142',
    sceneryColor: '#2dd4bf',
    railColor: '#38bdf8',
    neonRails: true,
    landmark: 'dome'
  },
  rainbow: {
    style: 'fantasy',
    skyTop: '#050314',
    skyBottom: '#1f1147',
    mountainFar: '#140b30',
    mountainNear: '#0c0621',
    ground: '#070414',
    road: '#1e1b38',
    sceneryColor: '#facc15',
    railColor: '#e879f9',
    stars: true,
    rainbowRoad: true,
    neonRails: true,
    landmark: 'crystal'
  },
  elven: {
    style: 'fantasy',
    skyTop: '#061a23',
    skyBottom: '#134e4a',
    mountainFar: '#0c3635',
    mountainNear: '#072425',
    ground: '#08221e',
    road: '#163532',
    sceneryColor: '#5eead4',
    railColor: '#a7f3d0',
    stars: true,
    neonRails: true,
    landmark: 'crystal'
  },
  sky_islands: {
    style: 'fantasy',
    skyTop: '#0c2d57',
    skyBottom: '#57a6c9',
    mountainFar: '#275985',
    mountainNear: '#1c446b',
    ground: '#1b3b5a',
    road: '#334155',
    sceneryColor: '#fde047',
    railColor: '#7dd3fc',
    floatingIslands: true,
    neonRails: true,
    landmark: 'crystal'
  },
  mars: {
    style: 'fantasy',
    skyTop: '#240b09',
    skyBottom: '#9a3412',
    mountainFar: '#5c1d12',
    mountainNear: '#3d130c',
    ground: '#451a0e',
    road: '#29201e',
    sceneryColor: '#fb923c',
    railColor: '#38bdf8',
    twinMoons: true,
    neonRails: true,
    landmark: 'dome'
  },
  crystal: {
    style: 'fantasy',
    skyTop: '#0f0524',
    skyBottom: '#3b0764',
    mountainFar: '#260745',
    mountainNear: '#190430',
    ground: '#120424',
    road: '#1f1235',
    sceneryColor: '#e879f9',
    railColor: '#c084fc',
    neonGrid: true,
    neonRails: true,
    landmark: 'crystal'
  },
  volcano: {
    style: 'fantasy',
    skyTop: '#140505',
    skyBottom: '#7f1d1d',
    mountainFar: '#450a0a',
    mountainNear: '#290707',
    ground: '#2b0906',
    road: '#1c1917',
    sceneryColor: '#f97316',
    railColor: '#ef4444',
    neonRails: true,
    landmark: 'lava_spire'
  }
};

// 100 global locations: [id, region, shortName, fullName, lat, lon, distKm, elevM, mode, themeKey]
const RAW_ROUTES = [
  // East Asia (14)
  ['kyoto', 'east_asia', '京都嵐山', '日本 · 京都嵐山竹林', 35.01, 135.68, 5.0, 65, '跑步機 / 飛輪', 'forest'],
  ['taroko', 'east_asia', '花蓮太魯閣', '台灣 · 花蓮太魯閣峽谷', 24.16, 121.62, 8.0, 195, '跑步機 / 飛輪', 'highland'],
  ['sunmoonlake', 'east_asia', '日月潭環湖', '台灣 · 南投日月潭自行車道', 23.86, 120.91, 15.0, 140, '飛輪 / 跑步機', 'ocean'],
  ['taipei_river', 'east_asia', '台北大稻埕', '台灣 · 台北淡水河濱', 25.06, 121.51, 10.0, 25, '跑步機 / 飛輪', 'city'],
  ['fuji', 'east_asia', '富士山河口湖', '日本 · 山梨河口湖畔', 35.51, 138.75, 12.0, 160, '跑步機 / 飛輪', 'alpine'],
  ['tokyo_palace', 'east_asia', '東京皇居外苑', '日本 · 東京皇居環跑', 35.68, 139.75, 5.0, 20, '跑步機', 'city'],
  ['hokkaido_biei', 'east_asia', '北海道美瑛', '日本 · 北海道美瑛拼布之路', 43.59, 142.46, 18.0, 240, '飛輪 / 跑步機', 'forest'],
  ['okinawa_kouri', 'east_asia', '沖繩古宇利', '日本 · 沖繩古宇利跨海大橋', 26.70, 128.02, 7.5, 45, '跑步機 / 飛輪', 'ocean'],
  ['seoul_han', 'east_asia', '首爾漢江', '韓國 · 首爾漢江公園', 37.53, 126.93, 10.0, 30, '跑步機 / 飛輪', 'city'],
  ['jeju_coast', 'east_asia', '濟州島海岸', '韓國 · 濟州島偶來小路', 33.49, 126.53, 14.0, 135, '跑步機 / 橢圓機', 'ocean'],
  ['guilin', 'east_asia', '桂林灕江', '中國 · 桂林灕江山水步道', 25.27, 110.29, 11.0, 90, '跑步機 / 飛輪', 'highland'],
  ['hangzhou_west', 'east_asia', '杭州西湖', '中國 · 杭州西湖蘇堤', 30.25, 120.14, 9.0, 35, '跑步機', 'forest'],
  ['hk_dragonsback', 'east_asia', '香港龍脊', '香港 · 港島龍脊山徑', 22.23, 114.24, 8.5, 280, '跑步機 / 橢圓機', 'ocean'],
  ['ulaanbaatar', 'east_asia', '蒙古草原', '蒙古 · 特勒吉國家公園', 47.92, 107.45, 16.0, 310, '飛輪 / 橢圓機', 'highland'],

  // Southeast Asia (12)
  ['singapore_marina', 'southeast_asia', '新加坡濱海灣', '新加坡 · 濱海灣花園夜跑', 1.28, 103.86, 6.0, 15, '跑步機', 'city'],
  ['bali_ubud', 'southeast_asia', '峇里島烏布', '印尼 · 峇里島烏布梯田', -8.51, 115.26, 8.0, 120, '跑步機 / 橢圓機', 'forest'],
  ['bangkok_lumpini', 'southeast_asia', '曼谷倫披尼', '泰國 · 曼谷倫披尼公園', 13.73, 100.54, 5.0, 10, '跑步機', 'city'],
  ['chiangmai', 'southeast_asia', '清邁素貼山', '泰國 · 清邁素貼山林道', 18.80, 98.92, 12.0, 410, '爬坡飛輪', 'forest'],
  ['angkor', 'southeast_asia', '吳哥窟古道', '柬埔寨 · 暹粒吳哥窟遺址', 13.41, 103.87, 10.0, 30, '跑步機 / 飛輪', 'forest'],
  ['halong', 'southeast_asia', '下龍灣海岸', '越南 · 下龍灣海濱大道', 20.95, 107.08, 9.0, 40, '跑步機 / 飛輪', 'ocean'],
  ['dalat', 'southeast_asia', '大叻松林', '越南 · 大叻高原松林', 11.94, 108.45, 13.0, 260, '飛輪 / 跑步機', 'forest'],
  ['penang', 'southeast_asia', '檳城喬治市', '馬來西亞 · 檳城海濱古城', 5.41, 100.33, 7.0, 25, '跑步機', 'city'],
  ['kinabalu', 'southeast_asia', '沙巴神山', '馬來西亞 · 亞庇神山公園', 6.01, 116.54, 11.0, 480, '爬坡飛輪 / 橢圓機', 'alpine'],
  ['boracay', 'southeast_asia', '長灘島白沙灘', '菲律賓 · 長灘島海岸線', 11.97, 121.92, 5.5, 10, '跑步機', 'ocean'],
  ['bagan', 'southeast_asia', '蒲甘佛塔平原', '緬甸 · 蒲甘日出平原', 21.17, 94.86, 14.0, 55, '飛輪 / 跑步機', 'canyon'],
  ['luangprabang', 'southeast_asia', '龍坡邦湄公河', '寮國 · 龍坡邦河畔', 19.89, 102.13, 8.0, 70, '跑步機', 'highland'],

  // West & North Europe (14)
  ['scotland', 'europe_west', '蘇格蘭高地', '蘇格蘭 · 高地尼斯湖畔', 57.32, -4.42, 10.0, 185, '跑步機 / 飛輪 / 橢圓機', 'highland'],
  ['iceland', 'europe_west', '冰島南岸', '冰島 · 南岸黑沙灘公路', 63.42, -19.01, 15.0, 240, '飛輪 / 跑步機', 'ocean'],
  ['london_thames', 'europe_west', '倫敦泰晤士河', '英國 · 倫敦泰晤士河畔', 51.50, -0.12, 10.0, 25, '跑步機', 'city'],
  ['paris_seine', 'europe_west', '巴黎塞納河', '法國 · 巴黎塞納河左岸', 48.86, 2.35, 8.0, 30, '跑步機 / 飛輪', 'city'],
  ['alpe_dhuez', 'europe_west', '阿爾普迪埃', '法國 · 環法21彎爬坡', 45.09, 6.07, 14.0, 1120, '爬坡飛輪', 'alpine'],
  ['swiss', 'europe_west', '阿爾卑斯', '瑞士 · 格林德瓦山谷', 46.62, 8.04, 12.0, 520, '爬坡飛輪 / 跑步機', 'alpine'],
  ['zermatt', 'europe_west', '策馬特馬特洪', '瑞士 · 策馬特雪山步道', 46.02, 7.75, 11.0, 430, '跑步機 / 橢圓機', 'alpine'],
  ['amsterdam', 'europe_west', '阿姆斯特丹運河', '荷蘭 · 阿姆斯特丹單車道', 52.37, 4.90, 12.0, 10, '飛輪 / 跑步機', 'city'],
  ['lofoten', 'europe_west', '羅弗敦群島', '挪威 · 北極圈羅弗敦公路', 68.21, 13.88, 16.0, 210, '飛輪 / 跑步機', 'ocean'],
  ['bergen', 'europe_west', '卑爾根峽灣', '挪威 · 西岸峽灣公路', 60.39, 5.32, 13.0, 290, '飛輪 / 橢圓機', 'highland'],
  ['stockholm', 'europe_west', '斯德哥爾摩群島', '瑞典 · 斯德哥爾摩水岸', 59.33, 18.07, 9.5, 45, '跑步機', 'city'],
  ['copenhagen', 'europe_west', '哥本哈根港灣', '丹麥 · 哥本哈根新港單車道', 55.68, 12.57, 8.0, 15, '飛輪 / 跑步機', 'city'],
  ['ireland_moher', 'europe_west', '愛爾蘭莫赫斷崖', '愛爾蘭 · 大西洋莫赫懸崖', 52.97, -9.43, 11.0, 220, '跑步機 / 橢圓機', 'highland'],
  ['berlin_tier', 'europe_west', '柏林蒂爾加滕', '德國 · 柏林勝利紀念柱大道', 52.51, 13.35, 10.0, 20, '跑步機 / 飛輪', 'city'],

  // South & East Europe (12)
  ['prague', 'europe_south', '布拉格古城', '捷克 · 布拉格古城馬拉松', 50.08, 14.44, 42.2, 210, '跑步機 / 飛輪', 'city'],
  ['dolomites', 'europe_south', '多洛米蒂山脈', '義大利 · 多洛米蒂白雲石山', 46.54, 11.85, 18.0, 740, '爬坡飛輪', 'alpine'],
  ['tuscany', 'europe_south', '托斯卡納丘陵', '義大利 · 托斯卡納絲柏之路', 43.32, 11.33, 15.0, 310, '飛輪 / 跑步機', 'forest'],
  ['rome_tiber', 'europe_south', '羅馬台伯河', '義大利 · 羅馬鬥獸場古道', 41.89, 12.49, 7.5, 55, '跑步機', 'city'],
  ['barcelona', 'europe_south', '巴塞隆納海岸', '西班牙 · 巴塞隆納濱海大道', 41.38, 2.17, 9.0, 25, '跑步機 / 飛輪', 'ocean'],
  ['granada', 'europe_south', '格拉納達山路', '西班牙 · 內華達山脈公路', 37.18, -3.60, 14.0, 580, '爬坡飛輪', 'canyon'],
  ['lisbon', 'europe_south', '里斯本太加斯河', '葡萄牙 · 里斯本貝倫塔河畔', 38.72, -9.14, 8.5, 65, '跑步機 / 飛輪', 'ocean'],
  ['santorini', 'europe_south', '聖托里尼懸崖', '希臘 · 聖托里尼藍頂步道', 36.42, 25.43, 6.5, 190, '跑步機 / 橢圓機', 'ocean'],
  ['athens', 'europe_south', '雅典衛城', '希臘 · 雅典馬拉松經典賽道', 37.98, 23.73, 21.1, 180, '跑步機', 'city'],
  ['dubrovnik', 'europe_south', '杜布羅夫尼克', '克羅埃西亞 · 亞得里亞海城牆', 42.65, 18.09, 7.0, 95, '跑步機 / 橢圓機', 'ocean'],
  ['vienna', 'europe_south', '維也納多瑙河', '奧地利 · 維也納多瑙河島', 48.21, 16.37, 12.0, 30, '飛輪 / 跑步機', 'city'],
  ['budapest', 'europe_south', '布達佩斯鍊橋', '匈牙利 · 多瑙河夜景賽道', 47.50, 19.04, 10.0, 40, '跑步機', 'city'],

  // North America (14)
  ['yosemite', 'north_america', '優勝美地', '美國 · 優勝美地花崗岩谷地', 37.87, -119.54, 12.0, 310, '跑步機 / 飛輪', 'forest'],
  ['banff', 'north_america', '班夫國家公園', '加拿大 · 洛磯山脈班夫公路', 51.18, -115.57, 18.0, 420, '飛輪 / 跑步機', 'alpine'],
  ['nyc_central', 'north_america', '紐約中央公園', '美國 · 紐約中央公園環道', 40.78, -73.97, 10.0, 60, '跑步機', 'city'],
  ['sf_goldengate', 'north_america', '舊金山金門大橋', '美國 · 金門大橋海灣路線', 37.82, -122.48, 11.0, 150, '跑步機 / 飛輪', 'ocean'],
  ['grand_canyon', 'north_america', '大峽谷南緣', '美國 · 亞利桑那大峽谷步道', 36.05, -112.14, 13.0, 390, '跑步機 / 橢圓機', 'canyon'],
  ['chicago_lake', 'north_america', '芝加哥密西根湖', '美國 · 芝加哥湖濱跑道', 41.88, -87.62, 16.0, 20, '跑步機 / 飛輪', 'ocean'],
  ['miami_beach', 'north_america', '邁阿密海灘', '美國 · 邁阿密棕櫚海岸', 25.79, -80.13, 8.0, 10, '跑步機', 'ocean'],
  ['boston_charles', 'north_america', '波士頓查爾斯河', '美國 · 波士頓馬拉松終點線', 42.35, -71.08, 21.1, 140, '跑步機', 'city'],
  ['hawaii_maui', 'north_america', '夏威夷哈納公路', '美國 · 茂宜島海岸雨林', 20.76, -155.99, 15.0, 270, '飛輪 / 跑步機', 'forest'],
  ['alaska_denali', 'north_america', '阿拉斯加丹奈利', '美國 · 丹奈利雪原公路', 63.11, -151.19, 20.0, 460, '飛輪 / 橢圓機', 'alpine'],
  ['vancouver_stanley', 'north_america', '溫哥華史丹利', '加拿大 · 史丹利公園海堤', 49.30, -123.14, 9.0, 25, '跑步機 / 飛輪', 'forest'],
  ['whistler', 'north_america', '惠斯勒海天公路', '加拿大 · 惠斯勒高山單車道', 50.12, -122.95, 16.0, 510, '爬坡飛輪', 'alpine'],
  ['cancun', 'north_america', '坎昆加勒比海', '墨西哥 · 坎昆珊瑚礁海岸', 21.16, -86.85, 8.5, 15, '跑步機', 'ocean'],
  ['mexico_chapultepec', 'north_america', '墨西哥城森林', '墨西哥 · 查普爾特佩克公園', 19.42, -99.18, 7.0, 40, '跑步機', 'city'],

  // South America (12)
  ['patagonia', 'south_america', '巴塔哥尼亞', '智利 · 百內國家公園冰川', -50.94, -73.41, 16.0, 480, '跑步機 / 橢圓機', 'alpine'],
  ['atacama', 'south_america', '阿塔卡馬沙漠', '智利 · 月亮谷紅岩公路', -22.91, -68.20, 14.0, 320, '飛輪', 'canyon'],
  ['rio_copacabana', 'south_america', '里約柯帕卡巴納', '巴西 · 里約海濱大道', -22.97, -43.18, 8.0, 15, '跑步機', 'ocean'],
  ['iguazu', 'south_america', '伊瓜蘇瀑布', '巴西 · 伊瓜蘇雨林步道', -25.69, -54.44, 7.5, 95, '跑步機 / 橢圓機', 'forest'],
  ['cusco_sacred', 'south_america', '秘魯聖谷', '秘魯 · 庫斯科安地斯古道', -13.33, -72.08, 12.0, 540, '爬坡飛輪 / 橢圓機', 'canyon'],
  ['lima_miraflores', 'south_america', '利馬海崖', '秘魯 · 利馬太平洋濱海崖', -12.12, -77.04, 9.0, 45, '跑步機', 'ocean'],
  ['buenos_aires', 'south_america', '布宜諾斯艾利斯', '阿根廷 · 巴勒莫湖畔公園', -34.57, -58.42, 10.0, 15, '跑步機 / 飛輪', 'city'],
  ['bariloche', 'south_america', '巴里洛切七湖', '阿根廷 · 安地斯山七湖公路', -41.13, -71.31, 18.0, 380, '飛輪', 'alpine'],
  ['ushuaia', 'south_america', '世界盡頭烏斯懷亞', '阿根廷 · 火地島海岸公路', -54.80, -68.30, 11.0, 190, '跑步機 / 飛輪', 'ocean'],
  ['galapagos', 'south_america', '加拉巴哥群島', '厄瓜多 · 聖克魯斯火山島', -0.74, -90.31, 9.0, 110, '跑步機 / 飛輪', 'ocean'],
  ['cartagena', 'south_america', '卡塔赫納古城', '哥倫比亞 · 加勒比海城牆', 10.42, -75.55, 6.5, 15, '跑步機', 'city'],
  ['uyuni', 'south_america', '烏尤尼鹽沼', '玻利維亞 · 天空之鏡高原線', -20.13, -67.49, 15.0, 20, '飛輪 / 跑步機', 'ocean'],

  // Oceania (11)
  ['sydney_harbour', 'oceania', '雪梨港灣大橋', '澳洲 · 雪梨歌劇院海港', -33.86, 151.21, 9.0, 60, '跑步機', 'city'],
  ['great_ocean', 'oceania', '大洋路十二門徒', '澳洲 · 維多利亞大洋路', -38.66, 143.10, 20.0, 280, '飛輪 / 跑步機', 'ocean'],
  ['melbourne_yarra', 'oceania', '墨爾本亞拉河', '澳洲 · 墨爾本皇家植物園', -37.83, 144.98, 8.0, 35, '跑步機', 'forest'],
  ['uluru', 'oceania', '烏魯魯紅岩', '澳洲 · 北領地烏魯魯環道', -25.34, 131.04, 10.6, 45, '跑步機 / 橢圓機', 'canyon'],
  ['gold_coast', 'oceania', '黃金海岸衝浪灘', '澳洲 · 昆士蘭海岸馬拉松', -28.00, 153.43, 21.1, 25, '跑步機 / 飛輪', 'ocean'],
  ['tasmania', 'oceania', '塔斯馬尼亞搖籃山', '澳洲 · 搖籃山冰川湖道', -41.64, 145.94, 12.0, 360, '跑步機 / 橢圓機', 'highland'],
  ['queenstown', 'oceania', '皇后鎮瓦卡蒂普', '紐西蘭 · 皇后鎮湖畔公路', -45.03, 168.66, 14.0, 240, '飛輪 / 跑步機', 'alpine'],
  ['milford', 'oceania', '米爾福德峽灣', '紐西蘭 · 南島峽灣雨林路', -44.67, 167.93, 13.0, 310, '跑步機 / 飛輪', 'highland'],
  ['auckland', 'oceania', '奧克蘭海港', '紐西蘭 · 奧克蘭火山灣道', -36.84, 174.76, 10.0, 110, '跑步機', 'ocean'],
  ['rotorua', 'oceania', '羅托魯瓦紅木林', '紐西蘭 · 地熱紅木森林', -38.15, 176.27, 8.5, 95, '跑步機 / 橢圓機', 'forest'],
  ['fiji_coral', 'oceania', '斐濟珊瑚海岸', '斐濟 · 南太平洋棕櫚公路', -18.18, 177.65, 7.0, 30, '跑步機 / 飛輪', 'ocean'],

  // Africa & Middle East (11)
  ['capetown', 'africa_me', '開普敦查普曼峰', '南非 · 開普敦大西洋懸崖', -34.08, 18.36, 14.0, 320, '飛輪 / 跑步機', 'ocean'],
  ['kruger', 'africa_me', '克魯格草原', '南非 · 稀樹草原日出路線', -24.01, 31.49, 12.0, 110, '跑步機 / 橢圓機', 'canyon'],
  ['serengeti', 'africa_me', '塞倫蓋蒂大草原', '坦尚尼亞 · 東非草原公路', -2.33, 34.83, 15.0, 160, '飛輪 / 跑步機', 'canyon'],
  ['kilimanjaro', 'africa_me', '吉力馬札羅山麓', '坦尚尼亞 · 非洲屋脊坡道', -3.07, 37.35, 14.0, 680, '爬坡飛輪', 'alpine'],
  ['marrakech', 'africa_me', '馬拉喀什棕櫚園', '摩洛哥 · 阿特拉斯山腳路線', 31.63, -7.98, 10.0, 140, '跑步機 / 飛輪', 'canyon'],
  ['cairo_giza', 'africa_me', '吉薩金字塔群', '埃及 · 開羅金字塔高原線', 29.98, 31.13, 8.0, 75, '跑步機', 'canyon'],
  ['victoria_falls', 'africa_me', '維多利亞大瀑布', '辛巴威 · 尚比西河峽谷', -17.92, 25.86, 7.5, 120, '跑步機 / 橢圓機', 'forest'],
  ['petra', 'africa_me', '佩特拉玫瑰峽谷', '約旦 · 佩特拉蛇道古蹟', 30.33, 35.44, 9.5, 230, '跑步機 / 橢圓機', 'canyon'],
  ['dubai_marina', 'africa_me', '杜拜濱海大道', '阿聯酋 · 杜拜朱美拉海岸', 25.08, 55.14, 10.0, 15, '跑步機 / 飛輪', 'city'],
  ['oman_jebel', 'africa_me', '阿曼太陽山', '阿曼 · 傑貝勒阿赫達爾山路', 23.07, 57.66, 15.0, 610, '爬坡飛輪', 'canyon'],
  ['mauritius', 'africa_me', '模里西斯藍灣', '模里西斯 · 印度洋海岸公路', -20.44, 57.71, 11.0, 40, '飛輪 / 跑步機', 'ocean']
];

const YOUTUBE_VIDEOS = {
  // East Asia (3)
  kyoto: { id: 'DlPj8NBdd2g', start: 100 },
  taipei_river: { id: 'gsTZCe0dCwM', start: 10 },
  tokyo_palace: { id: 'vI_rZz82LfM', start: 35 },

  // Southeast Asia (1)
  singapore_marina: { id: '-y3Kr84e24o', start: 30 },

  // West & North Europe (6)
  scotland: { id: 'S-hU54sEnII', start: 0 },
  iceland: { id: 'BGYy9kcrDWc', start: 40 },
  london_thames: { id: 'NzPuQ3lu0Lc', start: 45 },
  paris_seine: { id: 'qYD68Zvw8UE', start: 40 },
  alpe_dhuez: { id: 'XlwjMjyU410', start: 0 },
  swiss: { id: 'wP3yb0RcHGg', start: 0 },

  // South & East Europe (2)
  prague: { id: 'T9qlT0jkyoA', start: 12 },
  dolomites: { id: 'doJOvGK2WwA', start: 0 },

  // North America (5)
  yosemite: { id: '2Qb4V0H4aqE', start: 0 },
  banff: { id: '6tGVRxdtFLQ', start: 0 },
  nyc_central: { id: 'iPd7bxYkjyc', start: 0 },
  sf_goldengate: { id: 'xjToVQRFjGQ', start: 60 },
  vancouver_stanley: { id: 'nSrQZaCpMik', start: 0 },

  // South America (1)
  rio_copacabana: { id: '6pI8poWDWKY', start: 25 },

  // Oceania (3)
  sydney_harbour: { id: 'OgXqHRHN6e0', start: 22 },
  tasmania: { id: 'gq8frsuFMCc', start: 65 },
  queenstown: { id: 'DckOgxVNnMI', start: 40 },

  // Africa & Middle East (1)
  capetown: { id: '7fhf8tE1-z8', start: 50 }
};

const EARTH_ROUTES = RAW_ROUTES.map(([id, region, shortName, name, lat, lon, distanceKm, elevationM, mode, themeKey]) => {
  const yt = YOUTUBE_VIDEOS[id] || null;
  return {
    id,
    region,
    isMultiverse: false,
    shortName,
    name,
    lat,
    lon,
    distanceKm,
    elevationM,
    mode,
    youtubeId: yt ? yt.id : null,
    youtubeStart: yt ? yt.start : 0,
    desc: `${name} 專屬實景賽道（${distanceKm.toFixed(1)} km · 總爬升 ${elevationM} m），${yt ? '支援 YouTube 連續第一人稱實景影片變速播放。' : '畫面流速隨器材速度即時同步。'}`,
    theme: THEMES[themeKey]
  };
});

// 12 Multiverse virtual / fantasy tracks: [id, shortName, fullName, vortexAngle, vortexRing, distKm, elevM, mode, themeKey, youtubeId, youtubeStart, summaryDesc]
const RAW_MULTIVERSE_ROUTES = [
  ['mv_cyber_city', '賽博夜城', '多元宇宙 · 賽博夜城霓虹大道', 0, 0.52, 12.0, 85, '飛輪 / 跑步機', 'cyberpunk', '3xvnnlxZBak', 20, '穿梭於高聳全息廣告與霓虹雨夜摩天樓之間的第一人稱未來都市大道。'],
  ['mv_synthwave_hwy', '合成波星際公路', '多元宇宙 · 合成波落日星際公路', 30, 0.80, 15.0, 40, '飛輪 / 跑步機', 'synthwave', 'NnpsaiXB_4k', 5, '馳騁於紫紅落日與復古未來電網交織的無盡星際高速公路。'],
  ['mv_wormhole_core', '曲速蟲洞隧道', '多元宇宙 · 超空間曲速蟲洞隧道', 60, 0.36, 20.0, 0, '飛輪 / 跑步機 / 橢圓機', 'wormhole', 'GquG6Gbqq4s', 5, '直接衝入扭曲時空的超空間引力隧道，感受星雲光束高速掠過的極致推進感。'],
  ['mv_atlantis', '深海亞特蘭提斯', '多元宇宙 · 失落亞特蘭提斯深海城', 90, 0.68, 8.5, 160, '跑步機 / 飛輪', 'atlantis', 'MxrIH-z4j1A', 20, '潛入發光珊瑚與遠古海底神殿穹頂環繞的深海透明軌道。'],
  ['mv_intergalactic', '星際銀河軌道', '多元宇宙 · 星際銀河雲霄軌道', 120, 0.86, 14.0, 420, '爬坡飛輪 / 跑步機', 'rainbow', 'ZmR4zhOI6Xc', 20, '沿著懸浮於行星環與小行星帶之間的星際軌道高速飛行。'],
  ['mv_quantum_grid', '量子矩陣長廊', '多元宇宙 · 量子藍光矩陣長廊', 150, 0.46, 10.0, 30, '跑步機 / 飛輪', 'cyberpunk', 'ChYeu9SMpfE', 5, '深入由電光藍幾何能量環構成的虛擬數位核心長廊。'],
  ['mv_elven_forest', '精靈秘林古道', '多元宇宙 · 幻境精靈秘林古道', 180, 0.74, 7.0, 110, '跑步機 / 橢圓機', 'elven', 'KOXcqikR6Jo', 25, '漫步於次世代光影渲染的迷霧巨木與奇幻森林秘境小徑。'],
  ['mv_rainbow_bridge', '彩虹星光大橋', '多元宇宙 · 彩虹星光天際大橋', 210, 0.54, 9.0, 210, '跑步機 / 飛輪', 'rainbow', null, 0, '踏上橫跨星雲夜空的七彩流光天橋，兩側懸浮星辰水晶隨步伐掠過。'],
  ['mv_floating_islands', '天空浮島雲海', '多元宇宙 · 天空浮島雲海吊橋', 240, 0.84, 11.5, 540, '爬坡飛輪 / 橢圓機', 'sky_islands', null, 0, '在漂浮於萬呎雲海之上的空島遺跡與符文天橋間迎風攀升。'],
  ['mv_mars_colony', '火星赤紅峽谷', '多元宇宙 · 火星奧林帕斯赤紅峽谷', 270, 0.40, 16.0, 680, '爬坡飛輪 / 跑步機', 'mars', null, 0, '在雙衛星照耀下的火星赤紅峽谷與生態穹頂基地之間展開外星耐力挑戰。'],
  ['mv_crystal_cavern', '地心紫晶洞窟', '多元宇宙 · 地心紫晶螢光洞窟', 300, 0.70, 6.5, 175, '跑步機 / 橢圓機', 'crystal', null, 0, '深入地心巨大的紫水晶簇與螢光礦脈隧道，體驗奇幻地下世界。'],
  ['mv_dragon_volcano', '熔岩龍脊山道', '多元宇宙 · 熔岩龍脊烈焰山道', 330, 0.88, 13.5, 890, '爬坡飛輪', 'volcano', null, 0, '沿著黑曜石巨龍脊背般的火山熔岩裂谷全力衝刺，挑戰極限高爬升坡段。'],
  ['mv_qingming', '清明上河圖', '多元宇宙 · 走入畫中世界《清明上河圖》', 345, 0.70, 8.0, 20, '跑步機 / 飛輪', 'elven', 'CtNU7fqDNzg', 5, '走進北宋汴京的汴河兩岸，以第一人稱視角漫步虹橋、市集與繁華街市的千年畫卷。']
];

const MULTIVERSE_ROUTES = RAW_MULTIVERSE_ROUTES.map(
  ([id, shortName, name, vortexAngle, vortexRing, distanceKm, elevationM, mode, themeKey, youtubeId, youtubeStart, summaryDesc]) => ({
    id,
    region: 'multiverse',
    isMultiverse: true,
    shortName,
    name,
    lat: 0,
    lon: 0,
    vortexAngle,
    vortexRing,
    distanceKm,
    elevationM,
    mode,
    youtubeId,
    youtubeStart,
    desc: `${summaryDesc}（${distanceKm.toFixed(1)} km · 總爬升 ${elevationM} m，${youtubeId ? '支援 YouTube 第一人稱虛擬實景變速播放。' : '幻想動態景色流速隨運動速度即時同步。'}）`,
    theme: FANTASY_THEMES[themeKey]
  })
);

window.REGIONS = REGIONS;
window.EARTH_ROUTES = EARTH_ROUTES;
window.MULTIVERSE_ROUTES = MULTIVERSE_ROUTES;
window.ROUTES = [...EARTH_ROUTES, ...MULTIVERSE_ROUTES];
})();
