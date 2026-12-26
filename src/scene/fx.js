// 粒子、飛鳥與水面。全部共用固定數量的繪製，不會越玩越慢。
import * as THREE from 'three';

const C = new THREE.Color();
export class Particles {
  constructor(max = 700) {
    this.max = max;
    this.list = [];
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.add = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('tint', new THREE.BufferAttribute(this.col, 4));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('add', new THREE.BufferAttribute(this.add, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { h: { value: 600 } },
      vertexShader: 'attribute vec4 tint; attribute float size; attribute float add; uniform float h; varying vec4 c; varying float a; void main(){ c=tint; a=add; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(400., size*h/max(.1,-p.z)); }',
      fragmentShader: 'varying vec4 c; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.0,d); k*=k; float o=c.a*k; gl_FragColor=vec4(c.rgb,1.);\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*o, o*(1.-a)); }',
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
  }
  /** at 位置；o: n 數量 color 顏色 speed 速度 size 大小 life 秒 up 往上 spread 散開 dark 不發光 g 重力 dir 方向 */
  burst(at, { n = 10, color = '#ffd27a', speed = 1, size = 0.2, life = 1, up = 0, spread = 0, dark = false, g = 0, dir = null, drag = 1.2, fade = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.list.length >= this.max) this.list.shift();
      const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), s = speed * (0.4 + Math.random() * 0.8);
      const c = Array.isArray(color) ? color[Math.floor(Math.random() * color.length)] : color;
      C.set(c);
      this.list.push({
        x: at.x + (Math.random() - 0.5) * spread, y: at.y + (Math.random() - 0.5) * spread, z: at.z + (Math.random() - 0.5) * spread,
        vx: Math.sin(b) * Math.cos(a) * s + (dir?.x ?? 0), vy: Math.cos(b) * s + up + (dir?.y ?? 0), vz: Math.sin(b) * Math.sin(a) * s + (dir?.z ?? 0),
        r: C.r, gg: C.g, b: C.b, size: size * (0.6 + Math.random() * 0.8), t: 0, life: life * (0.7 + Math.random() * 0.6), dark, g, drag, fade,
      });
    }
  }
  update(dt) {
    let k = 0;
    this.list = this.list.filter((p) => (p.t += dt) < p.life);
    for (const p of this.list) {
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const q = p.t / p.life;
      this.pos.set([p.x, p.y, p.z], k * 3);
      this.col.set([p.r, p.gg, p.b, Math.min(1, q * 8) * (1 - q) ** p.fade * (p.dark ? 0.75 : 1)], k * 4);
      this.size[k] = p.size * (p.dark ? 1 + q * 1.4 : 1);
      this.add[k] = p.dark ? 0 : 1;
      k++;
    }
    this.points.geometry.setDrawRange(0, k);
    for (const n of ['position', 'tint', 'size', 'add']) this.points.geometry.attributes[n].needsUpdate = true;
  }
  clear() { this.list = []; }
}

/** 一群鳥：烏鴉或海鷗。翅膀在頂點著色器裡拍動。 */
export class Birds {
  constructor(n = 70) {
    const g = new THREE.BufferGeometry();
    const v = [0, 0, 0.5, -0.12, 0, 0, 0.12, 0, 0, 0, 0, 0, 0.17, 0, -0.5, -0.17, 0, -0.5];
    for (const s of [-1, 1]) v.push(s * 0.05, 0, 0.22, s * 0.42, 0, 0.2, s * 0.05, 0, -0.2, s * 0.42, 0, 0.2, s * 0.4, 0, -0.16, s * 0.05, 0, -0.2, s * 0.42, 0, 0.2, s * 0.86, 0, -0.18, s * 0.4, 0, -0.16);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    this.mat = new THREE.MeshBasicMaterial({ color: 0x0a0c18, side: THREE.DoubleSide, fog: false });
    this.u = { value: 0 };
    this.mat.onBeforeCompile = (s) => {
      s.uniforms.t = this.u;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position; float f = sin(t * 17. + instanceMatrix[3][0] * 3. + instanceMatrix[3][2]); transformed.y += abs(position.x) * f * .75; ');
    };
    this.mesh = new THREE.InstancedMesh(g, this.mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.n = n;
    this.seed = Array.from({ length: n }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
    this.o = new THREE.Object3D();
    this.prev = new THREE.Vector3();
  }
  color(c) { this.mat.color.set(c); return this; }
  /** path(k, seed, out)：第 k 秒每隻鳥的位置 */
  fly(k, path, scale = 0.6) {
    this.mesh.visible = true;
    this.u.value = k;
    for (let i = 0; i < this.n; i++) {
      path(k - 0.03, this.seed[i], this.prev);
      path(k, this.seed[i], this.o.position);
      const d = this.o.position.clone().sub(this.prev);
      if (d.lengthSq() > 1e-8) this.o.lookAt(this.o.position.clone().add(d));
      this.o.scale.setScalar(scale * (0.7 + this.seed[i][3] * 0.7));
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  hide() { this.mesh.visible = false; }
}

/** 海面：遠處融進天色，月光和燈火在水上拉出長長的倒影。 */
export function makeWater() {
  const u = { t: { value: 0 }, deep: { value: new THREE.Color() }, far: { value: new THREE.Color() }, glint: { value: new THREE.Color() }, moon: { value: new THREE.Vector2(-0.25, -1) }, lamp: { value: 1 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w; uniform float t,lamp; uniform vec3 deep,far,glint; uniform vec2 moon;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 d=w.xz-cameraPosition.xz; float r=length(d);
        float s=1./(1.+r*.035);
        float a=n(vec2(w.x*.5+t*.25,w.z*1.7-t*.35))*.6+n(vec2(w.x*1.3-t*.4,w.z*4.2+t*.3))*.4;
        vec3 c=mix(deep,far,smoothstep(8.,95.,r));
        c+=deep*.5*step(.62,a)*s; c+=far*.22*step(.76,a);
        vec2 dir=normalize(d); float m=max(0.,dot(dir,normalize(moon)));
        float path=pow(m,140.)*.85+pow(m,900.);
        c+=glint*path*smoothstep(.42,.7,a+path*.22);
        float col=n(vec2(d.x/max(8.,-d.y)*26.,3.)); float warm=smoothstep(.62,.9,col)*smoothstep(26.,80.,r);
        c+=vec3(1.,.62,.26)*warm*lamp*smoothstep(.4,.66,a)*.55;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), m);
  mesh.rotation.x = -Math.PI / 2;
  return { mesh, u };
}

/** 天空：三段漸層、星星、月亮與薄雲。 */
export function makeSky() {
  const u = { t: { value: 0 }, top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, night: { value: 1 }, orb: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(-0.24, 0.3, -1).normalize() } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float t,night; uniform vec3 top,mid,low,orb,dir;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec3 v=normalize(d); float y=max(0.,v.y);
        vec3 c=mix(low,mid,smoothstep(0.,.2,y)); c=mix(c,top,smoothstep(.14,.62,y));
        vec2 g=vec2(atan(v.x,-v.z),v.y)*70.; vec2 id=floor(g); float s=h(id);
        vec2 q=fract(g)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.6;
        c+=night*step(.93,s)*smoothstep(.09*s,.0,length(q))*(.55+.45*sin(t*2.+s*90.))*smoothstep(.05,.25,y);
        float a=dot(v,dir); float e=acos(clamp(a,-1.,1.));
        c+=orb*(exp(-e*9.)*.42+exp(-e*3.)*.16);
        float disc=smoothstep(.088,.085,e); vec3 rgt=normalize(cross(dir,vec3(0,1,0))); vec2 mp=vec2(dot(v,rgt),v.y-dir.y)/.088;
        float cr=smoothstep(.34,.30,length(mp-vec2(.3,.25)))+smoothstep(.2,.17,length(mp+vec2(.4,.1)))+smoothstep(.15,.12,length(mp-vec2(-.05,-.5)));
        c=mix(c,orb*(1.-.1*cr*night),disc);
        float cl=n(vec2(atan(v.x,-v.z)*5.+t*.012,v.y*26.))*.65+n(vec2(atan(v.x,-v.z)*13.+t*.02,v.y*60.))*.35;
        c=mix(c,mix(mid,orb,.32),smoothstep(.56,.74,cl)*smoothstep(.03,.12,y)*smoothstep(.6,.25,y)*.42);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), m);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, u };
}
