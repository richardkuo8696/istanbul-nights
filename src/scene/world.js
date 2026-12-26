// 3D 世界：可以走進去的城市、晚上的廣場、天色、鏡頭與每一段演出。
import * as THREE from 'three';
import { makeSky, makeWater, Particles, Birds } from './fx.js';
import { makePlaza, makeTower, makeFerry, makeSkyline, ROW } from './city.js';
import { makeTown, onRoad, SPOTS, Cart, goodMesh, HARBOR } from './town.js';
import { Folk, makeCat } from './folk.js';
import { glow, canvasTexture, G, toon, Kit } from './kit.js';
import { COLORS as HUES, GOOD_IDS } from '../data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, clamp, smoothstep } = THREE.MathUtils;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const soft = (t) => t * t * (3 - 2 * t);
const outQ = (t) => 1 - (1 - t) ** 3;
const lin = (t) => t;

const MOODS = {
  night: { top: '#060b22', mid: '#15316a', low: '#3b7c9c', orb: '#fff1cc', deep: '#0a2340', far: '#245a78', glint: '#ffe9b8', hemi: '#8094e8', soil: '#4c3868', hi: 1.25, sun: '#a0b8ff', si: 1.1, lit: 1, star: 1, back: '#1d4468', front: '#0f2748', fog: '#1b4260' },
  dawn: { top: '#4878b8', mid: '#f0a890', low: '#ffe4b0', orb: '#fff0c0', deep: '#2c7c98', far: '#e8b8a0', glint: '#fff0c8', hemi: '#ffe4d4', soil: '#8c6c7c', hi: 1.75, sun: '#ffd49c', si: 2.4, lit: 0.45, star: 0, back: '#c89498', front: '#8c6484', fog: '#e8bca8' },
  day: { top: '#2c86c8', mid: '#86d0e0', low: '#fff0cc', orb: '#fffbe6', deep: '#127a94', far: '#7cc8d0', glint: '#ffffff', hemi: '#e0f0ff', soil: '#a88c74', hi: 1.8, sun: '#ffeac0', si: 2.6, lit: 0.12, star: 0, back: '#88bccc', front: '#5c94a4', fog: '#b8dce0' },
  dusk: { top: '#2a1c5c', mid: '#c44c68', low: '#ffb05c', orb: '#ffe09c', deep: '#3c3068', far: '#e07c5c', glint: '#ffd890', hemi: '#ffc0b0', soil: '#5c4070', hi: 1.55, sun: '#ff9c68', si: 2.3, lit: 0.9, star: 0.25, back: '#843c64', front: '#4c2450', fog: '#b85c68' },
  fog: { top: '#9cb4c0', mid: '#c4d4d8', low: '#e4e8e0', orb: '#fffbe6', deep: '#5c8c9c', far: '#c4d4d8', glint: '#ffffff', hemi: '#e8f0f4', soil: '#a0a0a0', hi: 2.1, sun: '#fff4e0', si: 1.1, lit: 0.5, star: 0, back: '#b0c4cc', front: '#94acb4', fog: '#c8d6d8' },
  rain: { top: '#3c5470', mid: '#6c8ca0', low: '#a8bcc0', orb: '#dce8ec', deep: '#1c5068', far: '#7ca0ac', glint: '#dcf0f4', hemi: '#c0d4ec', soil: '#5c5c74', hi: 1.7, sun: '#c8d8f0', si: 1.1, lit: 0.6, star: 0, back: '#5c7c90', front: '#3c5c70', fog: '#8ca8b4' },
};
const HUE = ['top', 'mid', 'low', 'orb', 'deep', 'far', 'glint', 'hemi', 'soil', 'sun', 'back', 'front', 'fog'];
const NUMS = ['hi', 'si', 'lit', 'star'];

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.mobile = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.autoUpdate = false;
    this.ratio = this.full = this.#best(); this.fps = 60;
    canvas.addEventListener('webglcontextrestored', () => { this.renderer.shadowMap.needsUpdate = true; this.resize(); });
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x1b4260, 22, 120);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 700);
    this.people = []; this.walkers = []; this.guests = new Map();
    this.tweens = new Set(); this.time = 0; this.slow = 1; this.shake = 0;
    this.view = 'home'; // home 首頁、plaza 廣場、map 俯瞰、walk 跟著走、place 在某個地方、shot 過場
    this.pan = V(0, 0, 0); this.zoom = 1; this.inset = { top: 0, bottom: 0, right: 0 }; this.ins = { top: 0, bottom: 0, right: 0 };
    this.pos = V(0, 3, 14); this.look = V(0, 2, 0); this.fov = 40; this.speed = 2.8;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.onFrame = () => {};
    this.now = {};
    for (const c of HUE) this.now[c] = new THREE.Color(MOODS.dusk[c]);
    for (const n of NUMS) this.now[n] = MOODS.dusk[n];
    this.mood = 'dusk'; this.gen = 0;
  }

  #best() { const d = devicePixelRatio || 1; return this.save ? Math.min(d, 1) : Math.min(d, this.mobile ? 1.75 : 2); }
  /** 省電：畫素少一點、每秒 30 張 */
  setSave(on) { if (this.save === on) return; this.save = on; this.ratio = this.full = this.#best(); this.fps = 60; if (this.sky) { this.resize(); this.cut = false; } }

  build() {
    const s = this.scene;
    this.sky = makeSky(); s.add(this.sky.mesh);
    this.skyline = makeSkyline(); s.add(this.skyline.group);
    this.water = makeWater(); s.add(this.water.mesh);
    this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight();
    this.sun.position.set(-26, 40, 26); this.sun.target.position.set(1, 0, 0);
    Object.assign(this.sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 120 });
    this.sun.shadow.mapSize.setScalar(this.mobile ? 2048 : 4096); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.05;
    this.point = [new THREE.PointLight(0xffa850, 0, 14, 1.4), new THREE.PointLight(0xffa850, 0, 14, 1.4)];
    s.add(this.hemi, this.sun, this.sun.target, ...this.point);
    this.plaza = makePlaza();
    this.tower = makeTower(); this.tower.group.position.set(15, -1.9, -52);
    this.ferry = makeFerry(); this.ferry.group.position.set(-30, -1.6, -44);
    this.town = makeTown(!this.mobile); this.town.group.visible = false;
    s.add(this.plaza.group, this.tower.group, this.ferry.group, this.town.group);
    this.fx = new Particles(this.mobile ? 500 : 900); s.add(this.fx.points);
    this.gulls = new Birds(12).color(0xfffaf0); s.add(this.gulls.mesh);
    this.pick = glow(0xffd27a, 2.4, 0.0); s.add(this.pick);
    // 會動的箭頭，標出選好的地方
    const k = new Kit(); k.add(G.cone(4), 0xffc83c, [0, 0, 0], [0.7, 1.3, 0.7], [Math.PI, 0, 0]); k.add(G.ball(10), 0xfff0c0, [0, 1.05, 0], 0.3);
    this.arrow = k.build(toon({ rim: 0.2 }), 0.05); this.arrow.visible = false; this.town.group.add(this.arrow);
    // 點亮的燈：每個地方九盞，誰賺到的就亮誰的顏色
this.lamps = this.town.lamps;
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial(), this.lamps.length);
    this.caps = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.16, 8), toon({ vertexColors: false, color: 0xb8863c }), this.lamps.length);
    this.lamps.forEach((l, i) => { this.#bulb(i, 0.15, 0x54607c); });
    this.town.group.add(this.bulbs, this.caps);
    this.blobTex = canvasTexture(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    this.blobGeo = new THREE.PlaneGeometry(1.25, 1.0);
    this.cat = makeCat(0xf2943c); this.cat.visible = false; this.town.group.add(this.cat);
    this.#stage('plaza');
    this.setMood('dusk', true);
    this.resize();
    this.#touch();
    addEventListener('resize', () => { this.resize(); this.update(0); this.renderer.render(this.scene, this.camera); });
    document.addEventListener('visibilitychange', () => !document.hidden && this.wake());
    this.wake();
  }
  #blob() { const b = new THREE.Mesh(this.blobGeo, new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false })); b.rotation.x = -Math.PI / 2; b.renderOrder = 1; return b; }
  #stage(n) {
    if (this.stage === n) return;
    this.stage = n;
    const town = n === 'town';
    this.town.group.visible = town; this.plaza.group.visible = this.tower.group.visible = this.ferry.group.visible = !town;
    this.water.mesh.position.y = town ? HARBOR : -1.7;
    this.sun.castShadow = town; this.renderer.shadowMap.needsUpdate = true;
    if (town) this.sun.position.set(-26, 40, 26); else this.sun.position.set(-6, 9, 8);
    this.cut = true; this.fx.clear();
    this.point.forEach((p) => { p.intensity = 0; });
  }

  // ── 天色 ──
  setMood(m, snap = false) { this.mood = m; if (snap) { for (const c of HUE) this.now[c].set(MOODS[m][c]); for (const n of NUMS) this.now[n] = MOODS[m][n]; } }
  #light(dt) {
    const k = 1 - Math.exp(-dt * 1.3), T = MOODS[this.mood], N = this.now;
    for (const c of HUE) N[c].lerp(TMP.set(T[c]), k);
    for (const n of NUMS) N[n] = lerp(N[n], T[n], k);
    const u = this.sky.u;
    u.top.value.copy(N.top); u.mid.value.copy(N.mid); u.low.value.copy(N.low); u.orb.value.copy(N.orb); u.night.value = N.star; u.t.value = this.time;
    const w = this.water.u;
    w.deep.value.copy(N.deep); w.far.value.copy(N.far); w.glint.value.copy(N.glint); if (this.view === 'map' || this.view === 'chase') { w.far.value.lerp(N.deep, 0.86); w.glint.value.multiplyScalar(0.03); } w.lamp.value = N.lit; w.t.value = this.time;
    this.hemi.color.copy(N.hemi); this.hemi.groundColor.copy(N.soil); this.hemi.intensity = N.hi;
    this.sun.color.copy(N.sun); this.sun.intensity = N.si;
    this.scene.fog.color.copy(N.fog);
    const far = this.view === 'map' || this.view === 'chase' ? this.pos.distanceTo(this.look) : 0, thick = this.mood === 'fog';
    this.scene.fog.near = far + (thick ? 6 : 26); this.scene.fog.far = far + (thick ? 62 : 150);
    const [B, F] = this.skyline.layers;
    B.mat.color.copy(N.back); F.mat.color.copy(N.front); B.lm.opacity = N.lit ** 3 * 0.75; F.lm.opacity = N.lit ** 3;
    if (this.stage === 'plaza') this.point.forEach((p, i) => { p.color.set(0xffa04c); p.position.set(i ? 5.5 : -5.5, 4.6, 5.2); p.intensity = N.lit ** 2 * 30; p.distance = 22; });
    else { const q = SPOTS[this.placeId]; this.point.forEach((p, i) => { p.color.set(0xffb060); if (q) p.position.set(q[0] + (i ? 3.2 : -3.2), 3.4, q[1] + 1.6); p.intensity = q && (this.view === 'place' || this.view === 'walk') ? N.lit ** 2 * 13 : 0; p.distance = 14; }); }
    const on = 0.45 + N.lit * 0.55;
    for (const p of [this.plaza, this.town, this.tower, this.ferry]) { p.litMat.color.setScalar(on); for (const m of p.extraLit ?? []) m.color.setScalar(on); for (const h of p.halo) h.material.opacity = h.userData.o * N.lit * (0.92 + Math.sin(this.time * 3 + h.position.x * 5) * 0.08); }
    for (const l of this.lamps) if (l.halo) l.halo.material.opacity = (0.3 + N.lit * 0.55) * (0.9 + Math.sin(this.time * 2.4 + l.p.x) * 0.1);
  }

  // ══ 廣場：大廳、夜市拍賣、結局 ══
  get portrait() { return this.h > this.w * 1.02; }
  seats(n) {
    const pt = this.portrait, per = pt ? (n <= 4 ? 2 : 3) : Math.max(1, n), rows = Math.ceil(n / per) || 1;
    const gap = pt ? 1.75 : n <= 4 ? 2.5 : 2.15, out = [];
    let left = n;
    for (let r = 0; r < rows; r++) { const m = Math.min(left, Math.ceil(left / (rows - r))); left -= m; for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * gap; out.push(V(x, r * ROW.y, 1.75 - r * ROW.z)); } }
    this.span = { rows, half: ((per - 1) / 2) * gap + (pt ? 0.9 : 1.6) };
    return out;
  }
  /** list: [{key, look, lamps}]，依座位順序 */
  setPeople(list) {
    this.list = list;
    const old = new Map(this.people.map((p) => [p.key, p])), seats = this.seats(list.length);
    this.people = list.map((d, i) => {
      let p = old.get(d.key);
      if (p && p.look !== d.look) { this.#drop(p); p = null; }
      old.delete(d.key);
      if (!p) {
        p = { key: d.key, look: d.look, folk: new Folk(d.look), blob: this.#blob(), bulbs: [] };
        this.plaza.group.add(p.folk.root, p.blob); p.folk.root.position.copy(seats[i]);
        p.folk.play('hop');
        if (this.stage === 'plaza') this.fx.burst(seats[i].clone().setY(seats[i].y + 0.3), { n: 12, color: ['#ffd27a', '#7ce0e8'], speed: 1.6, size: 0.22, life: 0.7 });
      }
      p.seat = seats[i]; p.i = i; this.setLamps(p, d.lamps ?? 0);
      return p;
    });
    for (const p of old.values()) this.#drop(p);
  }
  #drop(p) { p.folk.dispose(); p.blob.removeFromParent(); p.bulbs.forEach((b) => b.removeFromParent()); }
  /** 頭頂上的燈弧：點亮幾盞就有幾顆 */
  setLamps(p, n) {
    while (p.bulbs.length > n) p.bulbs.pop().removeFromParent();
    while (p.bulbs.length < n) { const b = new THREE.Group(), m = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: HUES[p.i] ?? HUES[0] })); m.scale.setScalar(0.15); b.add(m, glow(HUES[p.i] ?? "#ffd27a", 1.0, 0.6)); this.plaza.group.add(b); p.bulbs.push(b); }
  }
  person(i) { return this.people[i] ?? null; }
  act(i, name, hold) { (this.stage === 'plaza' ? this.person(i)?.folk : this.walkers[i]?.folk)?.play(name, hold); }
  zoomOn(i) { this.zoomTo = i; }

  // ══ 城市 ══
  /** 依遊戲狀態擺好貨、客人、商人。moving 時不動商人的位置。 */
  setTown(v, { keep = false } = {}) {
    this.data = v;
    v.players.forEach((p, i) => {
      let w = this.walkers[i];
      if (w && w.look !== p.look) { w.folk.dispose(); w.cart.dispose(); w.blob.removeFromParent(); w = null; }
      if (!w) { w = this.walkers[i] = { look: p.look, folk: new Folk(p.look), cart: new Cart(HUES[i]), blob: this.#blob(), pos: V(0, 0, 0), dir: 0, scale: 1, i }; w.blob.scale.set(1.5, 1.5, 1); this.town.group.add(w.folk.root, w.cart.root, w.blob); w.fresh = true; }
      w.cart.load(p.goods);
      if (!keep || w.fresh) { w.at = p.at; w.fresh = false; }
    });
    while (this.walkers.length > v.players.length) { const w = this.walkers.pop(); w.folk.dispose(); w.cart.dispose(); w.blob.removeFromParent(); }
    for (const g of GOOD_IDS) this.town.stock[g].forEach((m, i) => { m.visible = i < v.stock[g]; });
    const seen = new Set();
    for (const g of v.guests) { seen.add(g.id); if (this.guests.has(g.id)) continue; const f = new Folk(g.look), [x, z] = SPOTS[g.at], b = this.#blob(); f.root.position.set(x + 3.1, 0, z - 0.55); f.root.rotation.y = -0.35; b.position.set(x + 3.1, 0.03, z - 0.53); this.town.group.add(f.root, b); f.play('hop'); this.guests.set(g.id, { folk: f, at: g.at, blob: b }); }
    for (const [id, q] of this.guests) if (!seen.has(id) && !q.leaving) { q.leaving = true; const x0 = q.folk.root.position.x; q.folk.play('walk'); q.folk.root.rotation.y = Math.PI / 2; this.tween(1.4, (t) => { q.folk.root.position.x = x0 + t * 3; q.blob.position.x = x0 + t * 3; q.folk.root.scale.setScalar(1 - Math.max(0, t - 0.75) * 4); }, lin).then(() => { q.folk.dispose(); q.blob.removeFromParent(); this.guests.delete(id); }); }
    if (!keep) this.#line();
    if (v.cat && v.cat !== this.catAt) { this.catAt = v.cat; const [x, z] = SPOTS[v.cat]; this.cat.visible = true; this.cat.position.set(x - 3.4, 0, z + 0.9); }
  }
  /** 同一個地方的人排成一排；自己站中間 */
  #line() {
    for (const id of Object.keys(SPOTS)) {
      const here = this.walkers.filter((w) => w.at === id), me = here.findIndex((w) => w.i === this.data.you);
      if (me > 0) here.splice(Math.floor(here.length / 2), 0, here.splice(me, 1)[0]);
      const gap = here.length > 4 ? 1.45 : here.length > 2 ? 1.75 : 2.3;
      here.forEach((w, j) => { w.slot = V(SPOTS[id][0] + (j - (here.length - 1) / 2) * gap - (here.length > 1 ? 0.3 : 0.4), 0, SPOTS[id][1] + 0.35 + (j % 2) * 0.35); w.dir = 0; });
      const g = this.guestAt(id); if (g) g.x = SPOTS[id][0] + Math.max(3.1, here.length ? (here.length - 1) / 2 * gap + 1.35 : 0);
    }
    this.crowd = this.walkers.filter((w) => w.at === this.placeId).length;
  }
  showMap(snap = false) { this.close = null; this.#stage('town'); this.view = 'map'; this.placeId = null; this.speed = 2.6; this.focus(null); if (snap) this.cut = true; }
  showPlace(id) { this.close = null; this.#stage('town'); this.view = 'place'; this.placeId = id; this.speed = 3.2; this.crowd = this.walkers.filter((w) => w.at === id).length; }
  showPlaza(home = false) { this.#stage('plaza'); this.view = home ? 'home' : 'plaza'; this.zoomTo = null; }
  mark(id) { this.marked = id; }
  /** 小螢幕選了地方，地圖就靠過去看清楚；沒選就回到全景 */
  focus(id) { if (id) { this.pan.set(SPOTS[id][0] * 0.8, 0, SPOTS[id][1] * 0.8); this.zoom = Math.max(this.zoom, 1.4); this.close1 = true; } else if (this.close1) { this.pan.set(0, 0, 0); this.zoom = 1; this.close1 = false; } this.speed = 4.5; }

  /** 每一格畫面都把人擺到規則引擎算出來的位置 */
  follow(players) {
    let moved = false, ferry = 0;
    this.walkers.forEach((w, i) => {
      const p = players[i]; if (!p) return;
      const going = !!p.seg;
      if (going) {
        const kind = onRoad(p.seg, p.s, TO, D), side = (((i * 5) % 6) / 5 - 0.5) * 1.3 * (kind === 'ferry' ? 0.3 : 1);
        TO.x += D.z * side; TO.z -= D.x * side;
        if (w.pos.distanceToSquared(TO) > 60) w.pos.copy(TO); else w.pos.lerp(TO, 0.35);
        w.head = lerpAngle(w.head ?? 0, Math.atan2(D.x, D.z), 0.25);
        w.sail = kind === 'ferry'; if (w.sail) { const b = this.town.boats[ferry++ % 6]; if (w.boat && w.boat !== b) w.boat.visible = false; w.boat = b; } else if (w.boat) { w.boat.visible = false; w.boat = null; }
      } else if (w.boat) { w.boat.visible = false; w.boat = null; w.sail = false; }
      const step = going && p.frozen <= 0 ? 'walk' : null;
      if (step !== w.step) { w.step = step; if (step) w.folk.play('walk'); else if (w.folk.act?.name === 'walk') w.folk.play(null); }
      if (step && !w.folk.act) w.folk.play('walk');
      if (w.at !== p.at) { w.at = p.at; moved = true; }
      w.going = going; w.fast = p.boost > 0;
    });
    if (moved) this.#line();
  }
  /** 開市時鏡頭跟著自己跑；拉遠可以看整座城 */
  showChase(snap = false) { this.#stage('town'); this.view = 'chase'; this.placeId = null; this.speed = 3.6; if (snap) { this.cut = true; } }
  get wide() { return this.view === 'chase' && this.zoom < 0.62; }
  toggleWide() { this.zoom = this.wide ? 1 : 0.45; }

  #bulb(n, r, c) { const { p } = this.lamps[n]; this.bulbs.setMatrixAt(n, M.makeScale(r, r, r).setPosition(p.x, p.y, p.z)); this.caps.setMatrixAt(n, M.makeTranslation(p.x, p.y + r + 0.04, p.z)); this.bulbs.setColorAt(n, TMP.set(c)); this.bulbs.instanceMatrix.needsUpdate = this.caps.instanceMatrix.needsUpdate = this.bulbs.instanceColor.needsUpdate = true; }
  /** 點亮城裡的一盞燈 */
  lightLamp(i, at, quiet = false) {
    const free = this.lamps.filter((l) => !l.on), l = free.find((x) => x.at === at) ?? free[Math.floor(Math.random() * free.length)];
    if (!l) return null;
    l.on = true;
    const n = this.lamps.indexOf(l), c = HUES[i];
    this.#bulb(n, 0.23, c);
    l.halo = glow(c, 1.7, 0.7); l.halo.position.copy(l.p); this.town.group.add(l.halo);
    if (!quiet) { this.fx.burst(l.p, { n: 34, color: [c, '#fff0c8', '#ffd27a'], speed: 2.6, size: 0.26, life: 1.1 }); l.halo.scale.setScalar(5); this.tween(0.9, (t) => l.halo.scale.setScalar(5 - 3.3 * t), outQ); }
    return l;
  }
  clearLamps() { this.lamps.forEach((l, n) => { if (l.on) { l.on = false; l.halo.removeFromParent(); l.halo = null; this.#bulb(n, 0.15, 0x54607c); } }); }
  /** 貨從這裡飛到那裡 */
  async toss(kind, from, to, n = 1, wait = null) {
    for (let k = 0; k < n; k++) {
      const m = kind === 'coin' ? new THREE.Mesh(COIN, COINM) : goodMesh(kind);
      this.scene.add(m);
      this.tween(0.6, (t) => { m.position.lerpVectors(from, to, t); m.position.y += Math.sin(t * Math.PI) * 1.3; m.rotation.set(t * 5, t * 7, 0); }, lin).then(() => { m.removeFromParent(); this.fx.burst(to, { n: 5, color: ['#ffd27a', '#fff0c8'], speed: 1.3, size: 0.16, life: 0.45 }); });
      if (wait) await wait(110);
    }
  }
  walkerAt(i, y = 0.9) { const w = this.walkers[i]; return w ? w.folk.root.position.clone().add(V(0, y, 0)) : V(0, 0, 0); }
  cartAt(i) { const w = this.walkers[i]; return w ? w.cart.root.position.clone().add(V(0, 0.8, 0)) : V(0, 0, 0); }
  spot(id, x = 0, y = 0, z = 0) { return V(SPOTS[id][0] + x, y, SPOTS[id][1] + z); }
  guestAt(id) { return [...this.guests.values()].find((g) => g.at === id && !g.leaving) ?? null; }

  // ══ 拍賣：廣場中央升起一盞老燈 ══
  async raiseLot(kind, wait) {
    this.lotG?.removeFromParent();
    const g = this.lotG = makeLot(kind); this.scene.add(g);
    this.tween(2.2, (t) => { g.position.set(0, this.lotY + 4 - t * 4, 1.6 - ((this.span?.rows ?? 1) - 1) * ROW.z); }, outQ).then(() => { g.userData.up = true; });
    this.fx.burst(V(0, this.lotY, 1.6), { n: 40, color: ['#ffd27a', '#fff0c8'], speed: 2, up: 1.5, size: 0.24, life: 1.6 });
    if (wait) await wait(900);
  }
  get lotY() { return 2.75 + ((this.span?.rows ?? 1) - 1) * ROW.y; }
  /** 得標：燈飛到那人頭上 */
  async giveLot(i, wait) {
    const g = this.lotG, p = this.person(i);
    if (!g) return;
    if (!p) { await this.tween(1, (t) => { g.position.y = this.lotY + t * 5; }); this.dropLot(); return; }
    const a = g.position.clone(), b = p.seat.clone().add(V(0, 2.7, 0.2)); g.userData.fly = true;
    await this.tween(1.1, (t) => { g.position.lerpVectors(a, b, t); g.position.y += Math.sin(t * Math.PI) * 1.4; g.scale.setScalar(1 - t * 0.45); }, ease);
    this.fx.burst(b, { n: 70, color: [HUES[i], '#ffffff', '#ffd27a'], speed: 4.6, size: 0.3, life: 1.3, g: 1.5 }); this.shake = 0.2;
    p.folk.play('cheer'); await wait(700); this.dropLot();
  }
  dropLot() { this.lotG?.removeFromParent(); this.lotG = null; }
  async fireworks(n, wait, cue = () => {}) {
    const gen = this.gen, town = this.stage === 'town';
    for (let i = 0; i < n && gen === this.gen; i++) { const c = ['#ffd27a', '#ff6c7c', '#7ce0e8', '#c89cff'][i % 4]; const p = town ? V((Math.random() - 0.5) * 40, 13 + Math.random() * 7, -18 - Math.random() * 12) : V((Math.random() - 0.5) * 17, 7.5 + Math.random() * 4, -14 - Math.random() * 8); cue('firework'); this.fx.burst(p, { n: 48, color: [c, '#ffffff'], speed: 5.8, size: 0.45, life: 1.5, g: 1.5 }); await wait(420 + Math.random() * 400); }
  }

  // ══ 螢幕座標 ══
  #screen(p) { A.copy(p).project(this.camera); return { x: (A.x * 0.5 + 0.5) * this.w, y: (0.5 - A.y * 0.5) * this.h, z: A.z }; }
  /** 地圖上地名牌的位置 */
  pin(id) { const [x, z] = SPOTS[id]; return this.#screen(B.set(x, 0.3, z + 1.6)); }
  roof(id) { const [x, z] = SPOTS[id]; return this.#screen(B.set(x, 5.4, z - 2)); }
  /** 名牌貼在頭上 */
  head(i) {
    if (this.stage === 'plaza') { const p = this.person(i); if (!p || this.view === 'home') return null; if (this.portrait && this.span?.rows > 1 && p.seat.y < 0.1) return this.#screen(B.copy(p.folk.root.position).add(V(0, 0.12, 0.3))); // 前排的名牌放腳邊，才不會蓋住後排的臉
      const n = Math.min(12, p.bulbs.length); return this.#screen(B.copy(p.folk.root.position).add(V(0, p.folk.tall + (n ? (n > 6 ? 0.78 : 0.48) : 0.06), 0))); }
    const w = this.walkers[i]; if (!w) return null;
    return this.#screen(B.copy(w.folk.root.position).add(V(0, w.folk.tall * w.scale + 0.1, 0)));
  }
  guestHead(id) { if (id === 'palace') { const [x, z] = SPOTS.palace; return this.#screen(B.set(x, 3.1, z - 2.6)); } const g = this.guestAt(id); return g ? this.#screen(B.copy(g.folk.root.position).add(V(0, g.folk.tall + 0.15, 0))) : null; }

  // ══ 鏡頭 ══
  #aim(pos, look) {
    const pt = this.portrait, asp = (this.w - this.ins.right) / this.h, vis = clamp((this.h - this.ins.top - this.ins.bottom) / this.h, 0.3, 1);
    const fit = (hw, hh, fov) => { const t = Math.tan((fov * Math.PI) / 360); return Math.max(hw / (t * asp), hh / (t * vis)); };
    if (this.view === 'home') { const a = Math.sin(this.time * 0.11); pos.set(a * 1.6, pt ? 4.6 : 4.1, pt ? 15.5 : 12.5); look.set(a * 0.5, pt ? 3.6 : 3.5, -20); this.fovTo = pt ? 56 : 44; return; }
    if (this.view === 'plaza') {
      const { rows, half } = this.span ?? { rows: 1, half: 4 }, mid = (rows - 1) / 2;
      this.fovTo = pt ? 46 : 38;
      const d = Math.max(fit(half, 2.1 + rows * 0.5, this.fovTo), 7), sway = Math.sin(this.time * 0.16) * 0.18;
      look.set(sway * 0.3, 1.8 + mid * ROW.y, 1.75 - mid * ROW.z); pos.set(sway, look.y + 0.5 + d * (pt ? 0.26 + mid * 0.2 : 0.1), look.z + d);
      const p = this.zoomTo !== null && this.zoomTo !== undefined ? this.person(this.zoomTo) : null;
      if (p) { look.copy(p.seat).add(V(0, 1.5, 0)); pos.copy(p.seat).add(V(0.4, 1.8, pt ? 7.4 : 5.6)); }
      return;
    }
    if (this.view === 'map') {
      this.fovTo = 34;
      const d = fit(pt ? 30 : 30, 23.5, 34) / this.zoom, tilt = pt ? 1.16 : 0.94;
      const lim = 1 - 1 / Math.max(1, this.zoom); this.pan.x = clamp(this.pan.x, -30 * lim - 2, 30 * lim + 2); this.pan.z = clamp(this.pan.z, -24 * lim - 2, 24 * lim + 2);
      look.set(1.2 + this.pan.x, 0, 0.6 + this.pan.z); pos.set(look.x, Math.sin(tilt) * d, look.z + Math.cos(tilt) * d);
      return;
    }
    if (this.view === 'chase') {
      const w = this.walkers[this.data?.you], far = fit(30, 23.5, 34), near = fit(pt ? 13.5 : 19, pt ? 12 : 11, 34), z = clamp((this.zoom - 0.45) / 0.55, 0, 1.6), k = soft(Math.min(1, z));
      this.fovTo = 34; const d = lerp(far, near, k) / Math.max(1, 1 + (z - 1) * 0.6), tilt = lerp(pt ? 1.16 : 0.94, 0.82, k);
      look.set(lerp(1.2, clamp((w?.pos.x ?? 0) * 0.86, pt ? -9 : -7, pt ? 9 : 7), k), 0, lerp(0.6, clamp((w?.pos.z ?? 0) * 0.86, -8, pt ? 4 : 5), k)); pos.set(look.x, Math.sin(tilt) * d, look.z + Math.cos(tilt) * d); return;
    }
    if (this.view === 'walk') {
      const w = this.walkers[this.data?.you];
      if (w) { this.walked += this.step ?? 0; this.speed = 3.4 + 11 * smoothstep(this.walked, 0.4, 1.8); const s = this.camHead = lerpAngle(this.camHead ?? w.head ?? 0, w.head ?? 0, 1 - Math.exp(-(this.step ?? 0) * 2.6)), back = (pt ? 7.6 : 6.2) * this.#room(w.pos, s, pt ? 7.6 : 6.2); this.fovTo = pt ? 62 : 52; pos.set(w.pos.x - Math.sin(s) * back, (w.pos.y ?? 0) + 3.7, w.pos.z - Math.cos(s) * back); look.set(w.pos.x + Math.sin(s) * 3, (w.pos.y ?? 0) + 1.3, w.pos.z + Math.cos(s) * 3); this.#dodge(pos); }
      return;
    }
    if (this.close !== undefined && this.close !== null && this.walkers[this.close]) { const w = this.walkers[this.close]; this.fovTo = pt ? 46 : 38; look.copy(w.pos).add(V(0.5, 2.1, 0)); pos.copy(w.pos).add(V(1.2, 1.7, pt ? 7.6 : 6.6)); return; }
    const [x, z] = SPOTS[this.placeId] ?? [0, 0], wide = 3.4 + Math.max(0, (this.crowd ?? 1) - 3) * 0.7;
    this.fovTo = pt ? 50 : 40;
    const need = Math.max(6.5, fit(pt ? wide + 0.6 : wide + 2.2, 2.5, this.fovTo)), cap = { rose: 9.5, port: 5.4 }[this.placeId] ?? 12, d = Math.min(cap, need);
    if (need > cap) this.fovTo = (Math.atan(Math.tan((this.fovTo * Math.PI) / 360) * (need / cap)) * 360) / Math.PI;
    const sway = Math.sin(this.time * 0.22) * 0.25;
    pos.set(x + sway + ({ port: 0.9 }[this.placeId] ?? 0.2), 2.1 + d * 0.09, z + 0.4 + d); look.set(x + 0.2, 1.75, z - 0.5);
  }
  /** 鏡頭和房子至少隔開一點，屋頂才不會擋住半個畫面 */
  #dodge(p) { for (const [a, b, w, d, h] of this.town.solid) { if (h < 2.5) continue; const dx = p.x - a, dz = p.z - b, ox = w + 3 - Math.abs(dx), oz = d + 2.2 - Math.abs(dz); if (ox <= 0 || oz <= 0) continue; if (ox < oz) p.x += ox * Math.sign(dx || 1); else p.z += oz * Math.sign(dz || 1); } }
  /** 人和鏡頭之間有房子時，鏡頭往前靠：回傳可以退多遠（0–1） */
  #room(p, s, far) {
    let ok = 1;
    for (let i = 3; i <= 10 && ok === 1; i++) { const x = p.x - (Math.sin(s) * far * i) / 10, z = p.z - (Math.cos(s) * far * i) / 10; for (const [a, b, w, d, h] of this.town.solid) if (h > 2.5 && Math.abs(x - a) < w + 0.9 && Math.abs(z - b) < d + 0.9) { ok = Math.max(0.42, (i - 1) / 10); break; } }
    return (this.give = lerp(this.give ?? 1, ok, ok < (this.give ?? 1) ? 0.16 : 0.03));
  }
  #touch() {
    const c = this.canvas, on = new Map(); let dist = 0, lastTap = 0;
    const down = (e) => { on.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture?.(e.pointerId); this.moved = 0; };
    const move = (e) => {
      const p = on.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; this.moved += Math.abs(dx) + Math.abs(dy);
      on.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.view === 'chase') { if (on.size === 2) { const [a, b] = [...on.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (dist) this.zoom = clamp(this.zoom * (n / dist), 0.45, 1.6); dist = n; } return; }
      if (this.view !== 'map') return;
      const k = (this.pos.distanceTo(this.look) * 2 * Math.tan((this.fov * Math.PI) / 360)) / this.h;
      if (on.size === 1) { this.pan.x -= dx * k; this.pan.z -= dy * k * 1.25; this.drag = true; } else if (on.size === 2) { const [a, b] = [...on.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (dist) this.zoom = clamp(this.zoom * (n / dist), 1, 3); dist = n; }
    };
    const up = (e) => {
      // 點空地取消選擇；連點兩下放大或回到全景
      if (e.type === 'pointerup' && on.size === 1 && this.moved < 10 && this.view === 'map') { if (e.timeStamp - lastTap < 320) { lastTap = 0; if (this.zoom > 1.1) { this.zoom = 1; this.pan.set(0, 0, 0); } else { const k = (this.pos.distanceTo(this.look) * 2 * Math.tan((this.fov * Math.PI) / 360)) / this.h; this.pan.x += (e.clientX - (this.w - this.ins.right) / 2) * k; this.pan.z += (e.clientY - (this.h + this.ins.top - this.ins.bottom) / 2) * k; this.zoom = 1.9; } } else { lastTap = e.timeStamp; this.onTap?.(); } }
      on.delete(e.pointerId); if (on.size < 2) dist = 0; this.drag = false; };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { if (this.view === 'chase') { e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.0012), 0.45, 1.6); } if (this.view === 'map') { e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.0012), 1, 3); } }, { passive: false });
  }

  // ══ 迴圈 ══
  tween(sec, fn, curve = ease) { return new Promise((done) => this.tweens.add({ t: 0, sec, fn, curve, done })); }
  resize() {
    this.w = innerWidth; this.h = innerHeight;
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.w, this.h, false);
    this.fx.mat.uniforms.h.value = this.h * this.ratio * 1.25;
    this.camera.aspect = this.w / this.h;
    if (this.wasPt !== this.portrait && this.list) { const s = this.seats(this.list.length); this.people.forEach((p, i) => { p.seat = s[i]; p.folk.root.position.copy(s[i]); }); }
    this.wasPt = this.portrait; this.cut = true;
  }
  wake() {
    if (this.raf || this.stopped) return;
    let last = performance.now(), due = 0, slow = 0, n = 0;
    const loop = (t) => {
      this.raf = document.hidden ? 0 : requestAnimationFrame(loop);
      // 走路、拖地圖、演出時每秒 60 張；畫面沒什麼在動就 30 張，手機不燙也省電
      const busy = !this.mobile || this.drag || this.view === 'walk' || this.view === 'chase' || this.tweens.size > 0 || this.settling;
      const fps = this.save ? 30 : busy ? this.fps : 30;
      if (t < due - 2) return;
      due = Math.max(due + 1000 / fps, t);
      const dt = (t - last) / 1000;
      last = t;
      if (dt < 0.4) { n++; if (dt > 1.45 / fps) slow++; }
      if (n >= 80 && slow > 40) { // 跟不上就先降解析度，再降張數
        if (this.ratio > (this.mobile ? 1 : 0.75)) { this.ratio = Math.max(this.mobile ? 1 : 0.75, this.ratio * 0.82); this.resize(); this.cut = false; } else if (this.fps > 30) this.fps = 30; else if (this.ratio > 0.7) { this.ratio = 0.7; this.resize(); this.cut = false; }
      }
      if (n >= 80) n = slow = 0;
      // 改尺寸會清掉畫布，所以一定先調整、再畫，才不會閃黑
      this.update(Math.min(dt, 0.1));
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }
  update(real) {
    const dt = real * this.slow; this.step = real;
    this.time += dt;
    for (const w of [...this.tweens]) { w.t = Math.min(1, w.t + real / w.sec); w.fn(w.curve(w.t)); if (w.t >= 1) { this.tweens.delete(w); w.done(); } }
    this.onStep?.(real); this.#light(real);
    const T = this.time, near = 1 - Math.exp(-dt * 6);
    if (this.stage === 'plaza') {
      for (const p of this.people) {
        const r = p.folk.root; r.position.lerp(p.seat, near); p.folk.update(dt); p.blob.position.set(r.position.x, r.position.y + 0.02, r.position.z + 0.02);
        const N = p.bulbs.length, two = this.portrait && this.span?.rows > 1, floor = two && p.seat.y < 0.1, tight = two ? 0.75 : 1; // 直式站兩排時，前排的燈擺在腳邊，才不會擋到後排的臉
        if (floor) p.bulbs.forEach((b, j) => { const row = Math.floor(j / 6), m = Math.min(6, N - row * 6); b.position.set(r.position.x + ((j % 6) - (m - 1) / 2) * 0.24, r.position.y + 0.1, r.position.z + 1 + row * 0.28); b.scale.setScalar(0.7); });
        else p.bulbs.forEach((b, j) => { const row = j < 6 ? 0 : 1, m = row ? Math.min(7, N - 6) : Math.min(6, N), a = ((row ? j - 6 : j) - (m - 1) / 2) * 0.4; b.position.set(r.position.x + Math.sin(a) * (0.78 + row * 0.32) * tight, r.position.y + p.folk.tall - 0.36 + Math.cos(a) * (0.84 + row * 0.3) * (0.4 + tight * 0.6) + Math.sin(T * 2 + j) * 0.02, r.position.z - 0.12); b.scale.setScalar(tight ** 1.5); });
      }
      if (Math.random() < real * 3) this.fx.burst(V((Math.random() - 0.5) * 16, 0.5 + Math.random() * 3.5, 4 - Math.random() * 9), { n: 1, color: this.now.lit > 0.5 ? '#ffd27a' : '#ffffff', speed: 0.2, size: 0.085, life: 3.5, up: 0.12 });
      const f = this.ferry.group; f.position.x = -46 + ((T * 1.1) % 100); f.position.y = -1.6 + Math.sin(T) * 0.08; if (Math.random() < real * 3) this.fx.burst(f.position.clone().add(V(-0.4, 5.3, 0)), { n: 1, color: '#8c94b0', dark: true, speed: 0.3, up: 0.8, dir: V(-0.8, 0, 0), size: 2.2, life: 3 });
      if (this.lotG) { this.lotG.rotation.y = T * 0.8; if (!this.lotG.userData.fly && this.lotG.userData.up) this.lotG.position.y = this.lotY + Math.sin(T * 1.6) * 0.07; if (Math.random() < real * 14) this.fx.burst(this.lotG.position.clone().add(V(0, 0.4, 0)), { n: 1, color: '#ffe6a8', speed: 0.7, size: 0.14, life: 1.1, spread: 0.8 }); }
    } else this.#town(dt, real, near);
    if (this.now.star < 0.5) this.gulls.fly(T, this.stage === 'town' ? (k, q, o) => { const a = q[1] * 6.283 + k * (0.16 + q[2] * 0.1); o.set(4 + Math.cos(a) * (8 + q[0] * 13), 7 + q[3] * 4 + Math.sin(k * 0.8 + q[0] * 9), -3 + Math.sin(a) * (5 + q[0] * 8)); } : (k, q, o) => { const a = q[1] * 6.283 + k * (0.25 + q[2] * 0.15); o.set(Math.cos(a) * (9 + q[0] * 9), 8 + q[3] * 3 + Math.sin(k * 0.8 + q[0] * 9), -16 + Math.sin(a) * 9); }, this.view === 'map' || this.wide ? 1.5 : 0.9); else this.gulls.hide();
    this.fx.update(dt);
    // 鏡頭
for (const k of ['top', 'bottom', 'right']) this.ins[k] = this.cut ? this.inset[k] : lerp(this.ins[k], this.inset[k], 1 - Math.exp(-real * 5));
    this.#aim(A2, B2);
    const k = this.cut ? 1 : this.drag ? 1 : 1 - Math.exp(-real * this.speed);
    this.cut = false;
    this.settling = this.pos.distanceToSquared(A2) > 0.09;
    this.pos.lerp(A2, k); this.look.lerp(B2, k); this.fov = lerp(this.fov, this.fovTo, k);
    if (this.stage === 'town' && this.view !== 'map' && this.view !== 'chase') { // 鏡頭碰到房子就從上面越過去
      let up = 0; const p = this.pos;
      for (const [x, z, w, d, h] of this.town.solid) { const o = Math.hypot(Math.max(0, Math.abs(p.x - x) - w), Math.max(0, Math.abs(p.z - z) - d)); if (o < 2.4) up = Math.max(up, (h + 0.9) * (1 - smoothstep(o, 0.3, this.view === 'walk' ? 1 : 2.4))); }
      this.up = Math.max(up > p.y ? up : 0, lerp(this.up ?? 0, up > p.y ? up : 0, 1 - Math.exp(-real * 4)));
      p.y = Math.max(p.y, this.up * (this.view === 'walk' ? 1 : clamp((p.distanceTo(A2) - 0.6) / 3, 0, 1)));
    }
    const c = this.camera;
    c.position.copy(this.pos);
    if (this.shake > 0.004) { if (!this.calm) { c.position.x += (Math.random() - 0.5) * this.shake; c.position.y += (Math.random() - 0.5) * this.shake; } this.shake *= Math.exp(-real * 6); }
    c.fov = this.fov;
    const oy = (this.ins.bottom - this.ins.top) / 2, ox = this.ins.right / 2;
    if (Math.abs(oy) + ox > 0.5) c.setViewOffset(this.w, this.h, ox, oy, this.w, this.h); else c.clearViewOffset();
    c.updateProjectionMatrix(); c.lookAt(this.look);
    this.sky.mesh.position.copy(c.position);
    this.skyline.group.position.set(c.position.x * 0.96, this.stage === 'town' ? HARBOR + 1 : 0, this.stage === 'town' ? -8 : 0);
    this.water.mesh.position.x = c.position.x;
    this.tower.group.position.x = this.portrait ? 8 : 15;
    c.updateMatrixWorld();
    this.onFrame();
  }
  #town(dt, real, near) {
    const T = this.time, map = this.view === 'map' || this.view === 'chase', big = map ? (this.wide ? 1.8 : 1.35) : 1;
    for (const w of this.walkers) {
      const r = w.folk.root;
      w.scale = lerp(w.scale, big, 1 - Math.exp(-real * 4)); r.scale.setScalar(w.scale); w.cart.root.scale.setScalar(w.scale);
      if (!w.going && w.slot) { if (w.placed) w.pos.lerp(w.slot, near); else { w.pos.copy(w.slot); w.placed = true; } w.head = lerpAngle(w.head ?? 0, 0, near); }
      const h = w.head ?? 0, s = Math.sin(h), c = Math.cos(h), bob = w.sail ? Math.sin(T * 3 + w.i) * 0.05 : 0;
      r.position.set(w.pos.x, (w.pos.y || 0) + (w.sail ? -0.42 + bob : 0), w.pos.z);
      r.rotation.y = h; w.folk.update(dt * (w.going ? (w.fast ? 2.4 : 1.6) : 1));
      if (w.fast && Math.random() < real * 26) this.fx.burst(V(r.position.x, r.position.y + 0.7, r.position.z), { n: 1, color: HUES[w.i], speed: 0.5, size: 0.4, life: 0.5 });
      const cr = w.cart.root, q = w.going ? 1 : 0; w.pull = lerp(w.pull ?? 0, q, 1 - Math.exp(-real * 7));
      const bx = lerp(0.95, -s * 1.45, w.pull) * w.scale, bz = lerp(-0.75, -c * 1.45, w.pull) * w.scale;
      cr.position.set(r.position.x + bx, r.position.y, r.position.z + bz); cr.rotation.y = lerp(-0.35, h, w.pull);
      cr.visible = !w.sail || true; if (w.sail) cr.scale.setScalar(0.8);
      w.blob.position.set(r.position.x, r.position.y + 0.03, r.position.z + 0.03); w.blob.visible = !w.sail; w.blob.scale.setScalar(1.3 * w.scale);
      if (w.boat && w.sail) { w.boat.visible = true; w.boat.position.set(w.pos.x - s * 0.7, HARBOR + bob, w.pos.z - c * 0.7); w.boat.rotation.y = h; if (Math.random() < real * 22) this.fx.burst(w.boat.position.clone().add(V(-s * 2, 0.15, -c * 2)), { n: 1, color: '#dffaff', speed: 0.5, size: 0.34, life: 1, spread: 0.8 }); }
      else if (w.going && Math.random() < real * 9) this.fx.burst(V(r.position.x, r.position.y + 0.12, r.position.z), { n: 1, color: '#d8c4a0', dark: true, speed: 0.4, size: 0.34, life: 0.6, up: 0.2 });
    }
    for (const g of this.guests.values()) { g.folk.update(dt); if (!g.leaving && g.x) { g.folk.root.position.x = lerp(g.folk.root.position.x, g.x, near); g.blob.position.x = g.folk.root.position.x; } }
    const t = this.cat.userData.tail; t.rotation.z = Math.sin(T * 2) * 0.25; this.cat.rotation.y = 0.3 + Math.sin(T * 0.5) * 0.4; this.cat.scale.setScalar(map ? 1.9 : 1.15);
    this.town.ship.position.y = HARBOR + Math.sin(T * 1.1) * 0.07; this.town.ship.rotation.z = Math.sin(T * 0.8) * 0.025;
    this.town.idle.forEach((b, i) => { b.position.y = HARBOR + Math.sin(T * 1.4 + i * 2) * 0.05; b.rotation.z = Math.sin(T + i) * 0.03; });
    this.town.camels.forEach((b, i) => { b.rotation.x = Math.sin(T * 0.9 + i * 2) * 0.015; });
    if (Math.random() < real * 2.4) this.fx.burst(V(SPOTS.tiles[0] - 2.4, 5.2, SPOTS.tiles[1] - 3.7), { n: 1, color: this.now.lit > 0.6 ? '#5c6488' : '#f3ece0', dark: true, speed: 0.15, up: 0.9, dir: V(0.5, 0, 0), size: 1.1, life: 2.6 });
    if (this.weather === 'rain') { const c = map ? this.look : this.pos; for (let i = 0; i < 4; i++) this.fx.burst(V(c.x + (Math.random() - 0.5) * (map ? 60 : 16), map ? 9 : 5.5, c.z + (map ? (Math.random() - 0.5) * 40 : -3 - Math.random() * 9)), { n: 1, color: '#bfe0f0', speed: 0, up: map ? -14 : -9, size: map ? 0.3 : 0.1, life: 0.7, drag: 0 }); }
    if (this.weather === 'feast' && Math.random() < real * 8) { const c = map ? this.look : this.pos; this.fx.burst(V(c.x + (Math.random() - 0.5) * (map ? 50 : 12), map ? 8 : 5, c.z + (map ? (Math.random() - 0.5) * 36 : -3 - Math.random() * 7)), { n: 1, color: ['#ff6c7c', '#ffd27a', '#7ce0e8', '#c89cff'][Math.floor(Math.random() * 4)], speed: 0.5, up: -0.9, size: map ? 0.45 : 0.14, life: 3.4, fade: 0.5 }); }
    if (this.placeId && this.view === 'place' && this.now.lit > 0.4 && Math.random() < real * 3) this.fx.burst(this.spot(this.placeId, (Math.random() - 0.5) * 9, 0.6 + Math.random() * 3, -Math.random() * 3), { n: 1, color: '#ffd27a', speed: 0.2, size: 0.08, life: 3, up: 0.12 });
    const m = this.marked && map ? SPOTS[this.marked] : null; this.arrow.visible = !!m;
    if (m) { this.arrow.position.set(m[0], 7.2 + Math.sin(T * 4) * 0.5, m[1] - 1); this.arrow.rotation.y = T * 1.5; this.arrow.scale.setScalar(1.3); }
  }
}
/** 三種老燈 */
function makeLot(kind) {
  const g = new THREE.Group(), k = new Kit(), col = { old: [0x3cc8d8], gift: [0xff8a3c], twin: [0xe8486c, 0x8c6cf0] }[kind];
  col.forEach((c, i) => {
    const x = col.length > 1 ? (i ? 0.55 : -0.55) : 0;
    k.add(G.cone(8), 0xd8a43c, [x, 0.75, 0], [0.24, 0.35, 0.24]); k.add(G.ring(0.2), 0xd8a43c, [x, 1.02, 0], 0.1); k.add(G.cone(8), 0xd8a43c, [x, -0.02, 0], [0.18, 0.3, 0.18], [Math.PI, 0, 0]); k.add(G.ring(0.08), 0xd8a43c, [x, 0.35, 0], [0.43, 0.43, 0.6], [Math.PI / 2, 0, 0]);
    for (let a = 0; a < 6; a++) k.add(G.ring(0.05, 0.5), 0xd8a43c, [x, 0.35, 0], [0.425, 0.4, 0.425], [0, a * 0.5236, Math.PI / 2]);
    const b = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: c })); b.position.set(x, 0.35, 0); b.scale.set(0.42, 0.39, 0.42);
    for (let a = 0; a < 18; a++) { const d = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: [0xfff0c0, 0xffd27a, 0x9cf0e8][a % 3] })); const u = a * 2.4, y = 1 - (a / 17) * 2, q = Math.sqrt(1 - y * y); d.position.set(x + Math.cos(u) * q * 0.4, 0.35 + y * 0.37, Math.sin(u) * q * 0.4); d.scale.setScalar(0.055); g.add(d); }
    const h = glow(c, 3.4, 0.8), h2 = glow(0xfff0c8, 1.4, 0.7); h.position.set(x, 0.35, 0); h2.position.copy(h.position); g.add(b, h, h2);
  });
  g.add(k.build(toon({ rim: 0.4 }), 0.014));
  return g;
}
const lerpAngle = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const BALL = new THREE.SphereGeometry(1, 18, 12), COIN = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16), COINM = new THREE.MeshBasicMaterial({ color: 0xffc83c });
const TMP = new THREE.Color(), M = new THREE.Matrix4(), A = V(0, 0, 0), B = V(0, 0, 0), D = V(0, 0, 0), TO = V(0, 0, 0), A2 = V(0, 0, 0), B2 = V(0, 0, 0);
