// 角色、地點、模式。畫面與規則都從這裡讀，改名稱或能力說明只改這一份。
export const TEAMS = {
  light: { name: '燈火', goal: '把暗河的人全部送上船' },
  river: { name: '暗河', goal: '讓暗河的人數追上其他人' },
  puppet: { name: '皮影', goal: '想辦法讓大家把你送上船' },
};

export const ROLES = {
  shade: { name: '潛影', team: 'river', line: '每晚和同伴一起帶走一個人', ask: '今晚帶走誰？', tip: '你看得到同伴選誰，最多人選的那位會消失' },
  masker: { name: '面具商', team: 'river', line: '占卜師看你，會看到燈火', ask: '今晚帶走誰？', tip: '你也一起動手，而且占卜看不穿你的面具' },
  spicer: { name: '香料商', team: 'river', line: '每晚讓一個人隔天說不出話', ask: '讓誰明天說不出話？', tip: '同伴都不在時，換你動手帶走人' },
  reader: { name: '咖啡占卜師', team: 'light', line: '每晚看一個人是燈火還是暗河', ask: '看誰的咖啡杯？', tip: '面具商會騙過你' },
  lamper: { name: '點燈人', team: 'light', line: '每晚替一個人點燈，影子近不了他', ask: '替誰點一盞燈？', tip: '不能連續兩晚點同一個人' },
  cat: { name: '貓夫人', team: 'light', line: '派貓跟著一個人，看他去找了誰', ask: '讓貓跟著誰？', tip: '沒出門的人，貓會乖乖回家' },
  ferry: { name: '渡船夫', team: 'light', line: '載一個人過海峽，今晚他不能行動也不會出事', ask: '今晚載誰過海峽？', tip: '整局只有兩次，可以先不用', uses: 2 },
  captain: { name: '老船長', team: 'light', line: '你離開的時候，可以帶一個人一起走', ask: '你覺得誰最可疑？', tip: '晚上先猜猜看，猜中暗河多一顆星' },
  teller: { name: '說書人', team: 'light', line: '白天可以亮出身分，之後一票算兩票', ask: '你覺得誰最可疑？', tip: '亮出身分後，影子也會盯上你' },
  folk: { name: '居民', team: 'light', line: '用眼睛和耳朵找出暗河', ask: '你覺得誰最可疑？', tip: '晚上先猜猜看，猜中暗河多一顆星' },
  puppet: { name: '皮影師', team: 'puppet', line: '被大家投票送走，你就一個人贏', ask: '你覺得誰最可疑？', tip: '要可疑，但別太明顯' },
};
export const isRiver = (r) => ROLES[r]?.team === 'river';

// 夜晚的先後順序，畫面上方會一格一格亮過去。
export const NIGHT_ORDER = ['ferry', 'shade', 'spicer', 'lamper', 'reader', 'cat'];
export const BEAT_TEXT = {
  ferry: '海峽上有一艘小船', shade: '暗河的人動身了', spicer: '香料的味道飄過巷子', lamper: '有人點亮了一盞燈', reader: '咖啡渣慢慢沉下來', cat: '一隻貓跳過屋簷',
};

export const PLACES = {
  bazaar: { name: '大市集' }, cistern: { name: '地下水宮' }, tower: { name: '高塔' }, pier: { name: '渡船碼頭' }, cafe: { name: '咖啡館' }, bath: { name: '澡堂' },
};
export const placesFor = (n) => Object.keys(PLACES).slice(0, Math.max(3, Math.min(6, Math.round(n / 2))));

export const MODES = {
  classic: { name: '經典', line: '晚上行動，白天討論投票', talk: 180, places: false, firstBlood: false },
  roam: { name: '全城夜行', line: '晚上先選去處，天亮對口供', talk: 210, places: true, firstBlood: false },
  blitz: { name: '快打', line: '討論 60 秒，第一晚就有人消失', talk: 60, places: false, firstBlood: true },
};

export const MIN = 5;
export const MAX = 12;
const DECKS = {
  5: 'shade reader lamper captain folk',
  6: 'shade masker reader lamper captain folk',
  7: 'shade masker reader lamper cat captain folk',
  8: 'shade spicer reader lamper cat captain puppet folk',
  9: 'shade masker spicer reader lamper cat ferry captain teller',
  10: 'shade masker spicer reader lamper cat ferry captain teller puppet',
  11: 'shade masker spicer reader lamper cat ferry captain teller puppet folk',
  12: 'shade shade masker spicer reader lamper cat ferry captain teller puppet folk',
};
export const deckFor = (n) => DECKS[n].split(' ');

export const KILLS = {
  blade: { name: '彎刀', line: '一刀劃開整條巷子' },
  tide: { name: '黑潮', line: '暗河從地底湧上來' },
  crows: { name: '鴉群', line: '滿天烏鴉撲下來' },
};

// 每段演出多久（毫秒）。房主照這個延後倒數，大家看完才開始計時。
export const MS = { night: 3400, beat: 2700, dawn: 2600, kill: 8600, calm: 3000, saved: 4200, tally: 4200, boat: 9200, stay: 3200, flare: 5200, crown: 3400, end: 5200 };
export const eventMs = (e) => (e.t === 'beats' ? e.order.length * MS.beat + 600 : MS[e.t] ?? 0);

// 十二位鎮民的外型
export const LOOKS = {
  fez: '艾敏', baker: '哈桑', flower: '萊拉', sailor: '凱末', singer: '賽琳', rug: '穆拉', student: '奧爾罕', granny: '法特瑪', simit: '小傑姆', oud: '塔里克', traveler: '亨利', fisher: '尤努斯',
};
export const LOOK_IDS = Object.keys(LOOKS);
