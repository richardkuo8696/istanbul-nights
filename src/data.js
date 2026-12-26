// 《伊斯坦堡：千燈市集》的地圖、貨物、客人、工具與數值。全部原創。
export const MIN = 2, MAX = 6;

export const GOODS = {
  coffee: { name: '咖啡', unit: '袋', base: 3, color: '#a8643c' },
  tile: { name: '花磚', unit: '疊', base: 4, color: '#2f86c8' },
  rose: { name: '玫瑰露', unit: '瓶', base: 5, color: '#e8587c' },
  rug: { name: '地毯', unit: '捲', base: 6, color: '#c8402c' },
};
export const GOOD_IDS = Object.keys(GOODS);

/** x 往東、z 往南。kind 決定到了以後能做什麼。 */
export const PLACES = {
  bazaar: { name: '大市集', kind: 'sell', x: -13, z: 9, line: '把貨賣掉換錢' },
  lamps: { name: '燈匠街', kind: 'shop', x: -25, z: 3, line: '幫店裡添工具，點亮一盞燈' },
  port: { name: '海港', kind: 'source', good: 'coffee', x: -5, z: 1.5, line: '船上卸下一袋袋咖啡' },
  palace: { name: '宮門', kind: 'palace', x: 2, z: 11, line: '宮裡的大訂單，一次點亮三盞燈' },
  cafe: { name: '塔下咖啡館', kind: 'tips', x: -10, z: -11, line: '喝杯咖啡，聽到一張人情' },
  tiles: { name: '花磚窯', kind: 'source', good: 'tile', x: 3, z: -15, line: '剛出窯的藍白花磚' },
  rose: { name: '玫瑰園', kind: 'source', good: 'rose', x: 22, z: -9, line: '清晨收的玫瑰露' },
  caravan: { name: '駱駝驛站', kind: 'source', good: 'rug', x: 21, z: 7, line: '商隊帶來的手織地毯' },
};
export const PLACE_IDS = Object.keys(PLACES);
/** 路：walk 走路、bridge 過橋、ferry 搭渡輪（起霧會停駛） */
export const ROADS = [
  ['bazaar', 'lamps', 'walk'], ['bazaar', 'port', 'walk'], ['bazaar', 'palace', 'walk'], ['port', 'palace', 'walk'],
  ['port', 'cafe', 'bridge'], ['cafe', 'lamps', 'ferry'], ['cafe', 'tiles', 'walk'],
  ['tiles', 'rose', 'ferry'], ['rose', 'caravan', 'walk'], ['caravan', 'palace', 'ferry'],
];

/** 每件工具都會讓店裡多亮一盞燈 */
export const TOOLS = {
  cart: { name: '大推車', line: '可以多載 4 件貨' },
  pony: { name: '小馬', line: '每次多走一站不用付車錢' },
  sign: { name: '金字招牌', line: '賣貨時每件多賺 1 元' },
  helper: { name: '小學徒', line: '進貨免費，還多拿 1 件' },
  teapot: { name: '銅茶壺', line: '每天早上多 3 元' },
};
export const TOOL_IDS = Object.keys(TOOLS);

/** 咖啡館聽來的人情，用一次就沒了 */
export const TIPS = {
  carriage: { name: '順風馬車', line: '這一趟去哪裡都免費，起霧也能走', when: 'go' },
  early: { name: '早市暗號', line: '進貨不用跟別人分，也不用付錢', when: 'source' },
  friend: { name: '老主顧', line: '交貨時少一件也沒關係', when: 'serve' },
  tongue: { name: '好口才', line: '這次賣貨每件多賺 2 元', when: 'sell' },
  smith: { name: '燈匠的人情', line: '這次買工具少付 4 元', when: 'shop' },
};
export const TIP_IDS = Object.keys(TIPS);

export const SKIES = {
  clear: { name: '晴天', line: '海面很亮，是做生意的好天氣。' },
  fog: { name: '起霧', line: '渡輪停駛，過海只能繞橋。' },
  fleet: { name: '船隊進港', line: '四個產地的貨都堆滿了。' },
  rain: { name: '下雨', line: '每多走一站，車錢多 1 元。' },
  feast: { name: '慶典', line: '每位客人多付 3 元。' },
  craze: { name: '搶購', line: '有一樣貨今天特別值錢。' },
};
export const SKY_IDS = Object.keys(SKIES);

/** 每晚拍賣的老燈，早上就會公布 */
export const LOTS = {
  old: { name: '海軍老燈', line: '點亮 1 盞燈', lamps: 1 },
  gift: { name: '蘇丹的茶燈', line: '點亮 1 盞燈，再拿一張人情', lamps: 1, tip: true },
  twin: { name: '雙子琉璃燈', line: '一次點亮 2 盞燈', lamps: 2 },
};

export const MODES = {
  classic: { name: '經典', line: '先點亮 10 盞燈', sub: '大約 15 分鐘', goal: 10, sky: 0.5 },
  blitz: { name: '快打', line: '先點亮 6 盞燈', sub: '大約 8 分鐘，開局本錢比較多', goal: 6, sky: 0.5, coins: 8 },
  feast: { name: '慶典週', line: '天天有大事，客人也更多', sub: '先點亮 12 盞燈', goal: 12, sky: 1, guests: 4 },
};
export const MODE_IDS = Object.keys(MODES);
export const BEATS = ['早上', '中午', '傍晚'];
export const CART = 6, START_COINS = 5, STOCK_MAX = 9, TIP_MAX = 3;

/** 客人就站在地圖上，外型用鎮民 */
export const LOOKS = { fez: '艾敏', baker: '哈桑', flower: '萊拉', sailor: '凱末', singer: '賽琳', weaver: '穆拉', student: '奧爾罕', granny: '法特瑪', simit: '小傑姆', oud: '塔里克', traveler: '亨利', fisher: '尤努斯' };
export const LOOK_IDS = Object.keys(LOOKS);
/** 每位玩家的店與車的代表色 */
export const COLORS = ['#ff8a3c', '#2fb8c8', '#e8486c', '#8c6cf0', '#5cb85c', '#f0c030'];

/** 每段演出要留的時間（毫秒） */
export const MS = { day: 4300, deeds: 3600, serve: 1500, swap: 1200, sunset: 3000, auction: 8200, end: 5200 };
export const eventMs = (e) => e.t === 'walk' ? 2300 + 1450 * Math.max(1, ...e.list.map((l) => l.path.length - 1)) : (MS[e.t] ?? 0) + (e.t === 'deeds' ? e.list.filter((d) => d.k === 'serve' || d.k === 'buy').length * MS.serve : 0);
