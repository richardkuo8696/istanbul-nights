// 可以走進去的伊斯坦堡：三塊陸地、一座橋、三條渡輪線、八個地方。
import * as THREE from 'three';
import { Kit, G, toon, canvasTexture, glow, INK } from './kit.js';
import { house, lampPost, lampString, makeBoat, makeTower, STONE } from './city.js';
import { GOOD_IDS } from '../data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (s) => { let a = s; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };

/** 每個地方的站立點：建築在北邊，鏡頭從南邊看過去 */
export const SPOTS = { bazaar: [-9, 17], lamps: [-19, 8.4], port: [-3, 4.6], palace: [5, 15.4], cafe: [-11, -10], tiles: [2, -11], rose: [21.5, -7.5], caravan: [21.5, 10] };
export const HARBOR = -0.95; // 海面高度
const ROADWAY = {
  'bazaar-lamps': { pre: [[-9, 17], [-14, 18], [-18.5, 14.5], [-19, 8.4]] },
  'bazaar-port': { pre: [[-9, 17], [-4.2, 17.2], [-2.4, 13], [-2.6, 8.4], [-3, 4.6]] },
  'bazaar-palace': { pre: [[-9, 17], [-3, 18.6], [1, 17.8], [5, 15.4]] },
  'port-palace': { pre: [[-3, 4.6], [-2.2, 9], [-1.2, 14], [1, 16.6], [5, 15.4]] },
  'port-cafe': { pre: [[-3, 4.6], [-6.4, 4.2], [-7.4, 1.9]], mid: [[-7.4, 1.9], [-7.4, -6.7]], post: [[-7.4, -6.7], [-8.2, -9.2], [-11, -10]], kind: 'bridge' },
  'cafe-lamps': { pre: [[-11, -10], [-15, -9.4], [-16.4, -7]], mid: [[-16.4, -7], [-21.6, 1.4]], post: [[-21.6, 1.4], [-24.6, 3.4], [-24.4, 7.6], [-19, 8.4]], kind: 'ferry' },
  'cafe-tiles': { pre: [[-11, -10], [-5, -9.2], [-1, -9.8], [2, -11]] },
  'tiles-rose': { pre: [[2, -11], [6, -9.6], [8.2, -9.4]], mid: [[8.2, -9.4], [15.4, -7.4]], post: [[15.4, -7.4], [18, -6.4], [21.5, -7.5]], kind: 'ferry' },
  'rose-caravan': { pre: [[21.5, -7.5], [17.2, -4.4], [17, 3], [17.2, 9.2], [21.5, 10]] },
  'caravan-palace': { pre: [[21.5, 10], [18, 12.2], [15.5, 12.6]], mid: [[15.5, 12.6], [9.7, 13.6]], post: [[9.7, 13.6], [7.6, 15], [5, 15.4]], kind: 'ferry' },
};
const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal');
const LEGS = {};
for (const [k, r] of Object.entries(ROADWAY)) LEGS[k] = [['walk', r.pre], [r.kind, r.mid], ['walk', r.post]].filter(([, p]) => p).map(([kind, p]) => { const c = curve(p); return { kind, c, len: c.getLength() }; });
/** 一段旅程：path 是地名陣列。at(u) 寫入位置與方向，回傳 walk / bridge / ferry */
export function journey(path, start = null) {
  const legs = [];
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i]; if (LEGS[`${a}-${b}`]) legs.push(...LEGS[`${a}-${b}`].map((l) => ({ ...l, rev: false }))); else legs.push(...[...LEGS[`${b}-${a}`]].reverse().map((l) => ({ ...l, rev: true }))); }
  const len = legs.reduce((n, l) => n + l.len, 0);
  return { len, legs, start, at(u, p, d) { let s = Math.max(0, Math.min(1, u)) * len; for (const l of legs) { if (s > l.len && l !== legs.at(-1)) { s -= l.len; continue; } const q = Math.min(1, s / l.len), t = l.rev ? 1 - q : q; l.c.getPointAt(t, p); l.c.getTangentAt(t, d); if (l.rev) d.negate(); p.y = l.kind === 'bridge' ? Math.sin(t * Math.PI) * 1.05 : 0; return l.kind; } return 'walk'; } };
}

// ── 貨物的模樣，產地、推車和小圖示共用 ──
const made = {};
export function goodMesh(kind) {
  made[kind] ??= (() => {
    const k = new Kit();
    if (kind === 'coffee') { k.add(G.ball(14), 0xc49a62, [0, 0.2, 0], [0.25, 0.24, 0.2]); k.add(G.cyl(0.6, 1, 10), 0xc49a62, [0, 0.44, 0], [0.12, 0.12, 0.11]); k.add(G.ring(0.3), 0x8c4a2c, [0, 0.41, 0], [0.085, 0.085, 0.09], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) k.add(G.ball(8), 0x5c301c, [s * 0.045, 0.22, 0.19], [0.04, 0.07, 0.03], [0, 0, 0.4]); }
    if (kind === 'tile') { for (let i = 0; i < 4; i++) { k.add(G.box(0.04), i % 2 ? 0xf7f1e2 : 0x2f78c0, [0, 0.06 + i * 0.1, 0], [0.42, 0.085, 0.42], [0, i * 0.12, 0]); } k.add(G.box(0.02), 0xf7f1e2, [0, 0.41, 0], [0.38, 0.02, 0.38], [0, 0.36, 0]); k.add(G.cyl(1, 1, 4), 0x1fa89c, [0, 0.425, 0], [0.16, 0.02, 0.16], [0, 0.36, 0]); k.add(G.cyl(1, 1, 8), 0xd8543c, [0, 0.435, 0], [0.07, 0.02, 0.07]); }
    if (kind === 'rose') { k.add(G.ball(14), 0xf07c9c, [0, 0.19, 0], [0.19, 0.19, 0.19]); k.add(G.cyl(0.7, 1, 10), 0xf5a8bc, [0, 0.42, 0], [0.06, 0.18, 0.06]); k.add(G.cyl(1, 1, 10), 0xd8a43c, [0, 0.52, 0], [0.08, 0.05, 0.08]); k.add(G.ball(8), 0xd8a43c, [0, 0.58, 0], [0.05, 0.06, 0.05]); k.add(G.ring(0.2), 0xd8a43c, [0, 0.19, 0], [0.19, 0.19, 0.12], [Math.PI / 2, 0, 0]); }
    if (kind === 'rug') { k.add(G.cyl(1, 1, 16), 0xb8342c, [0, 0.16, 0], [0.16, 0.74, 0.16], [0, 0, Math.PI / 2]); for (const s of [-1, 1]) { k.add(G.cyl(1, 1, 16), 0xf0c060, [s * 0.24, 0.16, 0], [0.165, 0.07, 0.165], [0, 0, Math.PI / 2]); k.add(G.cyl(1, 1, 16), 0x23508c, [s * 0.13, 0.16, 0], [0.165, 0.05, 0.165], [0, 0, Math.PI / 2]); k.add(G.cyl(1, 1, 12), 0xf6e6c4, [s * 0.375, 0.16, 0], [0.12, 0.02, 0.12], [0, 0, Math.PI / 2]); } }
    return k.build(toon({ rim: 0.3 }), 0.013);
  })();
  return made[kind].clone();
}
/** 手推車：看得到裡面載了什麼 */
export class Cart {
  constructor(color) {
    this.root = new THREE.Group();
    const k = new Kit();
    k.add(G.box(0.05), 0x9c6440, [0, 0.42, 0], [0.95, 0.09, 1.25]);
    for (const s of [-1, 1]) {
      k.add(G.box(0.06), color, [s * 0.47, 0.58, 0], [0.07, 0.28, 1.25]);
      k.add(G.ring(0.14), 0x5c3828, [s * 0.58, 0.32, -0.12], [0.29, 0.29, 0.26], [0, Math.PI / 2, 0]);
      for (let i = 0; i < 3; i++) k.add(G.box(0.1), 0x8c5a3c, [s * 0.58, 0.32, -0.12], [0.03, 0.56, 0.045], [i * Math.PI / 3, 0, 0]);
      k.add(G.cyl(), 0x7c4c34, [s * 0.36, 0.55, 0.95], [0.03, 0.75, 0.03], [Math.PI / 2 - 0.12, 0, 0]);
    }
    k.add(G.box(0.06), color, [0, 0.58, -0.6], [0.95, 0.28, 0.07]);
    this.root.add(k.build(toon({ rim: 0.3 }), 0.014));
    this.items = new THREE.Group(); this.root.add(this.items);
    this.key = '';
  }
  load(goods) {
    const list = GOOD_IDS.flatMap((g) => Array(goods[g]).fill(g)), key = list.join();
    if (key === this.key) return;
    this.key = key; this.items.clear();
    list.forEach((g, i) => { const m = goodMesh(g), l = Math.floor(i / 4), j = i % 4; m.position.set((j % 2 ? 0.21 : -0.21) + (l % 2) * 0.03, 0.46 + l * 0.36, (j < 2 ? 0.28 : -0.24)); m.rotation.y = (i * 1.7) % 0.5; m.scale.setScalar(0.92); this.items.add(m); });
  }
  dispose() { this.root.removeFromParent(); }
}

// ── 地面：整張畫好，再切成三塊陸地 ──
const AREA = { x: -31, z: -29, w: 64, h: 56 };
const LANDS = [
  [[-27, 2.2], [-22, 1.1], [-14, 1.8], [-8, 1.2], [-2, 1.7], [4, 3.4], [8.6, 8], [9.9, 13.5], [7.4, 20.5], [0, 24.5], [-10, 25.4], [-21, 24], [-28, 17], [-29, 9]],
  [[-20, -9], [-16, -6.7], [-7, -6.6], [2, -6.9], [8, -8.6], [8.8, -13], [6, -20], [-2, -25.5], [-13, -25.5], [-20.5, -18]],
  [[16, -15], [15.2, -6], [15.6, 3], [15.3, 13], [19, 20], [26, 20.6], [30.6, 13], [31.4, 0], [29.6, -13], [23, -18]],
];
function ground(big) {
  const S = big ? 56 : 32;
  return canvasTexture(AREA.w * S, AREA.h * S, (x, W, H) => {
    x.scale(S, S); x.translate(-AREA.x, -AREA.z);
    const r = rand(1453);
    x.fillStyle = '#cbb48c'; x.fillRect(AREA.x, AREA.z, AREA.w, AREA.h);
    const patch = (px, pz, a, b, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(px, pz, a, b, r(), 0, 7); x.fill(); };
    for (let i = 0; i < 90; i++) patch(AREA.x + r() * AREA.w, AREA.z + r() * AREA.h, 1.2 + r() * 2.4, 0.8 + r() * 1.6, ['rgba(140,164,92,.5)', 'rgba(116,148,84,.42)', 'rgba(222,200,156,.5)'][i % 3]);
    patch(24, 0, 9, 22, 'rgba(122,156,84,.75)'); patch(-6, -20, 15, 7, 'rgba(122,156,84,.6)'); patch(-11.5, 7, 6.5, 5.5, 'rgba(122,156,84,.7)');
    const road = (w, c) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; for (const q of Object.values(LEGS)) for (const l of q) if (l.kind === 'walk') { x.beginPath(); for (let i = 0; i <= 30; i++) { const p = l.c.getPointAt(i / 30); x.lineTo(p.x, p.z); } x.stroke(); } for (const [a, b] of Object.values(SPOTS)) { x.beginPath(); x.ellipse(a, b, (w * 4.6) / 2.6, w * 1.05, 0, 0, 7); x.fillStyle = c; x.fill(); } };
    road(3.0, '#8c7658'); road(2.6, '#e6d3ac');
    x.beginPath(); x.arc(-0.6, 16.8, 1.3, 0, 7); x.fill();
    // 石板：只鋪在路上
    x.globalCompositeOperation = 'multiply';
    x.lineWidth = 0.05; x.strokeStyle = 'rgba(146,116,82,.75)';
    const near = (a, b) => { for (const q of Object.values(LEGS)) for (const l of q) if (l.kind === 'walk') for (let i = 0; i <= 16; i++) { const p = l.pts?.[i] ?? ((l.pts ??= []), (l.pts[i] = l.c.getPointAt(i / 16))); if ((p.x - a) ** 2 + (p.z - b) ** 2 < 1.5) return true; } for (const [c, d] of Object.values(SPOTS)) if (((a - c) / 4.3) ** 2 + ((b - d) / 2.4) ** 2 < 1) return true; return false; };
    for (let j = 0; j < AREA.h / 0.55; j++) for (let i = 0; i < AREA.w / 0.8; i++) { const a = AREA.x + i * 0.8 + (j % 2) * 0.4, b = AREA.z + j * 0.55; if (!near(a + 0.4, b + 0.27)) continue; const v = 236 + r() * 19; x.fillStyle = `rgb(${v},${v - 3},${v - 10})`; x.beginPath(); x.roundRect(a + 0.03, b + 0.03, 0.74, 0.49, 0.12); x.fill(); x.stroke(); }
    x.globalCompositeOperation = 'source-over';
    // 市集前的八角星、玫瑰園的草地
    const star = (px, pz, s, a, b) => { for (const [k, c] of [[1, a], [0.72, b], [0.4, a]]) { x.fillStyle = c; for (const o of [0, Math.PI / 4]) { x.save(); x.translate(px, pz); x.rotate(o); x.fillRect(-s * k, -s * k * 0.7, s * 2 * k, s * 1.4 * k); x.restore(); } } };
    x.globalAlpha = 0.55; star(-9, 17.4, 1.5, '#1f7c98', '#f3e7d2'); star(5, 15.9, 1.4, '#b8503a', '#f3e7d2'); star(2, -10.4, 1.4, '#1f5fa8', '#f3e7d2'); x.globalAlpha = 1;
  });
}

function mosque(k, lit, x, z, s, wall = 0xeee2cc, dome = 0x6c93a4) {
  const at = (a, b, c) => [x + a * s, b * s, z + c * s], q = (...v) => v.map((n) => n * s);
  k.add(G.box(0.02), wall, at(0, 1.5, 0), q(5.4, 3, 4.6)); k.add(G.box(0.02), wall, at(0, 3.4, 0), q(3.7, 1, 3.4)); k.add(G.cyl(1, 1, 18), wall, at(0, 4.1, 0), q(1.75, 0.7, 1.75));
  k.add(G.cap(0.5, 24), dome, at(0, 4.4, 0), q(1.8, 1.5, 1.8)); k.add(G.cyl(1, 1, 6), 0xe0b04c, at(0, 6.2, 0), q(0.05, 0.8, 0.05)); k.add(G.ball(8), 0xe0b04c, at(0, 6.3, 0), q(0.13, 0.13, 0.13));
  for (const [a, b] of [[-1, 0], [1, 0], [0, 1]]) k.add(G.cap(0.5, 16), dome, at(a * 1.75, 3.05, b * 1.6), q(1.0, 0.9, 1.0));
  for (const a of [-1, 1]) { for (const c of [-1, 1]) k.add(G.cap(0.5, 12), dome, at(a * 2.2, 3, c * 1.85), q(0.45, 0.45, 0.45)); k.add(G.cyl(0.85, 1, 12), wall, at(a * 3.1, 3.7, 1.9), q(0.26, 7.4, 0.26)); for (const h of [4.6, 6.3]) k.add(G.cyl(1.2, 0.8, 12), 0xd8c8a8, at(a * 3.1, h, 1.9), q(0.36, 0.22, 0.36)); k.add(G.cone(12), dome, at(a * 3.1, 8.2, 1.9), q(0.3, 1.6, 0.3)); }
  for (const a of [-1.7, -0.85, 0, 0.85, 1.7]) lit.add(G.box(0.05), 0xffc266, at(a, 1.7, 2.33), q(0.36, a ? 0.8 : 1.6, 0.05));
}
function tree(k, x, z, kind, s) {
  if (kind) { k.add(G.cyl(0.8, 1, 6), 0x6c4a34, [x, 0.3 * s, z], [0.1 * s, 0.6 * s, 0.1 * s]); k.add(G.ball(9), 0x2f6448, [x, 1.75 * s, z], [0.42 * s, 1.5 * s, 0.42 * s]); } else { k.add(G.cyl(0.7, 1, 7), 0x7c5438, [x, 0.6 * s, z], [0.15 * s, 1.3 * s, 0.15 * s]); const c = [0x6ca050, 0x5c9048, 0x7cac5c]; for (let i = 0; i < 4; i++) k.add(G.ball(9), c[i % 3], [x + Math.cos(i * 1.9) * 0.45 * s, (1.6 + (i % 2) * 0.42) * s, z + Math.sin(i * 1.9) * 0.4 * s], [0.68 * s, 0.6 * s, 0.68 * s]); }
}
export function makeCamel() {
  const k = new Kit(), c = 0xcf9c60;
  k.add(G.ball(14), c, [0, 1.25, 0], [0.42, 0.42, 0.75]); k.add(G.ball(10), c, [0, 1.68, 0.02], [0.25, 0.32, 0.28]);
  for (const [a, b] of [[-0.22, 0.45], [0.22, 0.45], [-0.22, -0.45], [0.22, -0.45]]) k.add(G.cyl(1, 0.7, 8), c, [a, 0.5, b], [0.1, 1.1, 0.1]);
  k.add(G.cyl(0.8, 1, 8), c, [0, 1.55, 0.88], [0.13, 0.85, 0.13], [0.5, 0, 0]); k.add(G.ball(12), c, [0, 2.0, 1.12], [0.17, 0.17, 0.28]); k.add(G.ball(8), 0xb88450, [0, 1.95, 1.34], [0.12, 0.1, 0.1]);
  for (const s of [-1, 1]) { k.add(G.ball(6), INK, [s * 0.14, 2.06, 1.22], 0.035); k.add(G.cone(6), c, [s * 0.12, 2.2, 1.0], [0.05, 0.12, 0.05]); }
  k.add(G.box(0.1), 0xc8342c, [0, 1.42, 0], [0.92, 0.1, 0.75]); for (const s of [-1, 1]) { k.add(G.box(0.06), 0xc8342c, [s * 0.45, 1.15, 0], [0.05, 0.6, 0.72]); k.add(G.box(0.05), 0xf0c060, [s * 0.47, 0.92, 0], [0.05, 0.09, 0.72]); k.add(G.ball(8), 0x23809c, [s * 0.47, 1.2, 0], [0.03, 0.13, 0.13]); }
  k.add(G.cone(6), 0x8c5c38, [0, 1.1, -0.85], [0.05, 0.6, 0.05], [2.8, 0, 0]);
  return k.build(toon({ rim: 0.3 }), 0.02);
}

export function makeTown(big) {
  const g = new THREE.Group(), k = new Kit(), lit = new Kit(), glows = [];
  const tex = ground(big); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const top = toon({ vertexColors: false, map: tex, rim: 0 }), side = toon({ vertexColors: false, color: 0xb8a68a, rim: 0 });
  for (const pts of LANDS) {
    const sh = new THREE.Shape(new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, -z, 0)), true).getPoints(90).map((p) => new THREE.Vector2(p.x, p.y)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false, curveSegments: 4 });
    const uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - AREA.x) / AREA.w, 1 - (-p.getY(i) - AREA.z) / AREA.h);
    const m = new THREE.Mesh(geo, [top, side]); m.rotation.x = -Math.PI / 2; m.position.y = -1.6; m.receiveShadow = true; g.add(m);
    // 岸邊的石條
    const edge = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0.04, z)), true), n = Math.round(edge.getLength() / 1.1);
    for (let i = 0; i < n; i++) { const a = edge.getPointAt(i / n), d = edge.getTangentAt(i / n); k.add(G.box(0.08), i % 2 ? 0xe0d0b0 : 0xd2c09c, [a.x, 0.02, a.z], [0.36, 0.24, 1.02], [0, Math.atan2(d.x, d.z), 0]); }
  }
  const D = {}; // 各地方的 [x,y,z] 轉換
  for (const [id, [px, pz]] of Object.entries(SPOTS)) D[id] = (x, y, z) => [px + x, y, pz + z];
  const lamps = []; // 等著被點亮的燈
  const L = (a, b, n, sag, f, id) => { if (id) { lampString(k, lit, V(...a), V(...b), 0, sag); for (let i = 0; i < 10; i++) { const t = (i + 0.5) / 10, p = V(...a).lerp(V(...b), t); p.y -= Math.sin(t * Math.PI) * sag + 0.36; k.add(G.cyl(1, 1, 5), 0x1c2034, [p.x, p.y + 0.26, p.z], [0.01, 0.24, 0.01]); lamps.push({ at: id, p, on: false }); } return; } for (const [p, c] of lampString(k, lit, V(...a), V(...b), n, sag, f)) glows.push([p, c, 1.0, 0.45]); };
  const awning = (at, w, d, c, c2 = 0xf6ead2) => { const n = Math.round(w / 0.42); for (let i = 0; i < n; i++) k.add(G.box(0.04), i % 2 ? c2 : c, at(-w / 2 + (i + 0.5) * (w / n), 0, 0), [w / n + 0.01, 0.06, d], [0.35, 0, 0]); };
  const sh = (f, x, y, z) => (a, b, c) => f(x + a, y + b, z + c);
  const stall = (f, x, z, c, items) => { k.add(G.box(0.04), 0x8c5a3c, f(x, 0.42, z), [1.7, 0.84, 0.85]); for (const s of [-0.82, 0.82]) k.add(G.cyl(), 0x6c4430, f(x + s, 1.05, z - 0.42), [0.04, 2.1, 0.04]); awning(sh(f, x, 2.02, z), 1.95, 1.4, c); items.forEach((q, i) => k.add(G.ball(8), q, f(x - 0.6 + (i % 5) * 0.3, 0.92 + Math.floor(i / 5) * 0.05, z + 0.2 - Math.floor(i / 5) * 0.3), [0.14, 0.13, 0.14])); };

  { // 大市集：大拱門、成排的小圓頂
    const f = D.bazaar;
    k.add(G.box(0.02), 0xe0b888, f(0, 1.9, -4.4), [9.4, 3.8, 3.4]); k.add(G.box(0.02), 0xf3e2c0, f(0, 2.4, -2.75), [3.8, 4.8, 0.7]);
    k.add(G.box(0.02), 0x2c1c28, f(0, 1.35, -2.42), [2.1, 2.7, 0.12]); k.add(G.cap(0.5, 20), 0x2c1c28, f(0, 2.68, -2.42), [1.05, 0.95, 0.07]); k.add(G.ring(0.13, 0.5), 0x1f7c98, f(0, 2.68, -2.36), [1.18, 1.1, 1]);
    k.add(G.box(0.04), 0x1f7c98, f(0, 4.25, -2.36), [2.9, 0.5, 0.1]); for (let i = 0; i < 7; i++) k.add(G.cyl(1, 1, 8), 0xf0c860, f(-1.2 + i * 0.4, 4.25, -2.28), [0.12, 0.05, 0.12], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add(G.box(0.05), 0xf3e2c0, f(s * 1.9, 0.5 + i * 1.3, -2.42), [0.35, 0.5, 0.3]);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { k.add(G.cap(0.5, 16), 0x5c98a4, f(-3.76 + i * 1.88, 3.8, -5.2 + j * 1.6), [0.86, 0.72, 0.8]); k.add(G.ball(6), 0xf0c04c, f(-3.76 + i * 1.88, 4.58, -5.2 + j * 1.6), [0.07, 0.14, 0.07]); }
    for (let i = 0; i < 6; i++) k.add(G.box(0.05), 0xf3e2c0, f(-4 + i * 1.6, 3.75, -2.68), [1.0, 0.3, 0.12]);
    stall(f, -3.5, -1.7, 0xc8343c, [0xe8542c, 0xf2b02c, 0x8cb03c, 0xc8343c, 0xf0dcb0, 0x9c5c2c, 0xe8542c, 0xf2b02c, 0xc8343c, 0xf0dcb0]);
    stall(f, 3.5, -1.7, 0x2f8c9c, [0xf2943c, 0xf2943c, 0xe8486c, 0xf2d03c, 0x7cb04c, 0xf2943c, 0xe8486c, 0xf2d03c, 0x7cb04c, 0xf2943c]);
    for (let i = 0; i < 3; i++) { const q = [0xff8a3c, 0x3cc8d8, 0xe8486c][i], p = f(-0.55 + i * 0.55, 2.3 + (i % 2) * 0.35, -2.2); lit.add(G.ball(10), q, p, 0.15); k.add(G.cyl(1, 1, 5), 0xb8863c, [p[0], p[1] + 0.35, p[2]], [0.012, 0.5, 0.012]); glows.push([V(...p), q, 1.2, 0.5]); } L(f(-4.6, 4.5, -1.4), f(4.6, 4.5, -1.4), 9, 0.8, 0, 'bazaar');
  }
  { // 燈匠街：整面牆的馬賽克燈
    const f = D.lamps;
    for (const [x, c, h, s] of [[-2.9, 0xc8607c, 5, 3], [0.6, 0xe0b05c, 5.8, 8], [4, 0x5c94a4, 5, 12]]) house(k, lit, { x: f(x, 0, 0)[0], z: f(0, 0, -4.2)[2], w: 3.3, d: 3, h, wall: c, seed: s });
    for (const [x, c] of [[-2.4, 0x8c6cf0], [1.6, 0xe8a02c]]) { k.add(G.box(0.04), 0x7c4c34, f(x, 0.4, -1.75), [2.6, 0.8, 0.7]); for (const s of [-1.3, 1.3]) k.add(G.cyl(), 0x6c4430, f(x + s, 1.35, -1.75), [0.045, 2.7, 0.045]); awning(sh(f, x, 2.75, -1.7), 2.9, 1.3, c); for (let i = 0; i < 5; i++) { const p = f(x - 1 + i * 0.5, 2.05 - (i % 2) * 0.3, -1.5), q = [0xff8a3c, 0x3cc8d8, 0xe8486c, 0x7cd86c, 0xffc83c][i]; lit.add(G.ball(12), q, p, [0.17, 0.17, 0.17]); lit.add(G.ring(0.16), 0xfff0c0, p, [0.17, 0.17, 0.1], [Math.PI / 2, 0, 0]); k.add(G.cone(8), 0xb8863c, [p[0], p[1] + 0.19, p[2]], [0.1, 0.12, 0.1]); glows.push([V(...p), q, 1.1, 0.5]); lit.add(G.cyl(0.6, 1, 10), [0xffd27a, 0x8ce0e8, 0xff9cac][i % 3], f(x - 1 + i * 0.5, 0.98, -1.65), [0.11, 0.3, 0.11]); } }
    L(f(-4.6, 4.4, -0.6), f(4.8, 4.4, -0.6), 9, 0.7, 2, 'lamps'); L(f(-4.4, 5, -2), f(4.6, 5, -2), 8, 0.6, 4);
  }
  { // 海港：木棧碼頭、吊架、停著的帆船
    const f = D.port;
    for (let i = 0; i < 11; i++) k.add(G.box(0.05), i % 3 ? 0xa87c54 : 0x946a48, f(1.2 + (i - 5) * 0.62, 0.05, -3.4), [0.56, 0.16, 2.6]);
    for (const x of [-1.8, 0.4, 2.6, 4.4]) { k.add(G.cyl(0.9, 1, 10), 0x6c4c38, f(x, 0.1, -4.6), [0.14, 1.3, 0.14]); k.add(G.ball(8), 0xe0d0a8, f(x, 0.78, -4.6), [0.16, 0.07, 0.16]); }
    k.add(G.cyl(), 0x7c4c34, f(-2.1, 1.9, -3), [0.09, 3.8, 0.09]); k.add(G.cyl(), 0x7c4c34, f(-1.2, 3.4, -3.3), [0.07, 2.6, 0.07], [0.2, 0, -1.1]); k.add(G.cyl(), 0xd8c49c, f(-0.15, 3.15, -3.5), [0.018, 1.7, 0.018]); k.add(G.box(0.08), 0xb88454, f(-0.15, 2.15, -3.5), [0.6, 0.5, 0.6]);
    for (const [x, z, y] of [[3.8, -1.6, 0], [4.5, -1.7, 0], [4.1, -1.65, 0.62], [-3.6, -1.4, 0]]) k.add(G.box(0.06), 0xb88454, f(x, y + 0.32, z), [0.64, 0.6, 0.64], [0, x, 0]);
    for (const x of [-3, -2.6]) k.add(G.cyl(1.05, 1, 12), 0x8c5434, f(x, 0.36, -0.7 - x * 0.1), [0.22, 0.7, 0.22]);
    lampPost(k, lit, ...f(-1.2, 0, -2.2).filter((_, i) => i !== 1), 0, 2.8); glows.push([V(...f(-1.2, 3.1, -2.2)), 0xffb050, 3.2, 0.7]); L(f(-3.8, 4, -2), f(5, 4, -2.2), 8, 0.7, 3, 'port');
  }
  { // 宮門：八角雙塔與高牆
    const f = D.palace, w = 0xe2d2b4;
    k.add(G.box(0.02), w, f(0, 2, -4.2), [9.6, 4, 1.3]); for (let i = 0; i < 12; i++) if (Math.abs(i - 5.5) > 2) k.add(G.box(0.04), w, f(-4.5 + i * 0.82, 4.2, -4.2), [0.46, 0.55, 1.3]);
    k.add(G.box(0.02), 0xeadcc0, f(0, 2.5, -3.9), [3.4, 5, 1.5]); k.add(G.box(0.02), 0x6c3a2c, f(0, 1.2, -3.12), [1.7, 2.4, 0.08]); k.add(G.cap(0.5, 18), 0x6c3a2c, f(0, 2.38, -3.12), [0.85, 0.8, 0.06]); k.add(G.ring(0.14, 0.5), 0xd8a43c, f(0, 2.38, -3.08), [0.98, 0.94, 1]);
    k.add(G.box(0.04), 0x1c6c5c, f(0, 3.85, -3.1), [2.2, 0.6, 0.08]); for (let i = 0; i < 5; i++) k.add(G.ball(6), 0xf0c860, f(-0.8 + i * 0.4, 3.85, -3.05), [0.11, 0.13, 0.03]);
    for (const s of [-1, 1]) { k.add(G.cyl(1, 1.04, 8), 0xeadcc0, f(s * 2.55, 3.1, -3.7), [0.95, 6.2, 0.95]); k.add(G.cyl(1, 1, 8), 0xd0bc94, f(s * 2.55, 5.5, -3.7), [1.1, 0.25, 1.1]); k.add(G.cone(8), 0x54707c, f(s * 2.55, 7.6, -3.7), [1.12, 2.8, 1.12]); k.add(G.ball(8), 0xf0c04c, f(s * 2.55, 9.1, -3.7), [0.12, 0.24, 0.12]); for (const y of [2.4, 4.2]) lit.add(G.box(0.05), 0xffc266, f(s * 2.55, y, -2.8), [0.3, 0.7, 0.06]); k.add(G.box(0.04), 0xc8343c, f(s * 1.55, 2.4, -3.0), [0.5, 1.9, 0.05]); k.add(G.ball(6), 0xf0c860, f(s * 1.55, 2.8, -2.96), [0.13, 0.13, 0.03]); lampPost(k, lit, ...f(s * 3.4, 0, -1.6).filter((_, i) => i !== 1), 0, 2.7); glows.push([V(...f(s * 3.4, 3, -1.6)), 0xffb050, 3, 0.7]); }
    k.add(G.box(0.04), 0xb8342c, f(0, 0.04, -1.9), [1.5, 0.05, 2.5]); L(f(-3.4, 4.3, -1.6), f(3.4, 4.3, -1.6), 7, 0.7, 1, 'palace');
  }
  { // 塔下咖啡館：圓塔、葡萄架、小桌
    const f = D.cafe, w = 0xdccaac;
    k.add(G.cyl(0.92, 1, 20), w, f(-2.3, 4.2, -5.2), [2.1, 8.4, 2.1]); k.add(G.cyl(1, 1, 20), 0xeadcc0, f(-2.3, 8.5, -5.2), [2.35, 0.4, 2.35]); k.add(G.cyl(1, 1, 20), w, f(-2.3, 9.5, -5.2), [1.85, 1.7, 1.85]); k.add(G.cone(20), 0x4c6c84, f(-2.3, 12.2, -5.2), [2.25, 3.9, 2.25]); k.add(G.ball(8), 0xf0c04c, f(-2.3, 14.3, -5.2), [0.13, 0.35, 0.13]);
    for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; lit.add(G.box(0.05), 0xffc266, f(-2.3 + Math.sin(a) * 1.84, 9.5, -5.2 + Math.cos(a) * 1.84), [0.34, 0.9, 0.08], [0, a, 0]); } for (const [a, y] of [[0.2, 3.2], [-0.35, 5], [0.3, 6.7]]) lit.add(G.box(0.05), 0xffb45c, f(-2.3 + Math.sin(a) * 2.04, y, -5.2 + Math.cos(a) * 2.04), [0.36, 0.8, 0.1], [0, a, 0]);
    house(k, lit, { x: f(2.7, 0, 0)[0], z: f(0, 0, -4)[2], w: 4, d: 3, h: 5, wall: 0x6ca48c, seed: 21 });
    for (const x of [0.6, 4.7]) for (const z of [-2, -0.9]) k.add(G.cyl(), 0x7c5438, f(x, 1.25, z), [0.05, 2.5, 0.05]); for (let i = 0; i < 8; i++) k.add(G.box(0.05), 0x8c6444, f(0.7 + i * 0.56, 2.52, -1.45), [0.07, 0.07, 1.6]); for (let i = 0; i < 16; i++) k.add(G.ball(8), i % 3 ? 0x5c9c50 : 0x78b05c, f(0.6 + i * 0.27, 2.66, -1.45 + Math.sin(i * 2.3) * 0.6), [0.3, 0.14, 0.28]); for (let i = 0; i < 6; i++) k.add(G.ball(6), 0x7c4c9c, f(0.9 + i * 0.7, 2.3, -1 - (i % 2) * 0.6), [0.09, 0.16, 0.09]);
    for (const [x, z] of [[-3.6, -1.3], [1.7, -1.5], [3.7, -1.4]]) { k.add(G.cyl(1, 1, 16), 0xc8963c, f(x, 0.62, z), [0.42, 0.05, 0.42]); k.add(G.cyl(0.4, 1, 10), 0x6c4430, f(x, 0.3, z), [0.22, 0.6, 0.22]); k.add(G.cyl(0.6, 1, 10), 0xb8703c, f(x - 0.1, 0.75, z), [0.08, 0.17, 0.08]); k.add(G.cyl(1, 0.6, 10), 0xfffaf0, f(x + 0.14, 0.7, z + 0.08), [0.06, 0.09, 0.06]); for (const s of [-1, 1]) k.add(G.cyl(0.9, 1, 12), 0xa8342c, f(x + s * 0.68, 0.24, z + 0.1), [0.22, 0.42, 0.22]); }
    L(f(-4.6, 3.9, -1.6), f(5, 3.9, -1.6), 9, 0.7, 5, 'cafe');
  }
  { // 花磚窯：圓頂磚窯與藍白牆
    const f = D.tiles;
    k.add(G.cyl(1, 1.08, 20), 0xc0704c, f(-2.4, 1.1, -3.7), [1.9, 2.2, 1.9]); k.add(G.cap(0.5, 20), 0xb0603f, f(-2.4, 2.2, -3.7), [1.9, 1.7, 1.9]); k.add(G.cyl(0.8, 1, 12), 0x8c4c34, f(-2.4, 4.3, -3.7), [0.42, 1.4, 0.42]); k.add(G.box(0.02), 0x2c1420, f(-2.4, 0.75, -1.78), [1.0, 1.3, 0.14]); k.add(G.cap(0.5, 14), 0x2c1420, f(-2.4, 1.38, -1.78), [0.5, 0.45, 0.08]); lit.add(G.box(0.2), 0xff7a2c, f(-2.4, 0.55, -1.7), [0.72, 0.75, 0.04]); glows.push([V(...f(-2.4, 0.7, -1.4)), 0xff6a2c, 2.8, 0.8]); for (let i = 0; i < 9; i++) k.add(G.box(0.05), 0x9c5438, f(-2.4 + Math.cos(i * 0.39) * 0.68, 1.38 + Math.sin(i * 0.39) * 0.6, -1.74), [0.2, 0.24, 0.14], [0, 0, i * 0.39 - 1.57]);
    k.add(G.box(0.02), 0xf3e9d8, f(2.4, 1.7, -4), [4.8, 3.4, 2.4]); k.add(G.box(0.02), 0xb8503a, f(2.4, 3.55, -3.9), [5.2, 0.3, 2.9], [0.1, 0, 0]);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const o = (i + j) % 2, p = f(0.45 + i * 0.56, 0.62 + j * 0.56, -2.76); k.add(G.box(0.05), o ? 0xf7f1e2 : 0x2468b0, p, [0.53, 0.53, 0.06]); k.add(G.cyl(1, 1, o ? 4 : 8), o ? 0x1fa89c : 0xf7f1e2, [p[0], p[1], p[2] + 0.03], [0.17, 0.03, 0.17], [Math.PI / 2, 0, 0]); k.add(G.ball(6), o ? 0xd8543c : 0x2468b0, [p[0], p[1], p[2] + 0.05], [0.07, 0.07, 0.02]); }
    lampPost(k, lit, ...f(-0.2, 0, -2).filter((_, i) => i !== 1), 0, 2.8); glows.push([V(...f(-0.2, 3.1, -2)), 0xffb050, 3, 0.7]); L(f(-4.6, 4.3, -1.6), f(4.8, 4.3, -1.6), 8, 0.7, 1, 'tiles');
  }
  { // 玫瑰園：花架與一畦畦玫瑰
    const f = D.rose, R = rand(9);
    for (const s of [-1, 1]) k.add(G.cyl(), 0xf6eedc, f(s * 1.3, 1.4, -1.9), [0.09, 2.8, 0.09]); k.add(G.ring(0.06, 0.5), 0xf6eedc, f(0, 2.7, -1.9), [1.3, 1.1, 1.3]);
    for (let i = 0; i < 22; i++) { const a = (i / 21) * Math.PI; const p = f(Math.cos(a) * 1.32, 2.7 + Math.sin(a) * 1.12, -1.9 + (R() - 0.5) * 0.3); k.add(G.ball(7), i % 2 ? 0x5c9c50 : 0x4c8c48, p, 0.22); k.add(G.ball(7), [0xf07c9c, 0xe8486c, 0xfff0f0][i % 3], [p[0], p[1] + 0.03, p[2] + 0.18], 0.12); }
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const x = (i - 4) * 1.05; if (Math.abs(x) < 1 ) continue; const p = f(x, 0.32, -2.6 - r * 1.05); k.add(G.ball(8), r % 2 ? 0x5c9c50 : 0x4c8c48, p, [0.5, 0.42, 0.42]); for (let j = 0; j < 4; j++) k.add(G.ball(6), [0xf07c9c, 0xe8486c, 0xffd8e0, 0xd83c5c][(i + j + r) % 4], [p[0] + (R() - 0.5) * 0.75, 0.52 + R() * 0.2, p[2] + 0.12 + R() * 0.25], 0.12); }
    // 白色小涼亭
    for (let i = 0; i < 6; i++) { const a = i * 1.047; k.add(G.cyl(), 0xf6eedc, f(Math.sin(a) * 1.4, 1.5, -7.6 + Math.cos(a) * 1.4), [0.09, 3, 0.09]); } k.add(G.cyl(1, 1, 18), 0xe8dcc4, f(0, 0.1, -7.6), [1.8, 0.2, 1.8]); k.add(G.cyl(1, 1, 18), 0xf6eedc, f(0, 3.05, -7.6), [1.75, 0.2, 1.75]); k.add(G.cap(0.5, 18), 0x5cb0a4, f(0, 3.15, -7.6), [1.65, 1.35, 1.65]); k.add(G.ball(6), 0xf0c04c, f(0, 4.6, -7.6), [0.09, 0.22, 0.09]); k.add(G.box(0.03), 0xe6d3ac, f(0, 0.02, -4.4), [1.3, 0.05, 5]);
    k.add(G.cyl(1, 0.8, 16), 0xb8743c, f(-3.5, 0.55, -1.2), [0.42, 0.7, 0.42]); k.add(G.cap(0.5, 14), 0xc88444, f(-3.5, 0.9, -1.2), [0.42, 0.42, 0.42]); k.add(G.cyl(), 0xc88444, f(-3, 1.1, -1.2), [0.05, 0.9, 0.05], [0, 0, 1.1]);
    L(f(-4.6, 4, -2.1), f(4.8, 4, -2.1), 8, 0.7, 4, 'rose'); for (const s of [-4.6, 4.8]) k.add(G.cyl(), 0x7c5438, f(s, 2, -2.1), [0.07, 4, 0.07]);
  }
  { // 駱駝驛站：大拱廊、掛出來的地毯
    const f = D.caravan;
    k.add(G.box(0.02), 0xd8b484, f(0, 2.1, -4.4), [10, 4.2, 2.6]); k.add(G.box(0.02), 0xe8cca0, f(0, 2.7, -3.2), [3.2, 5.4, 0.6]); k.add(G.box(0.02), 0x3c2420, f(0, 1.35, -2.87), [1.8, 2.7, 0.06]); k.add(G.cap(0.5, 18), 0x3c2420, f(0, 2.68, -2.87), [0.9, 0.9, 0.05]);
    for (const x of [-3.9, -2.4, 2.4, 3.9]) { k.add(G.box(0.02), 0x5c3a2c, f(x, 0.95, -3.08), [1.0, 1.9, 0.06]); k.add(G.cap(0.5, 14), 0x5c3a2c, f(x, 1.88, -3.08), [0.5, 0.5, 0.05]); lit.add(G.box(0.05), 0xffb45c, f(x, 3.3, -3.06), [0.4, 0.6, 0.05]); }
    const rug = (x, y, z, w, h, a, b, c) => { k.add(G.box(0.02), a, f(x, y, z), [w, h, 0.05]); k.add(G.box(0.02), b, f(x, y, z + 0.02), [w * 0.8, h * 0.84, 0.05]); k.add(G.box(0.02), a, f(x, y, z + 0.035), [w * 0.62, h * 0.7, 0.05]); for (const q of [-0.22, 0, 0.22]) k.add(G.cyl(1, 1, 4), c, f(x, y + q * h, z + 0.065), [w * 0.2, 0.03, h * 0.1], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) k.add(G.box(0.05), 0xf6e6c4, f(x - w * 0.42 + i * w * 0.168, y - h / 2 - 0.06, z), [0.035, 0.14, 0.03]); };
    k.add(G.cyl(), 0x7c5438, f(-3.3, 2.75, -1.7), [0.05, 3.2, 0.05], [0, 0, Math.PI / 2]); k.add(G.cyl(), 0x7c5438, f(3.3, 2.75, -1.7), [0.05, 3.2, 0.05], [0, 0, Math.PI / 2]); for (const x of [-4.85, -1.75, 1.75, 4.85]) k.add(G.cyl(), 0x7c5438, f(x, 1.4, -1.7), [0.06, 2.8, 0.06]);
    rug(-4.1, 1.75, -1.66, 1.1, 1.9, 0xb8342c, 0xf0c060, 0x23508c); rug(-2.6, 1.8, -1.66, 1.2, 1.8, 0x23508c, 0xf3e2c0, 0xc8342c); rug(2.6, 1.8, -1.66, 1.2, 1.8, 0x1c6c5c, 0xf0c060, 0xc8342c); rug(4.1, 1.75, -1.66, 1.1, 1.9, 0xc8602c, 0x2c2440, 0xf0c060);
    L(f(-4.8, 4.6, -1.7), f(4.8, 4.6, -1.7), 8, 0.7, 0, 'caravan');
  }

  // ── 橋 ──
  for (let i = 0; i <= 22; i++) { const z = 1.9 - (i / 22) * 8.6, y = Math.sin((i / 22) * Math.PI) * 1.05; k.add(G.box(0.05), i % 2 ? 0xd8c4a0 : 0xcab48e, [-7.4, y - 0.1, z], [2.7, 0.24, 0.42]); for (const s of [-1, 1]) { k.add(G.box(0.06), 0xeadcc0, [-7.4 + s * 1.3, y + 0.3, z], [0.12, 0.62, 0.12]); k.add(G.box(0.05), 0xf3e7d2, [-7.4 + s * 1.3, y + 0.62, z], [0.2, 0.1, 0.44]); } }
  for (const z of [-0.2, -2.4, -4.6]) k.add(G.box(0.05), 0xb8a484, [-7.4, -0.5, z], [2.5, 1.9, 0.6]);
  for (const [x, z] of [[-9, 1.9], [-5.8, -7]]) { lampPost(k, lit, x, z, 0, 2.6); glows.push([V(x, 2.9, z), 0xffb050, 3, 0.7]); }
  // 渡輪碼頭
  for (const r of Object.values(ROADWAY)) if (r.kind === 'ferry') for (const [x, z] of r.mid) { const o = r.mid[0][0] === x ? r.mid[1] : r.mid[0], a = Math.atan2(o[0] - x, o[1] - z); for (let i = 0; i < 4; i++) k.add(G.box(0.05), i % 2 ? 0xa87c54 : 0x946a48, [x + Math.sin(a) * (i * 0.42 - 0.3), 0.06, z + Math.cos(a) * (i * 0.42 - 0.3)], [1.9, 0.16, 0.38], [0, a, 0]); for (const s of [-1, 1]) { const q = [x + Math.cos(a) * s * 0.95 + Math.sin(a) * 0.9, 0.2, z - Math.sin(a) * s * 0.95 + Math.cos(a) * 0.9]; k.add(G.cyl(0.9, 1, 8), 0x5c4434, q, [0.1, 1.5, 0.1]); lit.add(G.ball(8), 0xffc266, [q[0], 1.05, q[2]], 0.12); } }

  // ── 其他人家與樹 ──
  mosque(k, lit, -11.4, 7.4, 0.8);
  // 鏡頭不能鑽進去的東西：[x, z, 半寬, 半深, 高]
  const solid = [[-11.4, 7.4, 2.6, 2.3, 6]];
  for (const [id, x, z, w, d, h] of [['bazaar', 0, -4.2, 4.8, 2, 5], ['lamps', 0.5, -4.2, 5.2, 1.7, 6.6], ['palace', 0, -4, 4.9, 1.3, 6], ['cafe', -2.3, -5.2, 2.2, 2.2, 12], ['cafe', 2.7, -4, 2.2, 1.8, 5.8], ['tiles', -2.4, -3.7, 2, 2, 5], ['tiles', 2.4, -4, 2.5, 1.4, 3.8], ['caravan', 0, -4.3, 5.1, 1.5, 5.4], ['rose', 0, -7.6, 1.7, 1.7, 4.6]]) solid.push([SPOTS[id][0] + x, SPOTS[id][1] + z, w, d, h]);
  const R = rand(2026), taken = [[-11.4, 7.4, 3.7]];
  const roadPts = Object.values(LEGS).flat().filter((l) => l.kind !== 'ferry').flatMap((l) => Array.from({ length: 14 }, (_, i) => { const p = l.c.getPointAt(i / 13); return [p.x, p.z]; }));
  const inside = (x, z, pad) => LANDS.some((pts) => { let c = false; const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length, cz = pts.reduce((n, p) => n + p[1], 0) / pts.length; const q = pts.map(([a, b]) => { const d = Math.hypot(a - cx, b - cz); return [cx + (a - cx) * (1 - pad / d), cz + (b - cz) * (1 - pad / d)]; }); for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > z !== q[j][1] > z && x < ((q[j][0] - q[i][0]) * (z - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; });
  const clear = (x, z, r) => Object.values(SPOTS).every(([a, b]) => { const dx = Math.abs(x - a), dz = z - b; return !(dx < 5 + r && dz > -6 - r && dz < 1 + r) && !(dx < 4.6 + r && dz >= 1 && dz < 9 + r); }) && roadPts.every(([a, b]) => (x - a) ** 2 + (z - b) ** 2 > (1.5 + r) ** 2) && taken.every(([a, b, q]) => (x - a) ** 2 + (z - b) ** 2 > (q + r) ** 2);
  const walls = [0xd9795c, 0xe8c07c, 0x5c9ca8, 0xc86c7c, 0x8cb08c, 0xe0a06c, 0xb87c9c, 0xe6d2a8];
  let n = 0;
  for (let i = 0; i < 1500 && n < (big ? 46 : 34); i++) { const x = AREA.x + R() * AREA.w, z = AREA.z + R() * AREA.h; if (!inside(x, z, 1.9) || !clear(x, z, 1.7)) continue; taken.push([x, z, 1.62]); house(k, lit, { x, z, w: 2.7 + R() * 0.5, d: 2.5, h: [3.6, 4.6, 5][n % 3], wall: walls[n % 8], seed: n * 7 + 5, rot: 0 }); solid.push([x, z, 1.7, 1.7, [3.6, 4.6, 5][n % 3] + 1]); n++; }
  for (let i = 0, t = 0; i < 1600 && t < 90; i++) { const x = AREA.x + R() * AREA.w, z = AREA.z + R() * AREA.h; if (!inside(x, z, 0.9) || !clear(x, z, 0.5) || Object.values(SPOTS).some(([a, b]) => Math.abs(x - a) < 5.8 && z > b && z < b + 13)) continue; taken.push([x, z, 0.35]); solid.push([x, z, 0.6, 0.6, 2.7]); tree(k, x, z, R() < 0.45, 0.75 + R() * 0.45); t++; }

  const body = k.build(toon({ rim: 0.18 }), 0.022);
  body.children[0].castShadow = body.children[0].receiveShadow = true;
  g.add(body);
  const litMat = new THREE.MeshBasicMaterial({ vertexColors: true }); g.add(lit.build(litMat));
  const halo = glows.map(([p, c, s, o]) => { const q = glow(c, s, o); q.position.copy(p); q.userData.o = o; g.add(q); return q; });

  // ── 會動的東西 ──
  const ship = makeShip(); ship.position.set(-1.4, HARBOR, -1.75); ship.rotation.y = Math.PI / 2; g.add(ship);
  const camel = makeCamel(); camel.position.set(...D.caravan(-6.1, 0, -0.6)); camel.rotation.y = 0.9; g.add(camel);
  const camel2 = camel.clone(); camel2.position.set(...D.caravan(5.6, 0, -0.9)); camel2.rotation.y = -0.7; camel2.scale.setScalar(0.9); g.add(camel2);
  const tower = makeTower(); tower.group.scale.setScalar(0.5); tower.group.position.set(12.3, HARBOR - 0.1, 3); g.add(tower.group);
  // 產地堆著的貨
  const stock = {};
  const pile = { coffee: ['port', (i) => [2 + (i % 5) * 0.58, 0.12, -2.4 - (i > 4 ? 0.55 : 0)]], tile: ['tiles', (i) => [1.1 + (i % 5) * 0.72, 0, -1.6 - (i > 4 ? 0.55 : 0)]], rose: ['rose', (i) => [2.2 + (i % 5) * 0.5, 0, -1.4 - (i > 4 ? 0.5 : 0)]], rug: ['caravan', (i) => [-1.5 + (i % 3) * 0.02 + 0, Math.floor(i / 3) * 0.3, -2.1 + (i % 3) * 0.34]] };
  for (const [kind, [at, f]] of Object.entries(pile)) stock[kind] = Array.from({ length: 9 }, (_, i) => { const m = goodMesh(kind), p = f(i); m.position.set(...D[at](...p)); m.scale.setScalar(1.12); g.add(m); return m; });
  const boats = Array.from({ length: 6 }, () => { const b = makeBoat(); b.visible = false; g.add(b); return b; });
  const idle = Object.entries(ROADWAY).filter(([, r]) => r.kind === 'ferry').map(([, r], i) => { const b = makeBoat(); const [p, q] = r.mid, a = Math.atan2(q[0] - p[0], q[1] - p[1]); b.position.set(p[0] + Math.sin(a) * 2.6 + Math.cos(a) * 1.7, HARBOR, p[1] + Math.cos(a) * 2.6 - Math.sin(a) * 1.7); b.rotation.y = a + 0.3; b.scale.setScalar(0.85); g.add(b); b.userData.i = i; return b; });
  return { group: g, body: body.children[0], litMat, halo: [...halo, ...tower.halo], extraLit: [tower.litMat], lamps, solid, stock, ship, camels: [camel, camel2], boats, idle };
}
function makeShip() {
  const g = new THREE.Group(), k = new Kit(), hull = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).toNonIndexed(), p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) * 0.62 + Math.abs(z) ** 3 * 0.5); p.setX(i, x * (1 - Math.abs(z) ** 3 * 0.45)); }
  hull.computeVertexNormals();
  k.add(hull, 0x1f5c78, [0, 1.05, 0], [1.05, 1.5, 3.3]); k.add(hull, 0xe8c878, [0, 1.17, 0], [1.08, 0.3, 3.36]); k.add(G.box(0.04), 0xb88454, [0, 0.98, 0], [1.6, 0.08, 4.4]);
  for (const [z, h] of [[0.9, 5.2], [-1.2, 4.4]]) { k.add(G.cyl(0.7, 1, 8), 0x7c4c34, [0, 1 + h / 2, z], [0.07, h, 0.07]); k.add(G.cyl(), 0x7c4c34, [0, h * 0.86, z], [0.05, 3, 0.05], [Math.PI / 2 - 0.5, 0, 0]); }
  g.add(k.build(toon({ rim: 0.3, side: THREE.DoubleSide }), 0.02));
  const sail = (h, z, s) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.9, 1.4, 0, 3.6); sh.lineTo(-1.9, 0.2); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 10), toon({ vertexColors: false, color: 0xfff4dc, side: THREE.DoubleSide, rim: 0 })); m.rotation.y = Math.PI / 2; m.position.set(0.05, h, z); m.scale.setScalar(s); return m; };
  g.add(sail(2, 1.0, 1), sail(1.9, -1.1, 0.8));
  return g;
}
