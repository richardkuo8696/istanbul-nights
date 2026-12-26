// 開場時把 3D 小東西拍成圖示：人像、貨物、工具、老燈。
import * as THREE from 'three';
import { Kit, G, toon } from './kit.js';
import { Cart, goodMesh, makeCamel } from './town.js';
import { Folk, portrait } from './folk.js';
import { GOOD_IDS, LOOK_IDS, TOOL_IDS } from '../data.js';

function shoot(renderer, obj, size = 128) {
  const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffeedd, 0x6a6aac, 2.1)); const sun = new THREE.DirectionalLight(0xffe2b8, 2.6); sun.position.set(-2, 3, 4); s.add(sun, obj);
  const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
  const cam = new THREE.PerspectiveCamera(24, 1, 0.01, 60), d = (r / Math.sin(0.209)) * 0.92; cam.position.set(c.x + d * 0.42, c.y + d * 0.36, c.z + d * 0.83); cam.lookAt(c);
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }), old = [renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()], px = new Uint8Array(size * size * 4);
  renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); renderer.setRenderTarget(null); renderer.setClearColor(...old); rt.dispose(); obj.removeFromParent();
  const e = document.createElement('canvas'); e.width = e.height = size; const x = e.getContext('2d'), img = x.createImageData(size, size);
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) { const p = ((size - 1 - i) * size + j) * 4, q = (i * size + j) * 4, al = px[p + 3] || 1; for (let k = 0; k < 3; k++) img.data[q + k] = Math.min(255, (px[p + k] * 255) / al); img.data[q + 3] = px[p + 3]; }
  x.putImageData(img, 0, 0); return e.toDataURL();
}
const tool = {
  cart() { const c = new Cart(0x2fb8c8); c.load({ coffee: 2, tile: 1, rose: 0, rug: 2 }); c.root.rotation.y = 0.5; return c.root; },
  pony() { const k = new Kit(), c = 0xa8683c, m = 0x4c2c20; k.add(G.ball(14), c, [0, 1.05, 0], [0.36, 0.38, 0.68]); for (const [a, b] of [[-0.2, 0.42], [0.2, 0.42], [-0.2, -0.42], [0.2, -0.42]]) { k.add(G.cyl(1, 0.75, 8), c, [a, 0.45, b], [0.1, 0.9, 0.1]); k.add(G.cyl(1, 1, 8), m, [a, 0.06, b], [0.11, 0.13, 0.11]); } k.add(G.cyl(0.8, 1.1, 10), c, [0, 1.48, 0.62], [0.17, 0.75, 0.2], [0.55, 0, 0]); k.add(G.ball(12), c, [0, 1.88, 0.92], [0.2, 0.2, 0.33], [0.3, 0, 0]); k.add(G.ball(10), 0xf3e2c8, [0, 1.78, 1.18], [0.14, 0.13, 0.13]); for (const s of [-1, 1]) { k.add(G.ball(8), 0x1a1530, [s * 0.18, 1.95, 1.0], 0.045); k.add(G.cone(6), c, [s * 0.1, 2.12, 0.78], [0.06, 0.18, 0.05]); } for (let i = 0; i < 5; i++) k.add(G.ball(8), m, [0, 2.02 - i * 0.17, 0.68 - i * 0.12], [0.08, 0.15, 0.13]); k.add(G.ball(8), m, [0, 0.95, -0.74], [0.1, 0.42, 0.1], [0.3, 0, 0]); k.add(G.box(0.12), 0xc8342c, [0, 1.38, -0.05], [0.6, 0.12, 0.5]); k.add(G.box(0.05), 0xf0c060, [0, 1.41, -0.05], [0.62, 0.05, 0.36]); return k.build(toon({ rim: 0.3 }), 0.022); },
  sign() { const k = new Kit(); k.add(G.cyl(), 0x7c4c34, [-0.7, 0.9, 0], [0.07, 1.9, 0.07]); k.add(G.cyl(), 0x7c4c34, [0, 1.75, 0], [0.06, 1.5, 0.06], [0, 0, Math.PI / 2]); k.add(G.box(0.1), 0x1f5c78, [0.1, 1.05, 0], [1.3, 0.85, 0.12]); k.add(G.box(0.08), 0xf0c04c, [0.1, 1.05, -0.01], [1.42, 0.97, 0.1]); for (const x of [-0.4, 0.6]) k.add(G.cyl(), 0x2a2438, [x, 1.6, 0], [0.02, 0.3, 0.02]); k.add(G.cyl(1, 1, 5), 0xf0c04c, [0.1, 1.05, 0.07], [0.27, 0.04, 0.27], [Math.PI / 2, 0, 0]); k.add(G.cyl(1, 1, 5), 0xfff0c0, [0.1, 1.05, 0.1], [0.14, 0.04, 0.14], [Math.PI / 2, 0, 0]); return k.build(toon({ rim: 0.3 }), 0.02); },
  helper() { const f = new Folk('simit'); f.mood = 'happy'; f.update(0.01); f.armR.rotation.set(-2.6, 0, 0.3); f.root.rotation.y = 0.35; return f.root; },
  teapot() { const k = new Kit(), c = 0xc8703c; k.add(G.ball(18), c, [0, 0.45, 0], [0.5, 0.42, 0.5]); k.add(G.cyl(0.8, 1, 16), c, [0, 0.85, 0], [0.32, 0.2, 0.32]); k.add(G.cap(0.5, 16), 0xe0944c, [0, 0.95, 0], [0.27, 0.17, 0.27]); k.add(G.ball(8), 0xf0c04c, [0, 1.17, 0], 0.07); k.add(G.cyl(0.55, 1, 10), c, [0.62, 0.7, 0], [0.12, 0.6, 0.12], [0, 0, -0.75]); k.add(G.ring(0.14, 0.62), 0x5c3828, [-0.5, 0.6, 0], [0.3, 0.32, 0.3], [0, 0, 1.2]); k.add(G.cyl(1, 1, 18), 0xe0944c, [0, 0.06, 0], [0.32, 0.12, 0.32]); k.add(G.ring(0.05), 0xf0c04c, [0, 0.47, 0], [0.5, 0.5, 0.6], [Math.PI / 2, 0, 0]); return k.build(toon({ rim: 0.4 }), 0.018); },
};
export const pics = {};
export async function takeSnaps(renderer) {
  const rest = () => new Promise((r) => setTimeout(r));
  for (const l of LOOK_IDS) { pics[l] = portrait(renderer, l, { size: 176, mood: 'happy', light: 0xffc890 }); await rest(); }
  for (const g of GOOD_IDS) pics[g] = shoot(renderer, goodMesh(g), 112);
  for (const t of TOOL_IDS) { pics[t] = shoot(renderer, tool[t](), 176); await rest(); }
}
