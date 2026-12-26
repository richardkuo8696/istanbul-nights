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
/** 路：每段是 [走法, 長度]。長度和 3D 城市裡的路一樣。渡輪開了就不能回頭，起霧會停駛。 */
export const ROADS = [
  ['bazaar', 'lamps', [['walk', 17.2]]], ['bazaar', 'port', [['walk', 18]]], ['bazaar', 'palace', [['walk', 15]]], ['port', 'palace', [['walk', 17.3]]],
  ['port', 'cafe', [['walk', 6], ['bridge', 8.6], ['walk', 5.6]]], ['cafe', 'lamps', [['walk', 6.9], ['ferry', 9.9], ['walk', 13.6]]], ['cafe', 'tiles', [['walk', 13.4]]],
  ['tiles', 'rose', [['walk', 6.5], ['ferry', 7.5], ['walk', 6.5]]], ['rose', 'caravan', [['walk', 23.6]]], ['caravan', 'palace', [['walk', 6.7], ['ferry', 5.9], ['walk', 5.2]]],
];

/** 工具一直有效，買了也多兩盞燈 */
export const TOOLS = {
  cart: { name: '大推車', line: '多載 3 件貨' },
  pony: { name: '小馬', line: '跑得更快' },
  sign: { name: '金字招牌', line: '賣貨每件多 1 元' },
  helper: { name: '小學徒', line: '搬貨快一倍' },
  teapot: { name: '銅茶壺', line: '請守衛喝茶，沒人能搶你' },
};
export const TOOL_IDS = Object.keys(TOOLS);

/** 咖啡館拿到的一次性絕招 */
export const SKILLS = {
  dash: { name: '順風', line: '快跑 6 秒' },
  spice: { name: '胡椒粉', line: '讓領先的人打噴嚏，停 3 秒' },
  lucky: { name: '好運', line: '下一張單多 1 盞燈' },
};
export const SKILL_IDS = Object.keys(SKILLS);

export const SKIES = {
  clear: { name: '晴天', line: '' },
  fog: { name: '起霧', line: '渡輪開得慢' },
  fleet: { name: '船隊進港', line: '貨補得更快' },
  rain: { name: '下雨', line: '大家都跑得慢' },
  feast: { name: '慶典', line: '客人付兩倍的錢' },
  craze: { name: '搶購', line: '' },
};
export const SKY_IDS = Object.keys(SKIES);

/** 每晚拍賣的老燈 */
export const LOTS = {
  old: { name: '海軍老燈', lamps: 3 },
  gift: { name: '蘇丹的茶燈', lamps: 3, tip: true },
  twin: { name: '雙子琉璃燈', lamps: 6 },
};

export const MODES = {
  blitz: { name: '快打', days: 1, sky: 0 },
  classic: { name: '經典', days: 3, sky: 0.6 },
  feast: { name: '慶典週', days: 5, sky: 1 },
};
export const MODE_IDS = Object.keys(MODES);
/** 節奏與數值。速度是每秒走多遠，時間都是秒。 */
export const T = {
  ready: 4, day: 75, bid: 14, show: 9.5, speed: 7, ferry: 8.5, load: 0.55, sell: 0.7, sip: 1, gold: 22, combo: 20,
  dash: 6, freeze: 3, safe: 5, rob: 9, reach: 7, cart: 5, coins: 4, stock: 7, wait: 42, cafe: 10,
};

/** 客人就站在地圖上，外型用鎮民 */
export const LOOKS = { fez: '艾敏', baker: '哈桑', flower: '萊拉', sailor: '凱末', singer: '賽琳', weaver: '穆拉', student: '奧爾罕', granny: '法特瑪', simit: '小傑姆', oud: '塔里克', traveler: '亨利', fisher: '尤努斯' };
export const LOOK_IDS = Object.keys(LOOKS);
/** 每位玩家的店與車的代表色 */
export const COLORS = ['#ff8a3c', '#2fb8c8', '#e8486c', '#8c6cf0', '#5cb85c', '#f0c030'];
