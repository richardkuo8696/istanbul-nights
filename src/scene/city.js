// 伊斯坦堡：石階廣場、對岸的圓頂天際線、巷子、碼頭和小船。形狀全部用程式堆出來。
import * as THREE from 'three';
import { Kit, G, toon, canvasTexture, glow } from './kit.js';

const rand = (s) => { let a = s; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
export const STONE = 0xcbbca4;

// ── 花磚：郁金香與八角星，鋪在石階的立面 ──
function tileTexture() {
  return canvasTexture(1024, 128, (x) => {
    const pal = ['#f7f1e2', '#1f5fa8', '#1fa89c', '#d8543c', '#173c78'];
    for (let i = 0; i < 8; i++) {
      const cx = i * 128 + 64;
      x.fillStyle = i % 2 ? pal[0] : pal[1];
      x.fillRect(i * 128, 0, 128, 128);
      x.strokeStyle = pal[4]; x.lineWidth = 3; x.strokeRect(i * 128, 0, 128, 128);
      x.save(); x.translate(cx, 64);
      if (i % 2) {
        x.fillStyle = pal[2]; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, 52); x.quadraticCurveTo(s * 54, 30, s * 44, -12); x.quadraticCurveTo(s * 16, 16, 0, 52); x.fill(); }
        x.fillStyle = pal[3]; x.beginPath(); x.moveTo(0, 26); x.bezierCurveTo(-34, 12, -26, -30, -20, -50); x.quadraticCurveTo(-8, -36, 0, -54); x.quadraticCurveTo(8, -36, 20, -50); x.bezierCurveTo(26, -30, 34, 12, 0, 26); x.fill();
        x.fillStyle = pal[0]; x.beginPath(); x.ellipse(0, -8, 6, 18, 0, 0, 7); x.fill();
      } else {
        const star = (r, c) => { x.fillStyle = c; for (const a of [0, Math.PI / 4]) { x.save(); x.rotate(a); x.fillRect(-r, -r, r * 2, r * 2); x.restore(); } };
        star(38, pal[0]); star(29, pal[2]); star(16, pal[0]);
        x.fillStyle = pal[3]; x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill();
        x.fillStyle = pal[0]; for (const [a, b] of [[-60, -60], [60, -60], [-60, 60], [60, 60]]) { x.beginPath(); x.arc(a, b, 15, 0, 7); x.fill(); }
      }
      x.restore();
    }
  });
}
function paveTexture() {
  return canvasTexture(512, 512, (x) => {
    x.fillStyle = '#8f8478'; x.fillRect(0, 0, 512, 512);
    const r = rand(77);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) {
      const w = 64, px = i * w + (j % 2) * 32, v = 0.86 + r() * 0.2;
      x.fillStyle = `rgb(${196 * v},${182 * v},${160 * v})`;
      x.beginPath(); x.roundRect(px + 3, j * 64 + 3, w - 6, 58, 12); x.fill();
      x.fillStyle = 'rgba(255,255,255,.13)'; x.beginPath(); x.roundRect(px + 8, j * 64 + 7, w - 20, 9, 5); x.fill();
    }
  });
}

/** 奧斯曼木屋：二樓凸出去的窗台、紅瓦屋頂。lit 收集會發光的窗。 */
export function house(k, lit, { x = 0, z = 0, y = 0, rot = 0, w = 3.4, d = 3, h = 5, wall = 0xd98c6c, trim = 0xf6ead2, seed = 1 }) {
  const r = rand(seed * 97 + 13);
  const c = Math.cos(rot), s = Math.sin(rot);
  const at = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c];
  const put = (g, col, p, sc, ro = 0) => k.add(g, col, at(...p), sc, [0, rot + ro, 0]);
  const f1 = 2.1;
  put(G.box(0.03), STONE, [0, f1 / 2, 0], [w, f1, d]);
  put(G.box(0.03), wall, [0, f1 + (h - f1) / 2, 0.28], [w * 0.98, h - f1, d + 0.55]);
  put(G.box(0.03), wall, [0, f1 + (h - f1) / 2, 0.62], [w * 0.5, h - f1 - 0.35, d + 0.55]);
  for (const a of [-0.36, -0.12, 0.12, 0.36]) put(G.box(0.1), 0x6c4430, [w * a, f1 - 0.12, d / 2 + 0.3], [0.13, 0.42, 0.62]);
  put(G.box(0.03), trim, [0, f1 + 0.05, 0.3], [w * 1.02, 0.13, d + 0.62]);
  put(G.box(0.03), trim, [0, h - 0.05, 0.32], [w * 1.05, 0.15, d + 0.72]);
  // 四坡屋頂
  const roof = new THREE.ConeGeometry(0.7071, 1, 4).toNonIndexed(); roof.rotateY(Math.PI / 4); roof.computeVertexNormals();
  k.add(roof, 0xb8503a, at(0, h + 0.55, 0.32), [w * 1.18, 1.1, d + 1.25], [0, rot, 0]);
  const win = (a, b, e, ww, hh) => {
    put(G.box(0.03), trim, [a, b, e - 0.02], [ww + 0.16, hh + 0.16, 0.08]);
    (r() < 0.68 ? lit : k).add(G.box(0.03), r() < 0.8 ? 0xffc266 : 0xff9a4c, at(a, b, e + 0.03), [ww, hh, 0.05], [0, rot, 0]);
    put(G.box(0.03), 0x5c3c30, [a, b, e + 0.06], [0.05, hh, 0.03]);
    put(G.box(0.03), 0x5c3c30, [a, b + hh * 0.12, e + 0.06], [ww, 0.05, 0.03]);
  };
  const fz = d / 2 + 0.56, bz = d / 2 + 0.9;
  for (let fl = 0; f1 + 0.95 + fl * 1.45 < h - 0.4; fl++) {
    const yy = f1 + 0.95 + fl * 1.45;
    for (const a of [-0.13, 0.13]) win(w * a, yy, bz, 0.52, 0.95);
    for (const a of [-0.38, 0.38]) win(w * a, yy, fz, 0.44, 0.9);
  }
  put(G.box(0.05), 0x2c5c6c, [w * 0.2, 0.85, d / 2 + 0.02], [0.85, 1.7, 0.1]);
  put(G.box(0.05), trim, [w * 0.2, 1.72, d / 2 + 0.02], [1.05, 0.12, 0.14]);
  win(-w * 0.2, 1.15, d / 2, 0.75, 0.75);
}

/** 街燈。回傳燈火的位置。 */
export function lampPost(k, lit, x, z, y = 0, tall = 3.1) {
  const iron = 0x252b3c;
  k.add(G.cyl(0.6, 1, 10), iron, [x, y + 0.2, z], [0.19, 0.4, 0.19]);
  k.add(G.cyl(0.7, 1, 10), iron, [x, y + tall / 2, z], [0.062, tall, 0.062]);
  k.add(G.ring(0.2), iron, [x, y + tall * 0.72, z], [0.1, 0.1, 0.2], [Math.PI / 2, 0, 0]);
  k.add(G.cyl(1, 0.6, 6), iron, [x, y + tall, z], [0.2, 0.08, 0.2]);
  lit.add(G.cyl(1.25, 0.9, 6), 0xffcf7c, [x, y + tall + 0.27, z], [0.17, 0.44, 0.17]);
  k.add(G.cone(6), iron, [x, y + tall + 0.62, z], [0.29, 0.26, 0.29]);
  k.add(G.ball(6), iron, [x, y + tall + 0.78, z], 0.05);
  return new THREE.Vector3(x, y + tall + 0.27, z);
}

const LAMP = [0xff8a3c, 0x3cc8d8, 0xe8486c, 0x7cd86c, 0xffc83c, 0x8c7cf0];
/** 一串馬賽克玻璃燈 */
export function lampString(k, lit, a, b, n, sag = 0.9, from = 0) {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0))); }
  for (let i = 0; i < 24; i++) { const m = pts[i].clone().add(pts[i + 1]).multiplyScalar(0.5), d = pts[i + 1].clone().sub(pts[i]); const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); k.add(G.cyl(1, 1, 5), 0x1c2034, m.toArray(), [0.013, d.length(), 0.013], [q.x, q.y, q.z]); }
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = new THREE.Vector3().lerpVectors(a, b, t); p.y -= Math.sin(t * Math.PI) * sag + 0.42;
    const c = LAMP[(i + from) % 6], s = 0.16 + ((i * 7) % 3) * 0.025;
    k.add(G.cyl(1, 1, 5), 0x1c2034, [p.x, p.y + 0.3, p.z], [0.01, 0.3, 0.01]);
    lit.add(G.ball(12), c, p.toArray(), [s, s * 0.95, s]);
    lit.add(G.ring(0.16), 0xfff0c0, p.toArray(), [s * 0.97, s * 0.97, s * 0.6], [Math.PI / 2, 0, 0]);
    k.add(G.cone(8), 0xb8863c, [p.x, p.y + s * 1.05, p.z], [s * 0.55, s * 0.7, s * 0.55]);
    k.add(G.cone(8), 0xb8863c, [p.x, p.y - s * 1.1, p.z], [s * 0.35, s * 0.5, s * 0.35], [Math.PI, 0, 0]);
    out.push([p, c]);
  }
  return out;
}

export const ROW = { z: 1.75, y: 0.62 };
export function makePlaza() {
  const g = new THREE.Group();
  const k = new Kit(), lit = new Kit(), glows = [];
  const pave = paveTexture(); pave.wrapS = pave.wrapT = THREE.RepeatWrapping; pave.repeat.set(9, 5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), toon({ vertexColors: false, map: pave }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 13 + 0.9);
  g.add(floor);
  const tile = tileTexture(); tile.wrapS = THREE.RepeatWrapping; tile.repeat.set(6, 1);
  const tm = toon({ vertexColors: false, map: tile });
  const W = 18;
  for (let r = 1; r <= 3; r++) {
    const z = 0.9 - (r - 1) * ROW.z, y = r * ROW.y;
    k.add(G.box(0.02), r === 3 ? 0xc6b79e : 0xd8c9b0, [0, y - 0.07, z - 5], [W, 0.14, 10.1]);
    k.add(G.box(0.02), 0x9c8c78, [0, y - 0.4, z - 5.1], [W - 0.1, 0.7, 10]);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, ROW.y - 0.14), tm);
    face.position.set(0, y - ROW.y / 2 - 0.07, z - 0.09);
    g.add(face);
  }
  const top = 3 * ROW.y;
  // 欄杆
  const bz = -6.4;
  for (let i = -17; i <= 17; i++) k.add(G.lathe([[0.001, 0], [0.09, 0], [0.05, 0.12], [0.1, 0.34], [0.05, 0.6], [0.09, 0.72], [0.001, 0.72]], 8), 0xe8dcc4, [i * 0.5, top, bz]);
  k.add(G.box(0.05), 0xf0e6d0, [0, top + 0.78, bz], [17.6, 0.14, 0.28]);
  for (const s of [-1, 0, 1]) { k.add(G.box(0.05), 0xe8dcc4, [s * 8.8, top + 0.5, bz], [0.5, 1.1, 0.5]); if (s) k.add(G.ball(12), 0x1fa89c, [s * 8.8, top + 1.25, bz], 0.24); }
  // 兩側的房子一路排進廣場
  const walls = [0xd9795c, 0xe8c07c, 0x5c9ca8, 0xc86c7c, 0x8cb08c, 0xe0a06c];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) house(k, lit, { x: s * (11.4 + (i % 2) * 0.35), z: 6.4 - i * 3.75, y: i > 1 ? 0.8 : 0, rot: -s * Math.PI / 2, w: 3.6, d: 3.2, h: [5.3, 6.6, 5, 6.2][(i + (s > 0 ? 1 : 0)) % 4], wall: walls[(i * 2 + (s > 0 ? 3 : 0)) % 6], seed: i * 5 + (s > 0 ? 40 : 3) });
  const posts = [];
  for (const s of [-1, 1]) for (const [px, z, y] of [[7.9, 2.4, 0], [8.4, -5.4, top]]) posts.push(lampPost(k, lit, s * px, z, y, 3.6));
  for (const p of posts) glows.push([p, 0xffb050, 3.6, 0.75]);
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const L = [...lampString(k, lit, v(-9.6, 6.6, 1.5), v(9.6, 6.6, 0.5), 11, 1.3), ...lampString(k, lit, v(-9.6, 6.9, -4), v(9.6, 6.9, -3), 12, 1.1, 2)];
  for (const [p, c] of L) glows.push([p, c, 1.15, 0.5]);
  // 咖啡館的小桌、水果攤與花盆
  const table = (x, z, y = 0) => { k.add(G.cyl(1, 1, 18), 0xc8963c, [x, y + 0.62, z], [0.44, 0.05, 0.44]); k.add(G.cyl(0.4, 1, 10), 0x6c4430, [x, y + 0.3, z], [0.26, 0.6, 0.26]); k.add(G.cyl(1, 0.6, 10), 0xfffaf0, [x + 0.14, y + 0.7, z], [0.06, 0.09, 0.06]); k.add(G.cyl(0.6, 1, 10), 0xb8703c, [x - 0.12, y + 0.74, z + 0.04], [0.08, 0.17, 0.08]); for (const s of [-1, 1]) { k.add(G.cyl(0.9, 1, 12), 0xa8342c, [x + s * 0.72, y + 0.33, z + 0.1], [0.24, 0.13, 0.24]); k.add(G.cyl(1, 0.8, 8), 0x6c4430, [x + s * 0.72, y + 0.14, z + 0.1], [0.19, 0.28, 0.19]); } };
  table(-7.4, 4.6); table(7.5, 5.0);
  for (const [x, z] of [[-9.1, 1.4], [9.1, 1.2], [-9.0, 7], [9, 7.4]]) { k.add(G.cyl(1, 0.72, 12), 0x2253b8, [x, 0.28, z], [0.34, 0.56, 0.34]); k.add(G.ring(0.12), 0xf7f1e2, [x, 0.5, z], [0.34, 0.34, 0.4], [Math.PI / 2, 0, 0]); for (let i = 0; i < 7; i++) k.add(G.ball(8), i % 2 ? 0x4c8c5c : 0x3c7c4c, [x + Math.cos(i * 2.4) * 0.2, 0.75 + (i % 3) * 0.17, z + Math.sin(i * 2.4) * 0.2], 0.21); for (let i = 0; i < 5; i++) k.add(G.ball(8), i % 2 ? 0xe8486c : 0xffc83c, [x + Math.cos(i * 1.7) * 0.3, 0.95 + (i % 3) * 0.13, z + Math.sin(i * 1.7) * 0.3], 0.075); }
  g.add(k.build(toon({ rim: 0.2 }), 0.02));
  return finish(g, lit, glows, posts);
}
function finish(g, lit, glows, posts) {
  const litMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  g.add(lit.build(litMat));
  const halo = glows.map(([p, c, s, o]) => { const q = glow(c, s, o); q.position.copy(p); q.userData.o = o; g.add(q); return q; });
  return { group: g, litMat, halo, posts };
}

/** 夜晚的窄巷：過場與命案發生的地方。沿著 -Z 延伸。 */
export function makeAlley() {
  const g = new THREE.Group();
  const k = new Kit(), lit = new Kit(), glows = [];
  const pave = paveTexture(); pave.wrapS = pave.wrapT = THREE.RepeatWrapping; pave.repeat.set(2.4, 14);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 52), toon({ vertexColors: false, map: pave, color: 0xaab4d0 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -12);
  g.add(floor);
  const walls = [0xb8604c, 0x4c7c8c, 0xc89c5c, 0x9c5c6c, 0x6c8c7c, 0xb87c5c];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) house(k, lit, { x: s * 4.35, z: 8 - i * 3.75, rot: -s * Math.PI / 2, w: 3.7, d: 3.2, h: 5.2 + ((i * 5 + (s > 0 ? 2 : 0)) % 4) * 0.8, wall: walls[(i + (s > 0 ? 3 : 0)) % 6], seed: i * 3 + (s > 0 ? 71 : 7) });
  // 盡頭的拱門和塔
  k.add(G.box(0.02), 0x8c8494, [-2.4, 2.6, -25], [2.4, 5.2, 1.2]); k.add(G.box(0.02), 0x8c8494, [2.4, 2.6, -25], [2.4, 5.2, 1.2]); k.add(G.box(0.02), 0x8c8494, [0, 4.6, -25], [2.8, 1.4, 1.2]); k.add(G.ring(0.18, 0.5), 0xd8ccb4, [0, 3, -24.4], [1.2, 1.2, 1]);
  const posts = [];
  for (const [x, z] of [[-1.95, 1.5], [1.95, -4.5], [-1.95, -10.5], [1.95, -16.5]]) posts.push(lampPost(k, lit, x, z, 0, 2.7));
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const [z, f] of [[-2, 0], [-8, 3], [-14, 1]]) for (const [p, c] of lampString(k, lit, v(-2.7, 5.1, z), v(2.7, 5.4, z - 1), 4, 0.5, f)) glows.push([p, c, 0.9, 0.4]);
  for (const [z, y] of [[-5.5, 4.4], [-12, 4.9]]) for (let i = 0; i < 5; i++) k.add(G.box(0.05), [0xf3e7d2, 0xc8543c, 0x2f8c9c, 0xf0b545, 0xf3e7d2][i], [-1.7 + i * 0.85, y - Math.sin((i + 0.5) / 5 * Math.PI) * 0.25, z], [0.56, 0.72, 0.03], [0, 0, (i % 2 ? 1 : -1) * 0.04]);
  // 香料攤
  k.add(G.box(0.04), 0x7c4c34, [1.75, 0.42, 0.6], [1.0, 0.84, 1.9]);
  ['e8542c', 'f2b02c', '8cb03c', 'c8343c', 'f0dcb0', '9c5c2c'].forEach((c, i) => { const p = [1.55 + (i % 2) * 0.44, 0.92, -0.05 + Math.floor(i / 2) * 0.6]; k.add(G.cyl(1, 0.8, 12), 0xb8863c, p, [0.2, 0.12, 0.2]); k.add(G.cone(12), parseInt(c, 16), [p[0], 1.12, p[2]], [0.18, 0.3, 0.18]); });
  k.add(G.box(0.03), 0xc8343c, [1.6, 2.35, 0.6], [1.7, 0.06, 2.3], [0, 0, 0.24]);
  g.add(k.build(toon({ rim: 0.3 }), 0.018));
  const f = finish(g, lit, glows, []);
  // 每盞街燈各自可以熄滅
  f.lamps = posts.map((p) => { const q = glow(0xffb050, 3.4, 0.85); q.position.copy(p); g.add(q); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); bulb.position.copy(p); g.add(bulb); return { p, halo: q, bulb, on: 1 }; });
  return f;
}

/** 小船（kayık）：船頭掛一盞燈。 */
export function makeBoat() {
  const g = new THREE.Group();
  const hull = new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).toNonIndexed();
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) * 0.62 + Math.abs(z) ** 3 * 0.62); p.setX(i, x * (1 - Math.abs(z) ** 3 * 0.4)); }
  hull.computeVertexNormals();
  const k = new Kit(), lit = new Kit();
  k.add(hull, 0x8c4a2c, [0, 0.55, 0], [0.72, 0.8, 2.3]);
  k.add(hull, 0x4c2c20, [0, 0.62, 0], [0.62, 0.62, 2.1]);
  for (const z of [-1, 0, 1]) k.add(G.box(0.05), 0xc8965c, [0, 0.42, z], [1.0, 0.07, 0.32]);
  for (const s of [-1, 1]) k.add(G.ball(8), 0xf0c04c, [0, 1.22, s * 2.28], [0.09, 0.2, 0.09]);
  k.add(G.cyl(), 0x4c2c20, [0, 1.35, 2.05], [0.035, 1.5, 0.035]);
  k.add(G.cyl(), 0x4c2c20, [0, 2.05, 2.22], [0.03, 0.4, 0.03], [Math.PI / 2, 0, 0]);
  g.add(k.build(toon({ rim: 0.4 }), 0.018));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  lamp.position.set(0, 1.82, 2.4);
  const halo = glow(0xffb050, 3.2, 0.9);
  halo.position.copy(lamp.position);
  g.add(lamp, halo);
  // 看得到船艙內側
  g.traverse((o) => { if (o.isMesh && o.material.isMeshToonMaterial) o.material.side = THREE.DoubleSide; });
  return Object.assign(g, { lamp, halo });
}
export function makePier() {
  const g = new THREE.Group();
  const k = new Kit(), lit = new Kit();
  for (let i = 0; i < 26; i++) k.add(G.box(0.05), i % 3 ? 0x9c7450 : 0x8c6444, [0, 0.5, 6 - i * 0.42], [2.9, 0.13, 0.38], [0, (i % 5 - 2) * 0.006, 0]);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { k.add(G.cyl(0.9, 1, 10), 0x5c4434, [s * 1.42, 0.15, 5.6 - i * 2], [0.12, 2.1, 0.12]); k.add(G.ball(8), 0xd8c49c, [s * 1.42, 1.22, 5.6 - i * 2], [0.14, 0.06, 0.14]); }
  const posts = [lampPost(k, lit, -1.15, -4.2, 0.55, 2.3), lampPost(k, lit, 1.15, 2.2, 0.55, 2.3)];
  g.add(k.build(toon({ rim: 0.3 }), 0.018));
  return finish(g, lit, posts.map((p) => [p, 0xffb050, 3.2, 0.85]), posts);
}

/** 近景的少女塔與蒸汽渡輪 */
export function makeTower() {
  const k = new Kit(), lit = new Kit();
  k.add(G.cyl(1, 1.15, 14), 0x5c6074, [0, 0.4, 0], [4.6, 1.3, 3.6]);
  k.add(G.box(0.02), 0xe8dcc8, [0, 2, 0.2], [4.8, 2.2, 3.4]); k.add(G.box(0.02), 0xf3e9d8, [0.6, 4, 0], [2.3, 5, 2.3]);
  k.add(G.box(0.02), 0xd8c8b0, [0.6, 6.4, 0], [2.7, 0.25, 2.7]); k.add(G.cyl(1, 1, 12), 0xf3e9d8, [0.6, 7.2, 0], [0.95, 1.4, 0.95]);
  k.add(G.cap(0.5), 0x5c7c94, [0.6, 7.9, 0], [1.08, 1.0, 1.08]); k.add(G.cone(8), 0x5c7c94, [0.6, 9.4, 0], [0.16, 1.4, 0.16]);
  for (const x of [-1.6, -0.8]) lit.add(G.box(0.03), 0xffc266, [x, 2.1, 1.95], [0.42, 0.8, 0.06]);
  for (const y of [3.4, 5]) lit.add(G.box(0.03), 0xffc266, [0.6, y, 1.17], [0.45, 0.85, 0.06]);
  lit.add(G.cyl(1, 1, 12), 0xffdf9c, [0.6, 7.25, 0], [0.99, 0.75, 0.99]);
  const g = new THREE.Group();
  g.add(k.build(toon({ rim: 0.2 }), 0.04));
  const f = finish(g, lit, [[new THREE.Vector3(0.6, 7.3, 1), 0xffc060, 11, 0.7]], []);
  return f;
}
export function makeFerry() {
  const k = new Kit(), lit = new Kit();
  k.add(G.ball(16), 0x1c2c44, [0, 0.2, 0], [5.4, 1.1, 1.4]); k.add(G.box(0.04), 0xf6eedc, [0, 1.35, 0], [7, 1.1, 2]); k.add(G.box(0.04), 0xf6eedc, [0.3, 2.4, 0], [4.6, 0.9, 1.7]); k.add(G.box(0.04), 0xc8a46c, [0, 1.95, 0], [7.4, 0.1, 2.3]);
  k.add(G.cyl(0.95, 1, 14), 0xd89c2c, [-0.4, 3.7, 0], [0.42, 1.8, 0.42]); k.add(G.cyl(1, 1, 14), 0x1c1c2c, [-0.4, 4.6, 0], [0.43, 0.3, 0.43]);
  for (let i = 0; i < 9; i++) lit.add(G.box(0.05), 0xffc266, [-2.9 + i * 0.72, 1.45, 1.02], [0.4, 0.44, 0.04]);
  for (let i = 0; i < 5; i++) lit.add(G.box(0.05), 0xffc266, [-1.3 + i * 0.78, 2.45, 0.87], [0.4, 0.4, 0.04]);
  const g = new THREE.Group();
  g.add(k.build(toon({ rim: 0.2 }), 0.03));
  return finish(g, lit, [], []);
}

/** 對岸：畫成剪影，隨天色染色；窗燈另外一層。 */
export function makeSkyline() {
  const W = 4096, H = 768;
  const layers = [];
  const mosque = (x, cx, base, s, tall = 4) => {
    const half = (px, py, r, sq = 1) => { x.beginPath(); x.ellipse(px, py, r, r * sq, 0, Math.PI, 0); x.fill(); };
    x.fillRect(cx - 150 * s, base - 74 * s, 300 * s, 80 * s);
    half(cx, base - 118 * s, 80 * s, 0.92); x.fillRect(cx - 84 * s, base - 122 * s, 168 * s, 60 * s);
    for (const d of [-1, 1]) { half(cx + d * 88 * s, base - 78 * s, 52 * s, 0.85); half(cx + d * 138 * s, base - 56 * s, 28 * s, 0.9); }
    half(cx, base - 74 * s, 64 * s, 0.8);
    x.fillRect(cx - 2 * s, base - 226 * s, 4 * s, 40 * s);
    for (const d of tall > 2 ? [-1.9, -1.15, 1.15, 1.9] : [-1.5, 1.5]) {
      const mx = cx + d * 96 * s, h = (Math.abs(d) > 1.5 ? 262 : 226) * s;
      x.fillRect(mx - 5 * s, base - h, 10 * s, h);
      x.fillRect(mx - 9 * s, base - h * 0.62, 18 * s, 6 * s); x.fillRect(mx - 8.5 * s, base - h * 0.82, 17 * s, 5 * s);
      x.beginPath(); x.moveTo(mx - 6 * s, base - h); x.lineTo(mx, base - h - 52 * s); x.lineTo(mx + 6 * s, base - h); x.fill();
    }
  };
  const hill = (r, a, b, p) => (px) => H - (a + b * Math.sin(px * 0.0021 + p) + b * 0.5 * Math.sin(px * 0.0057 + p * 2.3) + r);
  for (let L = 0; L < 2; L++) {
    const R = rand(L * 31 + 5);
    const lights = [];
    const line = L ? hill(30, 120, 34, 1.4) : hill(60, 190, 46, 0.2);
    const solid = canvasTexture(W, H, (x) => {
      x.fillStyle = '#fff';
      x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, line(i)); x.lineTo(W, H); x.fill();
      for (let i = 0; i < (L ? 190 : 150); i++) {
        const px = R() * W, w = 22 + R() * 34, h = 26 + R() * (L ? 46 : 38), dy = R() * (L ? 70 : 100), y0 = line(px) + dy;
        x.fillRect(px, y0 - h, w, h + 40);
        if (R() < 0.7) { x.beginPath(); x.moveTo(px - 4, y0 - h); x.lineTo(px + w / 2, y0 - h - 13 - R() * 8); x.lineTo(px + w + 4, y0 - h); x.fill(); }
        for (let q = 0; q < 3; q++) if (R() < 0.62) lights.push([px + 6 + R() * (w - 12), y0 - h + 8 + R() * (h - 8)]);
      }
      if (!L) { mosque(x, 1480, line(1480) + 12, 1.02); mosque(x, 2560, line(2560) + 10, 0.86, 4); mosque(x, 700, line(700) + 10, 0.6, 2); mosque(x, 3560, line(3560) + 12, 0.7, 2); } else {
        const gx = 3020, gy = line(gx) + 14; // 圓塔
        x.fillRect(gx - 40, gy - 210, 80, 214); x.fillRect(gx - 50, gy - 224, 100, 20); x.fillRect(gx - 36, gy - 258, 72, 40);
        x.beginPath(); x.moveTo(gx - 48, gy - 256); x.lineTo(gx, gy - 362); x.lineTo(gx + 48, gy - 256); x.fill();
        for (let i = 0; i < 4; i++) lights.push([gx - 26 + i * 17, gy - 238]); lights.push([gx, gy - 150], [gx - 14, gy - 90]);
        mosque(x, 1960, line(1960) + 10, 0.52, 2);
        for (let i = 0; i < 46; i++) { const px = R() * W; x.beginPath(); x.ellipse(px, line(px) + 20, 9, 46 + R() * 20, 0, 0, 7); x.fill(); }
      }
    });
    const lamp = canvasTexture(W, H, (x) => { for (const [a, b] of lights) { x.fillStyle = R() < 0.8 ? '#ffc870' : '#ffefc8'; x.fillRect(a, b, 5, 7); const g = x.createRadialGradient(a + 2, b + 3, 0, a + 2, b + 3, 15); g.addColorStop(0, 'rgba(255,170,70,.5)'); g.addColorStop(1, 'rgba(255,170,70,0)'); x.fillStyle = g; x.fillRect(a - 14, b - 12, 32, 32); } });
    for (const t of [solid, lamp]) t.wrapS = THREE.MirroredRepeatWrapping;
    const mat = new THREE.MeshBasicMaterial({ map: solid, transparent: true, fog: false, depthWrite: false });
    const lm = new THREE.MeshBasicMaterial({ map: lamp, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const geo = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true, Math.PI - 0.95, 1.9);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (1 - uv.getX(i)) * 1.55 - 0.18);
    const rad = L ? 118 : 138, hh = (1.9 / 1.55) * rad * (H / W);
    const a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, lm);
    for (const m of [a, b]) { m.scale.set(rad, hh, rad); m.position.y = hh / 2 - 1.6; m.material.side = THREE.BackSide; m.frustumCulled = false; m.renderOrder = -6 + L * 2; }
    b.renderOrder++;
    layers.push({ a, b, mat, lm });
  }
  const g = new THREE.Group();
  for (const l of layers) g.add(l.a, l.b);
  return { group: g, layers };
}

/** 桌上的咖啡杯，杯裡的咖啡渣會慢慢轉出圖案。 */
export function makeCup() {
  const g = new THREE.Group();
  const k = new Kit();
  k.add(G.cyl(1, 1, 30), 0x7c4c2c, [0, -0.1, 0], [2.2, 0.16, 2.2]);
  k.add(G.cyl(1, 1, 30), 0xc8963c, [0, 0, 0], [1.45, 0.05, 1.45]);
  k.add(G.cyl(1, 0.7, 28), 0xfffaf0, [0, 0.08, 0], [0.95, 0.08, 0.95]);
  k.add(G.lathe([[0.001, 0.1], [0.3, 0.1], [0.36, 0.2], [0.5, 0.62], [0.52, 0.72], [0.47, 0.72], [0.44, 0.6], [0.001, 0.58]], 30), 0xfffaf0);
  k.add(G.ring(0.2), 0xfffaf0, [0.6, 0.45, 0], [0.17, 0.2, 0.3]);
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; k.add(G.ball(8), i % 2 ? 0x1f5fa8 : 0xd8543c, [Math.sin(a) * 0.455, 0.45, Math.cos(a) * 0.455], [0.06, 0.08, 0.06]); }
  g.add(k.build(toon({ rim: 0.3 }), 0.012));
  const u = { t: { value: 0 } };
  const c = new THREE.Mesh(new THREE.CircleGeometry(0.47, 40), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 p; void main(){ p=position.xy/.47; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 p; uniform float t; void main(){ float r=length(p), a=atan(p.y,p.x)+t*.9+r*(5.-t*.8); float s=sin(a*3.)*.5+.5; float f=smoothstep(.35,.8,s*(1.-abs(r-.55)*1.5)); vec3 c=mix(vec3(.10,.045,.03),vec3(.62,.38,.2),f*.8); c+=vec3(1.,.75,.4)*smoothstep(.16,.0,length(p-vec2(-.35,.4)))*.35; gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` }));
  c.rotation.x = -Math.PI / 2; c.position.y = 0.65;
  g.add(c);
  g.userData.u = u;
  return g;
}
