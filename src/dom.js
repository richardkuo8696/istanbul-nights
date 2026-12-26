import { svg } from './icons.js';
/** h('div.cls', {onclick}, ...children)；文字一律用 textContent，玩家名字不會被當成程式碼 */
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props !== undefined && props !== null && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) { if (k.startsWith('aria-')) { if (v !== undefined && v !== null) el.setAttribute(k, String(v)); continue; } if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
  if (tag === 'button') el.type = 'button';
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}
export function icon(id, cls = '') { const el = document.createElement('i'); el.className = `i ${cls}`; el.innerHTML = svg(id); return el; }
export const rnd = (id, label, onclick, cls = '') => { const b = h('button', { 'aria-label': label, title: label, onclick }, icon(id)); b.className = `rnd ${cls}`; return b; };
export const btn = (id, text, onclick, cls = '', extra = {}) => { const b = h('button', { onclick, ...extra }, id && icon(id), text && h('span', text)); b.className = `btn ${cls}`; return b; };
