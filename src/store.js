// 記住名字、外型與聲音設定
const KEY = 'istanbul-lamps';
const base = { name: '', look: '', music: true, sound: true, voice: false, buzz: true, save: false, seen: false };
let data = base;
try { data = { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 用預設值 */ }
export const store = new Proxy(data, { set(t, k, v) { t[k] = v; try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* 私密瀏覽 */ } return true; } });
