// 鎮民與角色的造型：同一副身體，靠衣服、帽子、鬍子和手上的東西認出是誰。
import * as THREE from 'three';
import { Kit, G, toon, canvasTexture } from './kit.js';

const HY = 1.4, R = 0.47;
const SKIN = { a: 0xffdcc0, b: 0xf0bf95, c: 0xd99a6c, d: 0xb8764c, n: 0x2a3358 };
// robe: 長袍；其他是上衣加褲子
const LOOK = {
  fez: { skin: 'b', hair: 0x2e2028, eye: '#5a3a22', top: 0x274a78, trim: 0xe9b44c, legs: 0x3a3247 },
  baker: { skin: 'c', hair: 0x3a2620, eye: '#4a3018', top: 0xf3e7d2, trim: 0xc8543c, legs: 0x6b5a4c },
  flower: { skin: 'a', hair: 0x6e3b26, eye: '#3c7d5a', top: 0xd9566b, trim: 0xffe0a8, robe: true },
  sailor: { skin: 'b', hair: 0xc98a3c, eye: '#2c6f9c', top: 0xf5efe2, trim: 0x23508c, legs: 0x23365c },
  singer: { skin: 'c', hair: 0x231826, eye: '#7a4a1c', top: 0xa42348, trim: 0xffc84a, robe: true },
  weaver: { skin: 'd', hair: 0x201820, eye: '#4a2c18', top: 0x7c4a9c, trim: 0xf0b545, robe: true, fat: 1.2 },
  student: { skin: 'a', hair: 0x34282c, eye: '#46608c', top: 0x2d5a50, trim: 0xf3e7d2, legs: 0x4a4038 },
  granny: { skin: 'b', hair: 0xe6dfe4, eye: '#6a5a7c', top: 0x6a78a8, trim: 0xf0d8b8, robe: true, big: 0.92 },
  simit: { skin: 'c', hair: 0x2a1c1c, eye: '#6a4420', top: 0xe88f3a, trim: 0x2f7c78, legs: 0x5c4a3c, big: 0.86 },
  oud: { skin: 'c', hair: 0x1f1820, eye: '#5c3a1c', top: 0x1f7c78, trim: 0xf0c860, legs: 0xe8dcc4 },
  traveler: { skin: 'a', hair: 0xb8683a, eye: '#3a6c8c', top: 0x9c8458, trim: 0x7c2f38, legs: 0x7a6a4c },
  fisher: { skin: 'd', hair: 0xd8d4cc, eye: '#3c5a6c', top: 0xf2b632, trim: 0x2f6c8c, legs: 0x2f4a5c },
  // 角色服裝
  shade: { skin: 'n', hair: 0x14101c, eye: '#2fc8ff', top: 0x181c30, trim: 0x3b8fb8, robe: true, glow: 0x5ad8ff },
  masker: { skin: 'a', hair: 0x1c1424, eye: '#8a5cff', top: 0x46246c, trim: 0xe9c46a, robe: true },
  spicer: { skin: 'd', hair: 0x1c1418, eye: '#d8742c', top: 0x8c2f2a, trim: 0xf2a02c, robe: true, fat: 1.08 },
  reader: { skin: 'c', hair: 0x2c1a20, eye: '#a8701c', top: 0x1c6c7c, trim: 0xffd27a, robe: true },
  lamper: { skin: 'b', hair: 0x8c4a2c, eye: '#8c641c', top: 0x3c4c6c, trim: 0xffb84a, legs: 0x2c3040 },
  cat: { skin: 'a', hair: 0x5c4c5c, eye: '#5c9c4c', top: 0x8c4c7c, trim: 0xf6dcc0, robe: true },
  ferry: { skin: 'c', hair: 0x4c3c34, eye: '#3c7c8c', top: 0xe9e2d0, trim: 0x2f7c9c, legs: 0x3c5468 },
  captain: { skin: 'b', hair: 0xf2ede4, eye: '#3c6c9c', top: 0x1c2f54, trim: 0xf0c04c, legs: 0x1c2438 },
  teller: { skin: 'b', hair: 0x8c8088, eye: '#6c4c2c', top: 0x2f6c4c, trim: 0xf0d08c, robe: true },
  folk: { skin: 'b', hair: 0x5c3c28, eye: '#5c4c2c', top: 0xb87c4c, trim: 0xf3e7d2, legs: 0x4c4450 },
  puppet: { skin: 'a', hair: 0x201828, eye: '#c83c4c', top: 0xc83c3c, trim: 0x2fa89c, legs: 0x2f3c6c },
};

const FACES = ['calm', 'blink', 'happy', 'shock', 'sad', 'sly', 'stern', 'sleep'];
const DARK = '#1f1626';
function drawFaces(iris, brow) {
  return canvasTexture(1024, 512, (x) => {
    FACES.forEach((f, i) => {
      x.save();
      x.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128);
      x.lineCap = x.lineJoin = 'round';
      for (const s of [-1, 1]) {
        x.save();
        x.translate(s * 52, 2);
        x.strokeStyle = DARK;
        x.lineWidth = 9;
        const arc = (k) => { x.beginPath(); x.moveTo(-23, -k * 0.25); x.quadraticCurveTo(0, k, 23, -k * 0.25); x.stroke(); };
        if (f === 'happy') arc(-26);
        else if (f === 'blink' || f === 'sleep') arc(16);
        else {
          const h = { shock: 34, sly: 17, stern: 20 }[f] ?? 28;
          x.save();
          x.beginPath(); x.ellipse(0, 0, 25, h, 0, 0, 7); x.fillStyle = '#fffaf0'; x.fill(); x.clip();
          const r = f === 'shock' ? 11 : 19;
          const px = f === 'sly' ? s * -3 + 6 : -s * 2;
          x.fillStyle = iris; x.beginPath(); x.arc(px, 2, r, 0, 7); x.fill();
          x.fillStyle = DARK; x.beginPath(); x.arc(px, 2, r * 0.55, 0, 7); x.fill();
          x.fillStyle = '#fff'; x.beginPath(); x.arc(px - 6, -6, 6, 0, 7); x.fill();
          x.fillStyle = 'rgba(31,22,38,.28)'; x.fillRect(-30, -h, 60, 10);
          x.restore();
          x.lineWidth = 9; x.beginPath(); x.ellipse(0, 0, 25, h, 0, Math.PI * 1.04, Math.PI * 1.96); x.stroke();
          x.lineWidth = 6; x.beginPath(); x.moveTo(s * 24, -h * 0.4); x.lineTo(s * 35, -h * 0.7); x.stroke();
        }
        const [a, b] = { shock: [-58, -58], sly: [-26, -44], stern: [-27, -45], sad: [-52, -38], happy: [-48, -48] }[f] ?? [-42, -46];
        x.strokeStyle = brow; x.lineWidth = 12;
        x.beginPath(); x.moveTo(-s * 22, a); x.quadraticCurveTo(0, Math.min(a, b) - 7, s * 27, b); x.stroke();
        const g = x.createRadialGradient(s * 28, 42, 2, s * 28, 42, 24);
        g.addColorStop(0, 'rgba(232,92,80,.45)'); g.addColorStop(1, 'rgba(232,92,80,0)');
        x.fillStyle = g; x.fillRect(s * 28 - 26, 16, 52, 52);
        x.restore();
      }
      x.strokeStyle = DARK; x.lineWidth = 7; x.beginPath();
      if (f === 'happy') { x.moveTo(-22, 54); x.quadraticCurveTo(0, 50, 22, 54); x.quadraticCurveTo(16, 84, 0, 84); x.quadraticCurveTo(-16, 84, -22, 54); x.fillStyle = '#a02c38'; x.fill(); x.stroke(); }
      else if (f === 'shock') { x.ellipse(0, 70, 12, 17, 0, 0, 7); x.fillStyle = '#701c2c'; x.fill(); x.stroke(); }
      else if (f === 'sad') { x.moveTo(-14, 72); x.quadraticCurveTo(0, 58, 14, 72); x.stroke(); }
      else if (f === 'sly') { x.moveTo(-18, 62); x.quadraticCurveTo(6, 76, 24, 54); x.stroke(); }
      else if (f === 'stern') { x.moveTo(-14, 66); x.lineTo(14, 66); x.stroke(); }
      else if (f === 'sleep') { x.ellipse(0, 68, 6, 7, 0, 0, 7); x.stroke(); }
      else { x.moveTo(-14, 62); x.quadraticCurveTo(0, 73, 14, 62); x.stroke(); }
      x.restore();
    });
  });
}
const faceGeo = new THREE.SphereGeometry(R * 1.014, 22, 16, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.8, 1.6);

// ── 可以重複使用的服飾 ──
const cap = (k, c, t = 0.52, tilt = -0.5, s = 1.08) => k.add(G.cap(t), c, [0, HY, -0.02], [R * s, R * s, R * s], [tilt, 0, 0]);
const bangs = (k, c, n = 5, spread = 1.7, len = 0.17) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * spread; k.add(G.ball(10), c, [Math.sin(a) * R * 0.96, HY + 0.28 - Math.abs(a) * 0.1, Math.cos(a) * R * 0.93], [0.12, len, 0.08], [0.3, a, -a * 0.35]); } };
const fez = (k, c = 0xa8242c, y = 0.44, s = 1) => { k.add(G.cyl(0.78, 1, 20), c, [0, HY + y + 0.13 * s, -0.04], [0.34 * s, 0.36 * s, 0.34 * s], [-0.1, 0, 0.06]); k.add(G.cyl(), 0x1c1420, [0.04, HY + y + 0.33 * s, -0.05], [0.03, 0.05, 0.03]); k.add(G.cyl(), 0x1c1420, [0.24 * s, HY + y + 0.2 * s, -0.02], [0.018, 0.28 * s, 0.018], [0, 0, 0.18]); k.add(G.ball(8), 0x1c1420, [0.27 * s, HY + y + 0.04 * s, -0.02], [0.045, 0.08, 0.045]); };
const turban = (k, c, gem, s = 1) => { for (let i = 0; i < 4; i++) k.add(G.ring(0.3), c, [0, HY + 0.27 + i * 0.09, -0.03], [(0.4 - i * 0.055) * s, (0.4 - i * 0.055) * s, 0.42], [Math.PI / 2 - 0.12, 0, i * 1.3]); k.add(G.cap(0.5), c, [0, HY + 0.44, -0.04], [0.32 * s, 0.24, 0.32 * s]); if (gem) k.add(G.ball(10), gem, [0, HY + 0.38, 0.43 * s], [0.08, 0.1, 0.05]); };
const stache = (k, c, w = 1) => { for (const s of [-1, 1]) { k.add(G.ball(10), c, [s * 0.1 * w, HY - 0.15, R * 0.95], [0.12 * w, 0.045, 0.055], [0, s * 0.2, s * 0.3]); k.add(G.ball(8), c, [s * 0.21 * w, HY - 0.13, R * 0.87], [0.05, 0.035, 0.04], [0, 0, -s * 0.5]); } };
const beard = (k, c, len = 0.2) => { for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.5; k.add(G.ball(10), c, [Math.sin(a) * R * 0.9, HY - 0.26 + Math.abs(a) * 0.12 - (len - 0.2) * 0.4 * (1 - Math.abs(a)), Math.cos(a) * R * 0.86], [0.14, len * (1 - Math.abs(a) * 0.25), 0.12]); } };
const scarf = (k, c, edge) => { k.add(G.cap(0.62), c, [0, HY + 0.01, -0.05], [R * 1.13, R * 1.13, R * 1.13], [-0.72, 0, 0]); for (const s of [-1, 1]) k.add(G.ball(12), c, [s * 0.36, HY - 0.28, 0.02], [0.16, 0.26, 0.22], [0, 0, s * 0.2]); k.add(G.ball(12), c, [0, HY - 0.36, -0.22], [0.36, 0.3, 0.26]); if (edge) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.6; k.add(G.ball(8), edge, [Math.sin(a) * R * 1.1, HY + 0.36 - Math.abs(a) * 0.2, Math.cos(a) * R * 0.98], 0.04); } };
const longHair = (k, c) => { for (const s of [-1, 1]) k.add(G.ball(12), c, [s * 0.39, HY - 0.26, -0.08], [0.16, 0.42, 0.22]); k.add(G.ball(12), c, [0, HY - 0.28, -0.3], [0.38, 0.44, 0.18]); };
const hood = (k, c) => { k.add(G.cap(0.66), c, [0, HY + 0.03, -0.07], [R * 1.24, R * 1.26, R * 1.24], [-0.6, 0, 0]); k.add(G.cone(12), c, [0, HY + 0.52, -0.3], [0.26, 0.44, 0.26], [-0.75, 0, 0]); k.add(G.ring(0.16), c, [0, HY + 0.02, 0.17], [R * 1.12, R * 1.18, 0.7], [-0.12, 0, 0]); };
const kitty = (k, c, at, s = 1) => { const [x, y, z] = at; k.add(G.ball(12), c, [x, y, z], [0.17 * s, 0.13 * s, 0.13 * s]); k.add(G.ball(12), c, [x + 0.02 * s, y + 0.15 * s, z + 0.1 * s], 0.11 * s); for (const e of [-1, 1]) { k.add(G.cone(6), c, [x + 0.02 * s + e * 0.065 * s, y + 0.27 * s, z + 0.1 * s], [0.045 * s, 0.09 * s, 0.03 * s]); k.add(G.ball(6), 0x1a1530, [x + 0.02 * s + e * 0.045 * s, y + 0.17 * s, z + 0.2 * s], 0.018 * s); } k.add(G.ring(0.18, 0.55), c, [x - 0.18 * s, y + 0.06 * s, z], [0.12 * s, 0.14 * s, 0.12 * s], [0, 0.6, 0.4]); };

const HATS = {
  fez(k, L) { cap(k, L.hair, 0.5); fez(k); stache(k, L.hair, 1.2); },
  baker(k, L) { cap(k, L.hair, 0.5); k.add(G.cyl(1, 0.92, 18), 0xfffaf0, [0, HY + 0.42, -0.03], [0.4, 0.16, 0.4], [-0.08, 0, 0]); k.add(G.ball(16), 0xfffaf0, [0, HY + 0.58, -0.05], [0.46, 0.2, 0.46]); beard(k, L.hair, 0.17); stache(k, L.hair); },
  flower(k, L) { bangs(k, L.hair, 4, 1.2, 0.13); scarf(k, 0xffd27a, 0xd9566b); for (const [x, y, c] of [[-0.36, 0.3, 0xff6f81], [-0.28, 0.42, 0xfff3e2], [-0.42, 0.17, 0xffb03c]]) { for (let i = 0; i < 5; i++) k.add(G.ball(6), c, [x + Math.cos(i * 1.257) * 0.055, HY + y + Math.sin(i * 1.257) * 0.055, 0.36], 0.042); k.add(G.ball(6), 0xe88f3a, [x, HY + y, 0.4], 0.03); } },
  sailor(k, L) { cap(k, L.hair, 0.52); bangs(k, L.hair, 5, 1.7, 0.14); k.add(G.cyl(1.05, 0.95, 20), 0xfffaf0, [0.05, HY + 0.47, -0.05], [0.38, 0.13, 0.38], [-0.16, 0, -0.18]); k.add(G.cyl(1, 1, 20), L.trim, [0.04, HY + 0.4, -0.04], [0.375, 0.06, 0.375], [-0.16, 0, -0.18]); k.add(G.ball(8), 0xc8343c, [0.09, HY + 0.57, -0.07], 0.07); },
  singer(k, L) { cap(k, L.hair, 0.54); longHair(k, L.hair); bangs(k, L.hair, 5, 1.8, 0.16); k.add(G.ring(0.07), L.trim, [0, HY + 0.24, 0], [R * 1.05, R * 1.05, 0.8], [Math.PI / 2 - 0.2, 0, 0]); for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 1.9; k.add(G.cyl(), L.trim, [Math.sin(a) * R * 1.05, HY + 0.24 - Math.abs(a) * 0.02, Math.cos(a) * R * 1.03], [0.05, 0.018, 0.05], [Math.PI / 2 - 0.2, 0, -a]); } for (const s of [-1, 1]) k.add(G.ring(0.16), L.trim, [s * 0.47, HY - 0.23, 0.08], 0.09, [0, 1.2, 0]); },
  weaver(k, L) { turban(k, 0xf3e7d2, 0x2fa89c, 1.12); beard(k, L.hair, 0.24); stache(k, L.hair, 1.1); },
  student(k, L) { cap(k, L.hair, 0.54); bangs(k, L.hair, 6, 1.9, 0.17); for (const s of [-1, 1]) k.add(G.ring(0.09), 0xd9a83c, [s * 0.19, HY, R * 0.99], [0.145, 0.15, 0.12], [0, s * 0.35, 0]); k.add(G.cyl(), 0xd9a83c, [0, HY + 0.02, R * 1.05], [0.016, 0.09, 0.016], [0, 0, Math.PI / 2]); },
  granny(k, L) { bangs(k, L.hair, 5, 1.4, 0.12); scarf(k, 0xb8a0d8, 0xfff3e2); for (const s of [-1, 1]) k.add(G.ring(0.08), 0x6c5c7c, [s * 0.18, HY - 0.02, R * 1.0], [0.12, 0.11, 0.12], [0, s * 0.33, 0]); },
  simit(k, L) { cap(k, L.hair, 0.52); bangs(k, L.hair, 6, 1.8, 0.15); k.add(G.cyl(1, 0.94, 22), 0x8c5a34, [0, HY + 0.6, 0], [0.62, 0.07, 0.62]); k.add(G.ring(0.3), 0xf3e7d2, [0, HY + 0.5, 0], [0.26, 0.26, 0.3], [Math.PI / 2, 0, 0]); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i < 3 ? 0.18 : 0.38; k.add(G.ring(0.36), 0xc8742c, [Math.cos(a) * r, HY + 0.68 + (i < 3 ? 0.1 : 0), Math.sin(a) * r], [0.12, 0.12, 0.11], [Math.PI / 2 + 0.15, 0, a]); } },
  oud(k, L) { cap(k, L.hair, 0.53); bangs(k, L.hair, 4, 1.3, 0.13); k.add(G.ring(0.1), 0xc8343c, [0, HY + 0.22, 0], [R * 1.06, R * 1.06, 0.9], [Math.PI / 2 - 0.2, 0, 0]); stache(k, L.hair, 0.8); k.add(G.ball(8), L.hair, [0, HY - 0.36, R * 0.8], [0.06, 0.09, 0.05]); },
  traveler(k, L) { cap(k, L.hair, 0.5); for (const s of [-1, 1]) k.add(G.ball(10), L.hair, [s * 0.44, HY - 0.06, 0.08], [0.08, 0.2, 0.15]); k.add(G.cyl(1, 1, 24), 0xe0cfa8, [0, HY + 0.33, 0], [0.62, 0.045, 0.62], [-0.08, 0, 0]); k.add(G.cap(0.5), 0xe0cfa8, [0, HY + 0.33, 0], [0.42, 0.36, 0.42], [-0.08, 0, 0]); k.add(G.cyl(1, 1, 20), L.trim, [0, HY + 0.39, 0], [0.425, 0.08, 0.425], [-0.08, 0, 0]); stache(k, L.hair, 0.8); },
  fisher(k, L) { cap(k, 0x2f6c8c, 0.52, -0.34, 1.12); k.add(G.ring(0.16), 0x2f6c8c, [0, HY + 0.16, 0], [R * 1.07, R * 1.07, 0.9], [Math.PI / 2 - 0.3, 0, 0]); k.add(G.ball(10), 0xf3e7d2, [0, HY + 0.6, -0.16], 0.12); beard(k, L.hair, 0.19); stache(k, L.hair); },
  shade(k, L) { bangs(k, L.hair, 5, 1.6, 0.15); hood(k, L.top); k.add(G.ball(18), 0x10142a, [0, HY - 0.24, 0.05], [0.44, 0.24, 0.45]); },
  masker(k, L) { cap(k, L.hair, 0.54); longHair(k, L.hair); k.add(G.cap(0.42), L.trim, [0, HY + 0.05, -0.03], [R * 1.12, R * 1.1, R * 1.12], [-0.3, 0, 0]); for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.8; k.add(G.cone(8), i % 2 ? L.trim : 0x8c5cd8, [Math.sin(a) * 0.4, HY + 0.6 - Math.abs(a) * 0.1, 0.05], [0.07, 0.36, 0.05], [0, 0, -a * 0.7]); } },
  spicer(k, L) { turban(k, 0xf2a02c, 0xc8343c, 1.05); beard(k, L.hair, 0.16); stache(k, L.hair, 1.3); },
  reader(k, L) { bangs(k, L.hair, 5, 1.5, 0.15); longHair(k, L.hair); scarf(k, 0xe8743c, L.trim); k.add(G.ball(8), 0x5ad8c8, [0, HY + 0.34, 0.42], [0.06, 0.08, 0.04]); for (const s of [-1, 1]) k.add(G.ring(0.16), L.trim, [s * 0.47, HY - 0.25, 0.1], 0.1, [0, 1.2, 0]); },
  lamper(k, L) { cap(k, L.hair, 0.52); bangs(k, L.hair, 5, 1.6, 0.13); k.add(G.ball(16), 0x4c5c7c, [0.03, HY + 0.4, -0.04], [0.5, 0.17, 0.48], [0, 0, -0.1]); k.add(G.ball(12), 0x3c4c6c, [0, HY + 0.31, 0.36], [0.32, 0.05, 0.2], [0.2, 0, 0]); },
  cat(k, L) { cap(k, L.hair, 0.54); bangs(k, L.hair, 5, 1.7, 0.15); k.add(G.ball(12), L.hair, [0, HY + 0.02, -0.52], 0.2); kitty(k, 0xf2943c, [0, HY + 0.55, -0.05], 1.25); },
  ferry(k, L) { cap(k, L.hair, 0.52); bangs(k, L.hair, 5, 1.5, 0.12); k.add(G.cap(0.5), 0xc8543c, [0, HY + 0.1, -0.03], [R * 1.12, R * 1.12, R * 1.12], [-0.42, 0, 0]); k.add(G.ring(0.1), 0xf0b545, [0, HY + 0.24, 0.02], [R * 1.0, R * 1.0, 0.8], [Math.PI / 2 - 0.3, 0, 0]); for (const s of [-1, 1]) k.add(G.ball(8), 0xc8543c, [0.42 + s * 0.07, HY + 0.12, -0.24], [0.12, 0.06, 0.05], [0, 0, s * 0.6]); beard(k, L.hair, 0.14); stache(k, L.hair, 0.9); },
  captain(k, L) { cap(k, L.hair, 0.5); k.add(G.cyl(1.12, 0.96, 22), 0xf7f2e6, [0, HY + 0.47, -0.03], [0.42, 0.17, 0.42], [-0.12, 0, 0]); k.add(G.cyl(1, 1, 22), L.top, [0, HY + 0.37, -0.02], [0.42, 0.1, 0.42], [-0.12, 0, 0]); k.add(G.ball(12), 0x14182c, [0, HY + 0.31, 0.38], [0.3, 0.035, 0.16], [0.25, 0, 0]); k.add(G.ball(8), L.trim, [0, HY + 0.44, 0.42], [0.08, 0.08, 0.04]); beard(k, L.hair, 0.3); stache(k, L.hair, 1.2); k.add(G.cyl(0.8, 1), 0x5c3424, [0.16, HY - 0.2, 0.55], [0.022, 0.22, 0.022], [1.3, 0.3, 0]); k.add(G.cyl(1, 0.8), 0x5c3424, [0.2, HY - 0.18, 0.66], [0.06, 0.11, 0.06]); },
  teller(k, L) { turban(k, 0xf7f2e6, 0x2f6c4c, 0.98); fez(k, 0xa8242c, 0.42, 0.62); beard(k, L.hair, 0.3); stache(k, L.hair); },
  folk(k, L) { cap(k, L.hair, 0.53); bangs(k, L.hair, 6, 1.8, 0.16); k.add(G.cap(0.42), 0xf3e7d2, [0, HY + 0.05, -0.03], [R * 1.1, R * 1.06, R * 1.1], [-0.2, 0, 0]); },
  puppet(k, L) { cap(k, L.hair, 0.5); beard(k, L.hair, 0.2); k.add(G.ball(16), 0xe8743c, [0, HY + 0.5, -0.03], [0.5, 0.26, 0.48]); k.add(G.ring(0.2), L.trim, [0, HY + 0.3, 0], [R * 0.96, R * 0.96, 0.7], [Math.PI / 2 - 0.12, 0, 0]); k.add(G.ball(8), 0xffc84a, [0, HY + 0.78, -0.03], 0.07); },
};

function body(k, id) {
  const L = LOOK[id];
  const f = L.fat ?? 1;
  const w = (pts) => pts.map(([x, y]) => [x * f, y]);
  if (L.robe) {
    k.add(G.lathe(w([[0.001, 0.06], [0.44, 0.06], [0.46, 0.12], [0.37, 0.42], [0.29, 0.72], [0.27, 0.86], [0.15, 1.0], [0.001, 1.02]]), 22), L.top);
    k.add(G.ring(0.16), L.trim, [0, 0.1, 0], [0.43 * f, 0.43 * f, 0.3], [Math.PI / 2, 0, 0]);
  } else {
    k.add(G.lathe(w([[0.001, 0.34], [0.27, 0.36], [0.31, 0.5], [0.3, 0.76], [0.25, 0.9], [0.14, 1.0], [0.001, 1.02]]), 20), L.top);
    for (const s of [-1, 1]) k.add(G.cyl(1.05, 0.85), L.legs, [s * 0.14, 0.24, 0], [0.145, 0.34, 0.15]);
  }
  for (const s of [-1, 1]) k.add(G.ball(10), 0x3c2820, [s * 0.15, 0.065, 0.07], [0.12, 0.075, 0.19]);
  const sash = (c, y = 0.52) => k.add(G.ring(0.22), c, [0, y, 0], [(L.robe ? 0.31 : 0.28) * f, (L.robe ? 0.31 : 0.28) * f, 0.42], [Math.PI / 2, 0, 0]);
  const vest = (c) => { for (const s of [-1, 1]) k.add(G.ball(12), c, [s * 0.17 * f, 0.72, 0.08], [0.17, 0.27, 0.25 * f], [0, 0, s * 0.1]); };
  const buttons = (c, n = 3) => { for (let i = 0; i < n; i++) k.add(G.ball(6), c, [0, 0.86 - i * 0.12, 0.23 * f + i * 0.025], 0.03); };
  const panel = (c, w2 = 0.16) => k.add(G.box(), c, [0, 0.5, 0.31 * f], [w2, 0.78, 0.05], [-0.2, 0, 0]);
  switch (id) {
    case 'fez': vest(0x1c3558); sash(0xa8242c); buttons(L.trim); break;
    case 'baker': k.add(G.ball(14), 0xc8543c, [0, 0.55, 0.1], [0.26, 0.36, 0.235]); sash(0x7c3428, 0.62); break;
    case 'flower': k.add(G.ball(12), 0xfff3e2, [0, 0.42, 0.24], [0.24, 0.3, 0.14], [-0.2, 0, 0]); break;
    case 'sailor': for (const y of [0.52, 0.64, 0.76]) k.add(G.ring(0.09), L.trim, [0, y, 0], [0.295, 0.295, 0.35], [Math.PI / 2, 0, 0]); k.add(G.ball(8), 0xc8343c, [0, 0.93, 0.2], [0.09, 0.07, 0.06]); break;
    case 'singer': sash(L.trim, 0.66); for (let i = 0; i < 9; i++) { const a = i * 0.698; k.add(G.cyl(), L.trim, [Math.sin(a) * 0.34, 0.55, Math.cos(a) * 0.34], [0.045, 0.02, 0.045], [Math.PI / 2, 0, -a]); } break;
    case 'weaver': panel(L.trim, 0.2); sash(0xc8343c); break;
    case 'student': k.add(G.box(), L.trim, [0, 0.82, 0.21], [0.16, 0.24, 0.05], [-0.2, 0, 0]); k.add(G.box(), 0xa8242c, [0, 0.78, 0.25], [0.05, 0.24, 0.04], [-0.15, 0, 0]); break;
    case 'granny': k.add(G.cap(0.5), 0xb8a0d8, [0, 0.68, -0.02], [0.4, 0.34, 0.38]); break;
    case 'simit': vest(L.trim); sash(0xf3e7d2, 0.48); break;
    case 'oud': vest(0x14544f); sash(0xc8343c); k.add(G.ball(16), 0xb8703c, [-0.04, 0.72, -0.36], [0.27, 0.34, 0.14], [0, 0, 0.5]); k.add(G.box(), 0x5c3424, [0.24, 1.16, -0.36], [0.07, 0.56, 0.05], [0, 0, -0.55]); break;
    case 'traveler': k.add(G.box(), 0xfffaf0, [0, 0.82, 0.21], [0.15, 0.24, 0.05], [-0.2, 0, 0]); k.add(G.ball(8), L.trim, [0, 0.92, 0.23], [0.1, 0.05, 0.05]); k.add(G.box(), 0x3c2c28, [0.05, 0.6, 0.33], [0.2, 0.15, 0.1]); k.add(G.cyl(), 0xd9a83c, [0.05, 0.6, 0.4], [0.05, 0.05, 0.05], [Math.PI / 2, 0, 0]); break;
    case 'fisher': buttons(0x2f4a5c); k.add(G.ring(0.2), L.trim, [0, 0.95, 0], [0.2, 0.2, 0.6], [Math.PI / 2, 0, 0]); break;
    case 'shade': k.add(G.cap(0.5), 0x10142a, [0, 0.66, -0.03], [0.42, 0.4, 0.4]); k.add(G.ball(8), L.trim, [0, 0.92, 0.32], [0.07, 0.07, 0.04]); break;
    case 'masker': panel(L.trim, 0.12); k.add(G.ring(0.3), L.trim, [0, 0.96, 0], [0.22, 0.22, 0.5], [Math.PI / 2, 0, 0]); break;
    case 'spicer': panel(0x5c1c1c, 0.24); sash(L.trim); for (const s of [-1, 1]) k.add(G.ball(10), s > 0 ? 0xf2c02c : 0x4c8c3c, [s * 0.24, 0.44, 0.28], [0.09, 0.11, 0.09]); break;
    case 'reader': sash(0xe8743c, 0.66); for (const [x, y] of [[-0.18, 0.36], [0.16, 0.26], [0.0, 0.46]]) k.add(G.ball(6), L.trim, [x, y, 0.39 - y * 0.12], 0.036); break;
    case 'lamper': buttons(L.trim); sash(0x2c1c1c, 0.46); k.add(G.ring(0.18), 0xc85c2c, [0, 0.96, 0], [0.2, 0.2, 0.6], [Math.PI / 2, 0, 0]); break;
    case 'cat': k.add(G.cap(0.5), L.trim, [0, 0.7, -0.02], [0.38, 0.3, 0.36]); kitty(k, 0x4c4454, [0.36, 0.17, 0.3], 1.1); break;
    case 'ferry': vest(L.trim); sash(0xc8743c); break;
    case 'captain': buttons(L.trim, 4); for (const s of [-1, 1]) { k.add(G.ball(10), L.trim, [s * 0.27, 0.92, 0], [0.12, 0.05, 0.12]); k.add(G.ball(6), L.trim, [s * 0.13, 0.7, 0.29], 0.03); } break;
    case 'teller': panel(L.trim, 0.14); sash(0x8c2f2a); break;
    case 'folk': vest(0x7c4c34); sash(0xa8543c); break;
    case 'puppet': vest(0xe8a83c); sash(L.trim); for (let i = 0; i < 4; i++) k.add(G.ball(6), 0xffc84a, [0, 0.88 - i * 0.1, 0.27], 0.032); break;
  }
}

function arm(id, side) {
  const L = LOOK[id];
  const k = new Kit();
  const c = { fez: 0xf3e7d2, simit: L.top, oud: 0xf3e7d2, ferry: L.top, folk: 0xf3e7d2, puppet: 0xf3e7d2, baker: 0xf3e7d2 }[id] ?? L.top;
  k.add(G.cyl(0.85, L.robe ? 1.5 : 1.12), c, [0, -0.19, 0], [0.085, 0.38, 0.085]);
  k.add(G.ball(10), SKIN[L.skin], [0, -0.43, 0], 0.085);
  const hand = -0.45;
  if (side > 0) switch (id) { // 右手拿著代表自己的東西
    case 'flower': for (let i = 0; i < 6; i++) k.add(G.ball(8), [0xff6f81, 0xfff3e2, 0xffb03c][i % 3], [Math.cos(i) * 0.09, hand + 0.14, 0.14 + Math.sin(i) * 0.08], 0.07); k.add(G.cone(8), 0x4c8c5c, [0, hand, 0.13], [0.09, 0.22, 0.09], [Math.PI, 0, 0]); break;
    case 'student': k.add(G.box(), 0xa8242c, [0, hand + 0.02, 0.1], [0.24, 0.3, 0.08], [0.3, 0, 0]); k.add(G.box(), 0xfffaf0, [0.01, hand + 0.02, 0.11], [0.22, 0.27, 0.06], [0.3, 0, 0]); break;
    case 'granny': k.add(G.cyl(), 0x6c4830, [0, hand - 0.2, 0.07], [0.022, 0.62, 0.022]); k.add(G.ring(0.2, 0.5), 0x6c4830, [0, hand + 0.11, 0.0], [0.07, 0.07, 0.1], [0, Math.PI / 2, 0]); break;
    case 'fisher': k.add(G.cyl(0.4, 1), 0x8c5a34, [0, hand + 0.5, 0.1], [0.022, 1.7, 0.022], [0.18, 0, 0]); break;
    case 'shade': k.add(G.ring(0.09, 0.4), 0xd8ecff, [0, hand + 0.18, 0.2], [0.3, 0.34, 0.5], [0, -Math.PI / 2, -0.4]); k.add(G.cyl(), 0xc8963c, [0, hand, 0.08], [0.03, 0.14, 0.03], [1.2, 0, 0]); break;
    case 'masker': k.add(G.ball(14), 0xfffaf0, [0, hand + 0.16, 0.15], [0.17, 0.22, 0.07]); for (const s of [-1, 1]) k.add(G.ball(8), 0x1a1530, [s * 0.06, hand + 0.19, 0.21], [0.04, 0.022, 0.02], [0, 0, s * 0.3]); k.add(G.ball(8), 0xc8343c, [0, hand + 0.07, 0.21], [0.045, 0.018, 0.02]); k.add(G.cyl(), 0xe9c46a, [0, hand - 0.08, 0.13], [0.018, 0.24, 0.018]); break;
    case 'spicer': k.add(G.cap(0.5), 0xc8963c, [0, hand + 0.08, 0.14], [0.16, 0.13, 0.16], [Math.PI, 0, 0]); k.add(G.cone(12), 0xe8542c, [0, hand + 0.16, 0.14], [0.14, 0.17, 0.14]); break;
    case 'reader': k.add(G.cyl(1, 0.6, 14), 0xfffaf0, [0, hand + 0.1, 0.12], [0.1, 0.13, 0.1]); k.add(G.cyl(1, 1, 14), 0x2253b8, [0, hand + 0.12, 0.12], [0.094, 0.03, 0.094]); k.add(G.cyl(1, 0.8, 16), 0xfffaf0, [0, hand + 0.03, 0.12], [0.15, 0.02, 0.15]); break;
    case 'lamper': k.add(G.cyl(), 0x5c3c28, [0, hand + 0.42, 0.08], [0.024, 1.9, 0.024]); k.add(G.ring(0.14, 0.6), 0x8c8c98, [0, hand + 1.36, 0.14], [0.08, 0.08, 0.1], [0, Math.PI / 2, 0]); k.add(G.ball(10), 0xffd27a, [0, hand + 1.45, 0.22], [0.075, 0.11, 0.075]); break;
    case 'ferry': k.add(G.cyl(), 0x9c6c3c, [0, hand + 0.3, 0.1], [0.028, 1.9, 0.028]); k.add(G.ball(10), 0x9c6c3c, [0, hand + 1.3, 0.1], [0.1, 0.28, 0.03]); break;
    case 'captain': k.add(G.cyl(0.9, 1.1), 0xc8963c, [0, hand + 0.05, 0.17], [0.045, 0.3, 0.045], [Math.PI / 2, 0, 0]); k.add(G.box(), 0x5c3424, [0, hand - 0.03, 0.05], [0.05, 0.14, 0.07], [0.4, 0, 0]); break;
    case 'teller': for (const s of [-1, 1]) k.add(G.box(), 0xfff3d6, [s * 0.1, hand + 0.1, 0.17], [0.2, 0.26, 0.03], [-0.5, s * 0.35, 0]); k.add(G.box(), 0x8c2f2a, [0, hand + 0.09, 0.15], [0.42, 0.28, 0.02], [-0.5, 0, 0]); break;
    case 'puppet': k.add(G.cyl(), 0xc8963c, [0, hand + 0.2, 0.12], [0.014, 0.5, 0.014]); k.add(G.ball(10), 0x2fa89c, [0, hand + 0.55, 0.12], [0.12, 0.17, 0.02]); k.add(G.ball(10), 0xf0bf95, [0, hand + 0.77, 0.12], [0.08, 0.09, 0.02]); k.add(G.cone(8), 0xc83c3c, [0, hand + 0.9, 0.12], [0.08, 0.14, 0.02]); break;
    case 'simit': k.add(G.ring(0.34), 0xc8742c, [0, hand + 0.02, 0.1], 0.12, [0, 0.5, 0]); break;
  }
  const g = k.build(cloth(), 0.018);
  g.position.set(side * 0.25 * (L.fat ?? 1), 0.92, 0);
  return g;
}
let clothMat;
const cloth = () => (clothMat ??= toon({ rim: 0.42 }));

/** 離開的人變成貓，坐在石階上看完整局。 */
export function makeCat(color = 0xf2943c) {
  const k = new Kit();
  k.add(G.ball(16), color, [0, 0.25, -0.02], [0.2, 0.27, 0.22]);
  k.add(G.ball(16), color, [0, 0.6, 0.08], [0.21, 0.18, 0.18]);
  k.add(G.ball(12), 0xfff3e2, [0, 0.28, 0.14], [0.12, 0.17, 0.1]);
  for (const s of [-1, 1]) {
    k.add(G.cone(6), color, [s * 0.12, 0.8, 0.06], [0.07, 0.14, 0.05], [0, 0, -s * 0.15]);
    k.add(G.cone(6), 0xf0a0a0, [s * 0.12, 0.79, 0.085], [0.04, 0.09, 0.03], [0, 0, -s * 0.15]);
    k.add(G.ball(8), 0xfff3e2, [s * 0.09, 0.05, 0.17], [0.07, 0.05, 0.1]);
    k.add(G.ball(10), 0xc8f07c, [s * 0.085, 0.63, 0.235], [0.045, 0.055, 0.025]);
    k.add(G.ball(8), 0x1a1530, [s * 0.085, 0.63, 0.255], [0.016, 0.045, 0.016]);
  }
  k.add(G.ball(6), 0xe87c7c, [0, 0.565, 0.265], [0.025, 0.018, 0.02]);
  const g = new THREE.Group();
  g.add(k.build(cloth(), 0.016));
  const t = new Kit();
  t.add(G.ring(0.16, 0.6), color, [-0.24, 0, 0], [0.24, 0.26, 0.3], [0, 0, -0.2]);
  const tail = t.build(cloth(), 0.014);
  tail.position.set(-0.12, 0.2, -0.16);
  g.add(tail);
  g.userData.tail = tail;
  return g;
}
export const CAT_COLORS = [0xf2943c, 0x4c4454, 0xe8dcc8, 0x9c8c84, 0xc87c4c, 0x6c6474, 0xf7efe0, 0xb86c3c, 0x7c7088, 0xe0b070, 0x3c3444, 0xd0a888];

export class Folk {
  constructor(id) {
    const L = LOOK[id];
    this.id = id;
    this.root = new THREE.Group();
    this.live = new THREE.Group();
    this.root.add(this.live);
    const b = new Kit();
    body(b, id);
    this.body = b.build(cloth(), 0.02);
    const h = new Kit();
    const skin = SKIN[L.skin];
    h.add(G.ball(24), skin, [0, HY, 0], [R, R * 0.97, R]);
    for (const s of [-1, 1]) h.add(G.ball(8), skin, [s * R * 0.99, HY - 0.05, 0], [0.06, 0.09, 0.07]);
    h.add(G.ball(8), skin, [0, HY - 0.07, R * 1.0], [0.045, 0.05, 0.055]);
    HATS[id](h, L);
    const hm = h.build(cloth(), 0.021);
    hm.position.y = -1.0;
    this.head = new THREE.Group();
    this.head.position.y = 1.0;
    this.head.add(hm);
    this.tex = drawFaces(L.eye, '#' + new THREE.Color(L.hair).multiplyScalar(0.6).getHexString());
    this.tex.repeat.set(0.25, 0.5);
    this.face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }));
    this.face.position.y = HY - 1.0;
    this.face.scale.y = 0.97;
    this.face.renderOrder = 2;
    this.head.add(this.face);
    this.armR = arm(id, 1);
    this.armL = arm(id, -1);
    this.live.add(this.body, this.head, this.armL, this.armR);
    this.big = L.big ?? 1;
    this.tall = (id === 'simit' ? 2.3 : 2.05) * this.big;
    this.live.scale.setScalar(this.big);
    this.t = Math.random() * 10;
    this.blinkAt = 1 + Math.random() * 3;
    this.mood = 'calm';
    this.turn = 0; // 頭轉向
    this.act = null;
    this.setFace('calm');
  }
  setFace(f) {
    if (this.now === f) return;
    this.now = f;
    const i = FACES.indexOf(f);
    this.tex.offset.set((i % 4) * 0.25, 0.5 - Math.floor(i / 4) * 0.5);
  }
  /** 動作：hop talk point walk shock cheer grab fly lie shiver raise */
  play(name, hold = false) { this.act = name ? { name, t: 0, hold } : null; }
  update(dt) {
    this.t += dt;
    const t = this.t;
    this.blinkAt -= dt;
    if (this.blinkAt < -0.12) this.blinkAt = 2 + Math.random() * 4;
    const A = this.act;
    this.setFace(A?.face ?? (this.blinkAt < 0 && this.mood === 'calm' ? 'blink' : this.mood));
    const br = Math.sin(t * 2.1);
    let y = 0, rx = 0, rz = 0, sx = 1 - br * 0.006, sy = 1 + br * 0.011, hx = this.mood === 'sleep' ? 0.32 : 0, hy = this.turn + Math.sin(t * 0.7) * 0.05, hz = Math.sin(t * 0.9) * 0.025;
    let aL = 0.16 + br * 0.02, aR = aL, fL = 0, fR = -0.12;
    if (A) {
      A.t += dt;
      const k = A.t;
      const end = (d) => { if (k > d && !A.hold) this.act = null; };
      switch (A.name) {
        case 'hop': { const p = Math.min(1, k / 0.4); y = Math.sin(p * Math.PI) * 0.28; sy *= p < 0.15 || p > 0.88 ? 0.88 : 1.05; aL = aR = 0.9; A.face = 'happy'; end(0.42); break; }
        case 'talk': hx = Math.sin(k * 11) * 0.055; hz += Math.sin(k * 5) * 0.06; fR = -0.7 + Math.sin(k * 7) * 0.35; aR = 0.35; y = Math.abs(Math.sin(k * 8)) * 0.025; end(2.2); break;
        case 'point': fR = -1.5 * Math.min(1, k / 0.18); aR = 0.05; rx = 0.05; A.face = 'stern'; end(1.8); break;
        case 'cheer': { const p = (k % 0.46) / 0.46; y = Math.sin(p * Math.PI) * 0.3; fL = fR = -2.8; aL = aR = 0.35; A.face = 'happy'; end(3); break; }
        case 'walk': { const p = k * 8.5; fL = Math.sin(p) * 0.7; fR = -Math.sin(p) * 0.7; y = Math.abs(Math.sin(p)) * 0.055; rz = Math.sin(p) * 0.045; break; }
        case 'shock': { const e = Math.exp(-5 * k); sy *= 1 + 0.18 * e * Math.cos(k * 24); y = 0.16 * e; aL = aR = 0.95; fL = fR = -0.5; A.face = 'shock'; end(1.6); break; }
        case 'shiver': rz = Math.sin(k * 46) * 0.022; aL = aR = 0.1; fL = fR = -0.9; A.face = 'shock'; end(9); break;
        case 'grab': { const p = Math.min(1, k / 0.16); fL = fR = -2.6 * p; aL = aR = 0.4; rx = 0.3 * p; A.face = 'sly'; end(2); break; }
        case 'swing': { const w = Math.min(1, k / 0.3), s = THREE.MathUtils.clamp((k - 0.42) / 0.07, 0, 1); fR = -2.9 * w + 4.1 * s; aR = 0.45 - s * 0.6; rx = -0.18 * w + 0.5 * s; A.face = 'sly'; end(1.4); break; }
        case 'raise': fR = -2.9 * Math.min(1, k / 0.25); aR = 0.1; end(2.4); break;
        case 'fly': rx = -0.9; aL = aR = 1.8; fL = fR = -0.5; A.face = 'shock'; break;
        case 'lie': rx = -Math.PI / 2; y = 0.24; aL = aR = 1.25; A.face = 'blink'; break;
        case 'sad': hx = 0.3; fL = fR = 0; A.face = 'sad'; end(3); break;
      }
    }
    this.live.position.y = y;
    this.live.scale.set(sx * this.big, sy * this.big, sx * this.big);
    this.live.rotation.set(rx, 0, rz);
    this.head.rotation.set(hx + br * 0.01, hy, hz);
    this.armL.rotation.set(fL, 0, -aL);
    this.armR.rotation.set(fR, 0, aR);
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => { if (o.isMesh && o.geometry !== faceGeo) o.geometry.dispose(); });
    this.tex.dispose();
    this.face.material.dispose();
  }
}

/** 開場時替每個人拍半身照，給名牌、身分卡和過場用。 */
export function portrait(renderer, id, { size = 256, mood = 'calm', full = false, light = 0x8fd0ff } = {}) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x5a5a9c, 1.9));
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.6);
  sun.position.set(-2, 3, 4);
  const back = new THREE.DirectionalLight(light, 2.4);
  back.position.set(2.5, 1.5, -2.5);
  scene.add(sun, back);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  if (full) { cam.position.set(0.7, 1.4, 6.4); cam.lookAt(0.05, 1.12, 0); } else { cam.position.set(0.55, 1.55, 3.9); cam.lookAt(0, 1.44, 0); }
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const f = new Folk(id);
  f.mood = mood;
  f.turn = 0.05;
  f.update(0.01);
  if (full) f.armR.rotation.set(['lamper', 'ferry', 'fisher', 'granny'].includes(id) ? 0.02 : -0.75, 0, 0.35);
  scene.add(f.root);
  const old = { c: renderer.getClearColor(new THREE.Color()), a: renderer.getClearAlpha(), tm: renderer.toneMapping };
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  const px = new Uint8Array(size * size * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
  renderer.setRenderTarget(null);
  renderer.setClearColor(old.c, old.a);
  renderer.toneMapping = old.tm;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  for (let r = 0; r < size; r++) for (let q = 0; q < size; q++) {
    const a = ((size - 1 - r) * size + q) * 4, b = (r * size + q) * 4, al = px[a + 3] || 1;
    for (let j = 0; j < 3; j++) img.data[b + j] = Math.min(255, (px[a + j] * 255) / al);
    img.data[b + 3] = px[a + 3];
  }
  x.putImageData(img, 0, 0);
  f.dispose();
  rt.dispose();
  return c.toDataURL('image/png');
}
export const ALL_IDS = Object.keys(LOOK);
