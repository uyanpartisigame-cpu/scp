// Görüntü katmanı: kalite seviyeleri, gökyüzü, ışık, su, arazi, çim, malzemeler ve nesne kurma.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SKIES, lampOf } from './schema.js';
import { setLod, propGeometry, isProp, isRig, makeRig, MODEL_COLORS, rng } from './models.js';

export const QUALITY = {
  potato: { label: 'En düşük', px: .5, lod: .55, std: 0, shadow: 0, far: 90, grass: 0, lights: 0, parts: .35 },
  low: { label: 'Düşük', px: .75, lod: .75, std: 0, shadow: 0, far: 150, grass: 0, lights: 1, parts: .6 },
  medium: { label: 'Orta', px: 1, lod: 1, std: 0, shadow: 1024, far: 240, grass: 5000, gr: 26, lights: 3, parts: 1 },
  high: { label: 'Yüksek', px: 1.5, lod: 1.35, std: 1, shadow: 2048, far: 420, grass: 16000, gr: 38, lights: 5, parts: 1, env: 1, bloom: 1 },
  ultra: { label: 'En yüksek', px: 3, lod: 2, std: 1, shadow: 4096, far: 900, grass: 45000, gr: 55, lights: 8, parts: 1.5, env: 1, bloom: 1, ao: 1 },
};
// kendiliğinden parlayan ve çevresini aydınlatan eşyalar
export const LAMPS = { lamp: 2.6, streetlight: 3.3, torch: 1.6, campfire: .8, jacko: .5, lighthouse: 5.4, ceillamp: -.35, bulb: -.8, walllamp: .05, monitor: .4, candle: .35 }, GLOW = { ceillamp: .8, bulb: .8, walllamp: .5, monitor: .35, candle: .5, powerbox: .1, lamp: .5, streetlight: .3, torch: .5, campfire: .5, jacko: .35, crystal: .3, crystaltree: .25, alientree: .2, lighthouse: .1 };
export const LEVELS = Object.keys(QUALITY);
import { mapGeometries, patTexture, PAT_M } from './plan.js';
const D = Math.PI / 180;

// ---------- arazi verisi
export const PAINTS = [['Çim', '#7fb85c'], ['Koyu çim', '#55934a'], ['Toprak', '#9a7048'], ['Kum', '#ecd596'], ['Kaya', '#8f8a84'], ['Kar', '#f4f8ff'], ['Taş yol', '#c3b59c'], ['Lav', '#ff5a1f'], ['Pembe çim', '#f5abd0'], ['Mor çim', '#9a84de'], ['Buz', '#bfe6f5'], ['Asfalt', '#565b66'], ['Ay tozu', '#b9bac4'], ['Sarı ot', '#d8bd58']];
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export function newTerrain(size = 100, n = 97, fn) {
  const h = new Float32Array(n * n), c = new Uint8Array(n * n);
  if (fn) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = fn((i / (n - 1) - .5) * size, (j / (n - 1) - .5) * size); h[j * n + i] = r[0]; c[j * n + i] = r[1]; }
  return { size, n, h, c };
}
export const packTerrain = t => ({ size: t.size, n: t.n, h: b64(new Uint8Array(Int16Array.from(t.h, v => Math.max(-327, Math.min(327, v)) * 100).buffer)), c: b64(t.c) });
export const unpackTerrain = t => ({ size: t.size, n: t.n, h: Float32Array.from(new Int16Array(un64(t.h).buffer), v => v / 100), c: un64(t.c) });
export function terrainHeight(t, x, z) {
  const f = (t.n - 1) / t.size, u = (x + t.size / 2) * f, v = (z + t.size / 2) * f; if (u < 0 || v < 0 || u > t.n - 1 || v > t.n - 1) return null;
  const i = Math.min(t.n - 2, u | 0), j = Math.min(t.n - 2, v | 0), a = u - i, b = v - j, H = (i, j) => t.h[j * t.n + i];
  return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b;
}
const pal = PAINTS.map(p => new THREE.Color(p[1])); export const PAINT_RGB = pal;
export function terrainGeometry(t) {
  const { n, size } = t, g = new THREE.BufferGeometry(), pos = new Float32Array(n * n * 3), idx = new Uint32Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (j * n + i) * 3; pos[q] = (i / (n - 1) - .5) * size; pos[q + 2] = (j / (n - 1) - .5) * size; }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.set([a, c, b, b, c, d], k); k += 6; }
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * n * 2).map((_, i) => pos[(i >> 1) * 3 + (i & 1) * 2] / 4), 2));
  updateTerrain(g, t); return g;
}
export function updateTerrain(g, t) {
  const p = g.attributes.position, col = g.attributes.color, c = new THREE.Color(); for (let i = 0; i < t.h.length; i++) p.array[i * 3 + 1] = t.h[i];
  p.needsUpdate = true; g.computeVertexNormals(); const nr = g.attributes.normal.array;
  for (let i = 0; i < t.h.length; i++) {
    c.copy(pal[t.c[i]] || pal[0]); const ny = nr[i * 3 + 1];
    if (t.c[i] < 4) c.lerp(pal[t.c[i] === 3 ? 2 : 4], THREE.MathUtils.smoothstep(1 - ny, .26, .42)); // dik yamaç kaya olur
    const v = 1 + Math.sin(i * 12.9898) * .035; c.multiplyScalar(v).toArray(col.array, i * 3);
  }
  col.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox();
}

export class Stage {
  constructor(canvas, host) {
    this.host = host; this.pid = '';
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: false, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.NeutralToneMapping; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, .1, 1000);
    this.time = { value: 0 }; this.mats = new Map(); this.tex = new Map(); this.glbs = new Map(); this.level = 'medium'; this.q = QUALITY.medium; this.scaleK = 1;
    this.root = new THREE.Group(); this.scene.add(this.root); this.byId = new Map();
    this.focus = new THREE.Vector3();
    this.buildFixed();
  }
  buildFixed() {
    this.sun = new THREE.DirectionalLight('#fff', 2.6); this.hemi = new THREE.HemisphereLight('#fff', '#887', 1.4); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .04;
    const T = this.time;
    this.skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, stars: { value: 0 }, t: T };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 top,bot,sunC,sunD;uniform float stars,t;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(bot,top,pow(clamp(y,0.,1.),.62));c=mix(c,bot*.82,clamp(-y*3.,0.,1.));
      float s=max(dot(n,sunD),0.);c+=sunC*(pow(s,900.)*2.5+pow(s,24.)*.16);
      if(stars>0.){vec3 g=floor(n*130.);float r=h(g);vec3 f=fract(n*130.)-.5;c+=stars*step(.9965,r)*smoothstep(.5,.05,length(f))*(.6+.4*sin(t*2.+r*900.));}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    this.waterU = { t: T, col: { value: new THREE.Color() }, hor: this.skyU.bot, top: this.skyU.top, sunC: this.skyU.sunC, sunD: this.skyU.sunD, fogR: { value: new THREE.Vector2(50, 200) } };
    this.waterMat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, uniforms: this.waterU,
      vertexShader: 'varying vec3 w;varying float vd;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 v=viewMatrix*p;vd=-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec3 w;varying float vd;uniform vec3 col,hor,top,sunC,sunD;uniform float t;uniform vec2 fogR;
      void main(){vec2 p=w.xz;vec2 g=vec2(cos(p.x*.9+t*1.1+sin(p.y*.6))+.6*cos(p.x*2.3-p.y*1.7+t*1.9),cos(p.y*1.1-t*.9+sin(p.x*.7))+.6*cos(p.y*2.1+p.x*1.5-t*1.6));
      float fd=exp(-vd*.012);vec3 n=normalize(vec3(-g.x*.07*fd,1.,-g.y*.07*fd));vec3 e=normalize(cameraPosition-w);
      float f=pow(1.-max(dot(n,e),0.),3.5);vec3 r=reflect(-e,n);vec3 sky=mix(hor,top,pow(clamp(r.y,0.,1.),.6));
      float foam=smoothstep(.93,1.,sin(p.x*1.3+sin(p.y*1.1+t)*1.4+t*.6)*sin(p.y*1.4+sin(p.x*.9-t*.7)*1.5))*fd;
      vec3 c=mix(col*(.85+.15*g.x*fd),sky,f*.75+.08)+sunC*pow(max(dot(r,sunD),0.),160.)*1.5+foam*.35;
      float fg=smoothstep(fogR.x,fogR.y,vd);c=mix(c,hor,fg);gl_FragColor=vec4(c,mix(.78+f*.2,1.,fg));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 24, 24).rotateX(-Math.PI / 2), this.waterMat); this.scene.add(this.sea);
    this.clouds = new THREE.Group(); this.scene.add(this.clouds); this.lightPool = []; this.lamps = [];
  }

  // ---------- kalite
  setQuality(level) {
    const q = this.q = QUALITY[level]; this.level = level; setLod(q.lod);
    this.mats.forEach(m => m.dispose()); this.mats.clear();
    this.r.shadowMap.enabled = !!q.shadow; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = true; this.sun.castShadow = !!q.shadow;
    if (q.shadow) { const s = this.sun.shadow; s.map?.dispose(); s.map = null; s.mapSize.set(q.shadow, q.shadow); const e = this.shR = q.shadow > 2048 ? 42 : q.shadow > 1024 ? 32 : 24; Object.assign(s.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 220 }); s.camera.updateProjectionMatrix(); }
    this.setLights();
    this.disposePost(); this.resize();
  }
  // karanlık sahnelerde düşük kalitede bile en az 4 ışık yanar
  setLights() { const n = Math.max(this.q.lights, this.env?.sky === 'dark' ? 4 : 0); while (this.lightPool.length > n) this.scene.remove(this.lightPool.pop()); while (this.lightPool.length < n) { const l = new THREE.PointLight('#fff', 0, 10, 1.4); l.userData.k = 0; this.scene.add(l); this.lightPool.push(l); } }
  // el feneri: kameranın gösterdiği yeri aydınlatır
  torch(on) { if (on && !this.spot) { const s = this.spot = new THREE.SpotLight('#fff3d6', 0, 26, .5, .55, 1.1); this.scene.add(s, s.target); } if (!on && this.spot) { this.scene.remove(this.spot, this.spot.target); this.spot.shadow?.map?.dispose(); this.spot.dispose(); this.spot = null; } if (this.spot) { const sh = this.q.shadow >= 2048; this.spot.castShadow = sh; if (sh) { this.spot.shadow.mapSize.set(1024, 1024); this.spot.shadow.bias = -.002; this.spot.shadow.camera.near = .3; } } }
  disposePost() { if (this.comp) { this.comp.passes.forEach(p => p.dispose?.()); this.comp.dispose(); this.comp = null; } }
  resize() {
    const c = this.r.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight, q = this.q;
    const px = Math.max(.35, Math.min(devicePixelRatio || 1, q.px === 1 || q.px < 1 ? q.px * Math.min(1.4, devicePixelRatio || 1) : q.px) * this.scaleK);
    this.r.setPixelRatio(px); this.r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.comp?.setPixelRatio(px); this.comp?.setSize(w, h);
  }
  makePost() {
    const w = this.r.domElement.clientWidth, h = this.r.domElement.clientHeight, px = this.r.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(w * px, h * px, { type: THREE.HalfFloatType, samples: 4 });
    const c = this.comp = new EffectComposer(this.r, rt); c.setPixelRatio(px); c.setSize(w, h); c.addPass(new RenderPass(this.scene, this.camera));
    if (this.q.ao) { const a = new GTAOPass(this.scene, this.camera, w, h); a.updateGtaoMaterial({ radius: .6, distanceExponent: 1.5, thickness: 1, scale: 1.1, samples: 12 }); a.blendIntensity = .8; c.addPass(a); }
    c.addPass(new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), .22, .5, 1.0)); c.addPass(new OutputPass());
  }
  render(dt) {
    this.time.value += dt; const cam = this.camera, f = this.focus;
    this.sky.position.copy(cam.position); this.sea.position.x = Math.round(cam.position.x); this.sea.position.z = Math.round(cam.position.z);
    if (this.q.shadow) { const s = 2 * this.shR / this.q.shadow * 8; this.sun.target.position.set(Math.round(f.x / s) * s, Math.round(f.y / s) * s, Math.round(f.z / s) * s); }
    else this.sun.target.position.copy(f);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.skyU.sunD.value, 100);
    this.clouds.children.forEach(c => { c.position.x += dt * c.userData.v; if (c.position.x > cam.position.x + 260) c.position.x -= 520; });
    if (this.grassU) this.grassU.cam.value.copy(this.grassAt || cam.position);
    this.updateLamps(); this.underwater(); if (this.roofs) for (const g of this.roofs) { if (!g.parent) { this.roofs.delete(g); continue; } const v = !!this.playing || cam.position.y < g.position.y + g.userData.topY * g.scale.y; g.userData.top.forEach(m => m.visible = v); } // editörde yukarıdan bakınca tavan açılır
    if (this.q.shadow && (this.fr = (this.fr || 0) + 1) % (this.shEvery || 1) === 0) this.r.shadowMap.needsUpdate = true; // editörde gölge seyrek yenilenir
    if (this.q.bloom) { if (!this.comp) this.makePost(); this.comp.render(dt); } else this.r.render(this.scene, cam);
  }
  // kamera suya girince sis ve renkler su altına döner
  underwater() {
    const e = this.env, u = !!(e?.water && this.sea.parent && this.camera.position.y < e.waterY - .02 && (!e.under || this.playing) || this.playing && this.pool > this.camera.position.y + .02); if (u === !!this.under) return; this.under = u; const f = this.scene.fog; if (!f) return;
    if (u) { this.dry = [f.color.clone(), f.near, f.far]; const wc = e.water ? e.waterColor : this.waterU.col.value, c = new THREE.Color(wc).multiplyScalar(e.under ? .62 : .5); f.color.copy(c); f.near = this.pool != null ? 0 : 1; f.far = this.pool != null ? 20 : e.under ? 62 : 42; this.dry.push(this.sun.color.clone(), this.hemi.color.clone()); const w = new THREE.Color(wc).lerp(new THREE.Color('#ffffff'), .45); this.sun.color.multiply(w); this.hemi.color.lerp(w, .8); this.scene.background = c; this.sky.visible = false; this.clouds.visible = false; }
    else { f.color.copy(this.dry[0]); f.near = this.dry[1]; f.far = this.dry[2]; this.sun.color.copy(this.dry[3]); this.hemi.color.copy(this.dry[4]); this.scene.background = null; this.sky.visible = this.clouds.visible = true; }
  }
  updateLamps() {
    if (!this.lightPool.length) return; const p = new THREE.Vector3();
    const L = this.lamps.filter(l => l.parent && l.userData.o && !l.userData.off && !this.lightsOff && isShown(l)).map(l => ({ l, d: l.getWorldPosition(p).distanceToSquared(this.focus) })).sort((a, b) => a.d - b.d).slice(0, this.lightPool.length), keep = new Set(L.map(e => e.l)), busy = new Set();
    // her yuva kendi lambasını tutar; yeni lamba yumuşakça yanar, uzaklaşan söner
    for (const q of this.lightPool) { const u = q.userData; if (u.l && !keep.has(u.l)) { u.k = u.l.userData.off ? 0 : Math.max(0, u.k - .08); if (!u.k) u.l = null; } if (u.l) busy.add(u.l); }
    for (const q of this.lightPool) { const u = q.userData; if (!u.l) { u.l = L.find(e => !busy.has(e.l))?.l || null; if (u.l) { busy.add(u.l); u.k = this.playing ? 0 : 1; } } if (!u.l) { q.intensity = 0; continue; } const o = u.l.userData.o; if (keep.has(u.l)) u.k = Math.min(1, u.k + .12); u.l.getWorldPosition(q.position); q.color.set(o.color || '#ffe9a8'); q.distance = o.dist || 9; q.intensity = (o.power ?? .8) * 14 * u.k * (o.flick && this.playing ? flick(this.time.value, q.position.x + q.position.z * 3) : 1); if (LAMPS[o.type]) q.position.y += LAMPS[o.type] * u.l.scale.y; }
  }

  // ---------- malzeme
  texture(name) {
    let t = this.tex.get(name); if (!t) { t = new THREE.TextureLoader().load(this.host.url(this.pid, name)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; this.tex.set(name, t); } return t;
  }
  mat(o = {}) {
    const k = [o.pat || '', o.tex || '', o.rep || 1, o.rough ?? .75, o.metal || 0, o.emis || 0, o.alpha ?? 1].join('|'); let m = this.mats.get(k); if (m) return m;
    const c = { vertexColors: true, transparent: (o.alpha ?? 1) < 1, opacity: o.alpha ?? 1 };
    if (o.tex) { c.map = this.texture(o.tex); if ((o.rep || 1) !== 1) { c.map = c.map.clone(); c.map.repeat.set(o.rep, o.rep); } }
    m = this.q.std ? new THREE.MeshStandardMaterial({ ...c, roughness: o.rough ?? .75, metalness: o.metal || 0 }) : new THREE.MeshLambertMaterial(c);
    if (o.emis || o.pat) { const e = o.emis || 0, pt = o.pat && patTexture(o.pat); m.onBeforeCompile = s => { if (pt) { s.uniforms.pTex = { value: pt }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp,vPn;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvPp=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz))*position*${(1 / (PAT_M[o.pat] || 1)).toFixed(4)};vPn=objectNormal;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp,vPn;uniform sampler2D pTex;').replace('#include <color_fragment>', '#include <color_fragment>\nvec3 pa=abs(vPn);vec2 pu=pa.y>max(pa.x,pa.z)?vPp.xz:pa.x>pa.z?vPp.zy:vPp.xy;diffuseColor.rgb*=texture2D(pTex,pu).rgb*1.12;'); } s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${(+e).toFixed(2)};`); }; m.customProgramCacheKey = () => 'e' + e + (o.pat || ''); }
    this.mats.set(k, m); return m;
  }
  terrainMat() {
    let m = this.mats.get('terrain'); if (m) return m;
    m = this.q.std ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }) : new THREE.MeshLambertMaterial({ vertexColors: true });
    if (this.q !== QUALITY.potato) m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat nn=ns(vWp.xz*.35)*.5+ns(vWp.xz*2.3)*.3+ns(vWp.xz*9.+vWp.y*4.)*.2;diffuseColor.rgb*=.84+nn*.32;');
    };
    this.mats.set('terrain', m); return m;
  }

  // ---------- ortam
  applyEnv(e) {
    this.env = e; this.under = false; this.scene.background = null; this.sky.visible = this.clouds.visible = true; const [, top, bot, sunC, pow] = SKIES[e.sky] || SKIES.day, U = this.skyU, q = this.q;
    U.top.value.set(top); U.bot.value.set(bot); U.sunC.value.set(sunC); U.stars.value = e.sky === 'night' ? 1 : ['space', 'galaxy'].includes(e.sky) ? 1.6 : ['aurora', 'spooky'].includes(e.sky) ? .7 : 0;
    const el = Math.max(4, e.time) * D, az = e.angle * D; U.sunD.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    this.sun.color.set(sunC); this.sun.intensity = 2.7 * pow * e.sun; this.hemi.color.set(bot).lerp(new THREE.Color('#ffffff'), .45); this.hemi.groundColor.set(bot).multiplyScalar(.55).lerp(new THREE.Color('#8a7a60'), .4);
    const dark = e.sky === 'dark'; this.setLights(); this.hemi.intensity = (q.env ? 1.15 : 1.75) * e.amb * (dark ? this.playing ? .2 : 1.7 : .45 + pow * .55); this.sun.castShadow = !!q.shadow && !(dark && this.playing);
    let far = q.far * (1.35 - e.fog * .95), near = far * (.55 - e.fog * .5); if (dark && !this.playing) { near = 200; far = 400; } if (dark && this.playing) { far = Math.min(far, 62 - e.fog * 36); near = far * .12; } this.scene.fog = new THREE.Fog(bot, near, far); this.camera.far = Math.max(q.far, 300) * 1.3; this.camera.updateProjectionMatrix(); this.waterU.fogR.value.set(near, far);
    this.sea.visible = e.water && (!e.under || !!this.playing); this.sea.position.y = e.waterY; this.waterU.col.value.set(e.waterColor);
    this.clouds.clear(); if (e.clouds && !['space', 'galaxy', 'dark'].includes(e.sky)) { const R = rng(5), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(bot).lerp(new THREE.Color('#fff'), e.sky === 'night' ? .08 : .75), fog: false, transparent: true, opacity: .88 }), g = propGeometry('cloud'); for (let i = 0; i < 16; i++) { const c = new THREE.Mesh(g, m); const s = 7 + R() * 12; c.scale.set(s, s * .55, s * .7); c.position.set((R() - .5) * 520, 62 + R() * 45, (R() - .5) * 520); c.userData.v = .6 + R(); this.clouds.add(c); } }
    this.scene.environment?.dispose?.(); this.scene.environment = null;
    if (q.env) { const p = new THREE.PMREMGenerator(this.r), s = new THREE.Scene(), k = this.sky.clone(); k.material = this.sky.material.clone(); k.material.uniforms = { ...U, sunC: { value: new THREE.Color(0) } }; k.material.toneMapped = false; k.position.set(0, 0, 0); k.scale.setScalar(10); s.add(k); this.scene.environment = p.fromScene(s, .03, .1, 100).texture; this.scene.environmentIntensity = .4 * e.amb * (dark ? .15 : .4 + pow * .6); k.material.dispose(); p.dispose(); }
  }

  // ---------- nesneler
  // ---------- toplu çizim: durağan nesneler 40 metrelik karelere bölünüp tek geometride birleştirilir
  batchAll(ok) {
    this.unbatch(); this.batches = new Map(); this.inBatch = new Map(); const G = new Map(), p = new THREE.Vector3();
    for (const [id, r] of this.byId) {
      const o = r.userData.o; if (!isProp(o.type) || !ok(o, r)) continue; const m = r.children[0]; if (!m?.isMesh || m.material.transparent) continue; r.updateWorldMatrix(true, false); if (r.matrixWorld.determinant() <= 0) continue;
      p.setFromMatrixPosition(r.matrixWorld); const k = `${m.material.uuid}|${m.castShadow}|${Math.floor(p.x / 40)}|${Math.floor(p.z / 40)}`; (G.get(k) || G.set(k, []).get(k)).push({ id, m });
    }
    let n = 0; for (const [k, all] of G) { let part = [], v = 0; const cut = () => { if (part.length > 1) this.makeBatch(k + '#' + n++, part); part = []; v = 0; }; for (const e of all) { const c = e.m.geometry.attributes.position.count; if (v + c > 65000) cut(); part.push(e); v += c; } cut(); }
  }
  makeBatch(k, list) {
    let V = 0, I = 0; for (const { m } of list) { V += m.geometry.attributes.position.count; I += m.geometry.index.count; } const tex = !!list[0].m.material.map, P = new Float32Array(V * 3), N = new Int8Array(V * 4), C = new Uint8Array(V * 4), U = tex && new Float32Array(V * 2), X = V > 65535 ? new Uint32Array(I) : new Uint16Array(I); let v = 0, x = 0; const nm = new THREE.Matrix3();
    for (const { m } of list) {
      m.updateWorldMatrix(true, false); const g = m.geometry, a = g.attributes, e = m.matrixWorld.elements, ps = a.position.array, ns = a.normal.array, cs = a.color.array, n = a.position.count, ix = g.index.array; nm.getNormalMatrix(m.matrixWorld); const q = nm.elements;
      for (let i = 0; i < n; i++) {
        const X0 = ps[i * 3], Y0 = ps[i * 3 + 1], Z0 = ps[i * 3 + 2], j = (v + i) * 3, w = (v + i) * 4; P[j] = e[0] * X0 + e[4] * Y0 + e[8] * Z0 + e[12]; P[j + 1] = e[1] * X0 + e[5] * Y0 + e[9] * Z0 + e[13]; P[j + 2] = e[2] * X0 + e[6] * Y0 + e[10] * Z0 + e[14];
        const a0 = ns[i * 3], b0 = ns[i * 3 + 1], c0 = ns[i * 3 + 2], nx = q[0] * a0 + q[3] * b0 + q[6] * c0, ny = q[1] * a0 + q[4] * b0 + q[7] * c0, nz = q[2] * a0 + q[5] * b0 + q[8] * c0, l = 127 / (Math.hypot(nx, ny, nz) || 1); N[w] = nx * l; N[w + 1] = ny * l; N[w + 2] = nz * l;
        C[w] = cs[i * 3] * 255 + .5; C[w + 1] = cs[i * 3 + 1] * 255 + .5; C[w + 2] = cs[i * 3 + 2] * 255 + .5; C[w + 3] = 255;
      }
      if (tex) U.set(a.uv.array, v * 2); for (let i = 0; i < ix.length; i++) X[x + i] = ix[i] + v; v += n; x += ix.length;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); if (tex) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(X, 1)); g.computeBoundingSphere();
    const b = new THREE.Mesh(g, list[0].m.material); b.castShadow = list[0].m.castShadow; b.receiveShadow = true; b.matrixAutoUpdate = false; b.userData.list = list; this.scene.add(b); this.batches.set(k, b); for (const e of list) { e.m.visible = false; this.inBatch.set(e.id, k); }
  }
  dropBatch(k) { const b = this.batches.get(k); b.removeFromParent(); b.geometry.dispose(); this.batches.delete(k); for (const e of b.userData.list) { e.m.visible = true; this.inBatch.delete(e.id); } return b.userData.list; }
  release(id) { const k = this.inBatch?.get(id); if (!k) return; const rest = this.dropBatch(k).filter(e => e.id !== id); if (rest.length > 1) this.makeBatch(k, rest); }
  unbatch() { if (this.batches) for (const k of [...this.batches.keys()]) this.dropBatch(k); this.batches = this.inBatch = null; }

  clear() { this.unbatch(); this.root.traverse(m => { if (m.userData.own) m.geometry.dispose(); }); this.root.clear(); this.byId.clear(); this.lamps = []; this.killGrass(); }
  loadScene(sc, pid) {
    if (pid !== this.pid) { this.pid = pid; this.tex.forEach(t => t.dispose()); this.tex.clear(); this.glbs.clear(); this.mats.clear(); }
    this.clear(); this.applyEnv(sc.env); this.doc = sc;
    for (const o of sc.objects) this.addObject(o);
    for (const o of sc.objects) if (o.parent) this.link(o);
    this.root.updateMatrixWorld(true);
    return Promise.all([...this.byId.values()].map(r => r.userData.ready).filter(Boolean));
  }
  link(o) { const a = this.byId.get(o.id), b = this.byId.get(o.parent); if (a) (b && b !== a ? b : this.root).add(a); }
  addObject(o) { const r = this.buildObject(o); this.byId.set(o.id, r); this.root.add(r); return r; }
  rebuild(o) {
    this.release(o.id);
    const old = this.byId.get(o.id), kids = this.doc.objects.filter(k => k.parent === o.id).map(k => this.byId.get(k.id)); if (old) { old.removeFromParent(); this.lamps = this.lamps.filter(l => l !== old); old.traverse(m => { if (m.userData.own) m.geometry.dispose(); }); }
    const r = this.addObject(o); this.link(o); kids.forEach(k => k && r.add(k)); r.updateMatrixWorld(true); return r;
  }
  setTRS(r, o) { r.position.fromArray(o.p); r.rotation.set(o.r[0] * D, o.r[1] * D, o.r[2] * D); r.scale.fromArray(o.s); }
  buildObject(o) {
    const r = new THREE.Group(); r.userData.o = o; r.name = o.name; this.setTRS(r, o); const cast = m => { m.castShadow = !!this.q.shadow && !o.noShadow; m.receiveShadow = true; return m; };
    if (o.type === 'terrain') { const t = r.userData.t = unpackTerrain(o.terrain), m = new THREE.Mesh(terrainGeometry(t), this.terrainMat()); m.userData.own = true; m.receiveShadow = true; m.castShadow = !!this.q.shadow; r.add(m); this.killGrass(); if (this.env.grass !== false) this.makeGrass(t, r); }
    else if (o.type === 'map') { const top = []; for (const x of mapGeometries(o.map)) { const sp = { pat: x.pat, rough: .85 }, m = cast(new THREE.Mesh(x.g, this.mat(sp))); m.userData.own = true; m.userData.spec = null; m.userData.mapSpec = sp; if (x.top) { m.userData.top = true; top.push(m); const rc = m.raycast; m.raycast = function (...a) { if (this.visible) rc.apply(this, a); }; } r.add(m); } r.userData.top = top; r.userData.topY = o.map.h; (this.roofs ||= new Set()).add(r); }
    else if (o.type === 'pond') { this.waterU.col.value.set(this.env.water ? this.env.waterColor : o.color).multiplyScalar(this.env.sky === 'dark' && this.playing ? .3 : 1); const m = new THREE.Mesh(POND, this.waterMat); r.add(m); }
    else if (isProp(o.type)) { r.add(cast(new THREE.Mesh(propGeometry(o.type, o.color), this.mat(o.type === 'zone' ? { alpha: .3, emis: .5 } : GLOW[o.type] && !o.emis ? { ...o, emis: GLOW[o.type] } : o)))); if (LAMPS[o.type]) this.lamps.push(r); }
    else if (isRig(o.type)) { const g = makeRig(o.type, o.color, this.mat(o), o.look); g.traverse(m => m.isMesh && cast(m)); r.add(g); r.userData.rigRoot = g; }
    else if (o.type === 'light') this.lamps.push(r);
    else if (o.type === 'glb') r.userData.ready = this.glb(o.file).then(g => {
      const c = skClone(g.scene); c.traverse(m => { if (m.isMesh) { cast(m); m.frustumCulled = !m.isSkinnedMesh; if (o.color || o.tex) { m.material = m.material.clone(); if (o.color) m.material.color?.set(o.color); if (o.tex) m.material.map = this.texture(o.tex); } } }); r.add(c); r.userData.rigRoot = c;
      if (g.animations.length) { const mx = r.userData.mixer = new THREE.AnimationMixer(c); r.userData.clips = g.animations; const a = g.animations.find(a => a.name === o.anim) || g.animations.find(a => /idle/i.test(a.name)) || g.animations[0]; r.userData.act = mx.clipAction(a); r.userData.act.play(); }
      r.updateMatrixWorld(true); this.onAsync?.(o, r);
    }).catch(e => { console.error('Model açılamadı: ' + o.file, e); });
    const lamp = lampOf(o); if (lamp) { const sp = { emis: 1.1 }, m = new THREE.Mesh(propGeometry('sphere', lamp[0]), this.mat(sp)); m.position.fromArray(lamp[1]); m.scale.setScalar(.13); m.userData.mapSpec = sp; r.add(m); r.userData.sig = m; }
    if (o.type === 'zone') r.traverse(m => { if (m.isMesh) { m.visible = !this.playing; m.castShadow = false; } });
    return r;
  }
  glb(name) { let p = this.glbs.get(name); if (!p) { p = new GLTFLoader().loadAsync(this.host.url(this.pid, name)); this.glbs.set(name, p); } return p; }

  // ---------- çim: kameranın çevresinde sarılan, yükseklik dokusundan oturan çimen demetleri
  killGrass() { if (this.grass) { this.grass.removeFromParent(); this.grass.geometry.dispose(); this.grass.material.dispose(); this.grassTex.dispose(); this.grass = this.grassU = null; } }
  grassData(t) {
    const H = THREE.DataUtils.toHalfFloat, d = this.grassTex.image.data, n = t.n, s = t.size / (n - 1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = t.h[j * n + Math.min(n - 1, i + 1)] - t.h[j * n + Math.max(0, i - 1)], b = t.h[Math.min(n - 1, j + 1) * n + i] - t.h[Math.max(0, j - 1) * n + i]; const sl = Math.hypot(a, b) / (2 * s); d[k * 4] = H(t.h[k]); d[k * 4 + 1] = H(t.c[k] < 2 && sl < .75 ? 1 : 0); d[k * 4 + 2] = H(t.c[k] === 1 ? 1 : 0); d[k * 4 + 3] = H(1); }
    this.grassTex.needsUpdate = true;
  }
  makeGrass(t, r) {
    const N = this.q.grass; if (!N) return; const g = new THREE.InstancedBufferGeometry(), P = [], C = [], NR = [], R = rng(9);
    for (let b = 0; b < 3; b++) { const a = b * 2.1, x = Math.cos(a), z = Math.sin(a), w = .035, hh = .3 + b * .06, lx = z * .12, lz = -x * .12; P.push(-x * w, 0, -z * w, x * w, 0, z * w, lx, hh, lz); C.push(0, 0, 1); for (let i = 0; i < 3; i++) NR.push(0, 1, 0); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(C, 1));
    const off = new Float32Array(N * 4); for (let i = 0; i < N; i++) off.set([R(), R(), R() * 6.28, .6 + R() * .8], i * 4); g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = N;
    this.grassTex = new THREE.DataTexture(new Uint16Array(t.n * t.n * 4), t.n, t.n, THREE.RGBAFormat, THREE.HalfFloatType); this.grassTex.minFilter = this.grassTex.magFilter = THREE.LinearFilter; this.grassData(t);
    const o = r.userData.o, U = this.grassU = { cam: { value: new THREE.Vector3() }, hm: { value: this.grassTex }, gt: this.time, gs: { value: new THREE.Vector4(t.size, t.n, this.q.gr, 0) }, tp: { value: new THREE.Vector3(...o.p) }, ts: { value: new THREE.Vector3(...o.s) } };
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 off;attribute float tip;uniform vec3 cam,tp,ts;uniform vec4 gs;uniform float gt;uniform sampler2D hm;varying float vT;varying float vD;')
        .replace('#include <begin_vertex>', `float L=gs.z*2.;vec2 q=off.xy*L;vec2 w=q+floor((cam.xz-q)/L+.5)*L;vec2 lp=(w-tp.xz)/ts.xz;vec2 uv2=(lp/gs.x+.5)*(gs.y-1.)/gs.y+.5/gs.y;vec4 hs=texture2D(hm,uv2);
        float ins=step(abs(lp.x),gs.x*.5)*step(abs(lp.y),gs.x*.5);float fade=1.-smoothstep(gs.z*.6,gs.z,distance(w,cam.xz));float k=off.w*ins*smoothstep(.75,.98,hs.y)*fade;
        float cs=cos(off.z),sn=sin(off.z);vec3 pp=position;pp.xz=mat2(cs,sn,-sn,cs)*pp.xz;pp*=k*vec3(1.2,1.25,1.2);float wv=sin(gt*1.8+w.x*.35+w.y*.25)+.5*sin(gt*3.7+w.x*1.3);pp.x+=wv*.05*tip*k;pp.z+=wv*.03*tip*k;
        vec3 transformed=vec3(w.x,tp.y+hs.x*ts.y-.02,w.y)+pp;vT=tip;vD=hs.z;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;varying float vD;').replace('#include <color_fragment>', 'diffuseColor.rgb=mix(mix(vec3(.13,.33,.06),vec3(.05,.2,.04),vD),mix(vec3(.36,.58,.14),vec3(.13,.4,.09),vD),vT);')
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    };
    this.grass = new THREE.Mesh(g, m); this.grass.frustumCulled = false; this.grass.receiveShadow = this.q.shadow > 1024; this.grass.raycast = () => { }; this.scene.add(this.grass);
  }
}
const POND = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function isShown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
export { MODEL_COLORS };
const flick = (t, s) => { const a = Math.sin(t * 13 + s) * Math.sin(t * 7.3 + s * 2) + Math.sin(t * 31 + s) * .3, b = Math.sin(t * .9 + s); return b > .55 && a > .1 ? .12 : a < -.75 ? .45 : 1; };
