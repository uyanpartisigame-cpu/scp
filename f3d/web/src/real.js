// Görünüm tarzları: gerçekçi dokular, gökyüzü, ağaçlar; düşük poligon ve eski oyun görünümü.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { realUrl, realJson } from './assets.js';
export const STYLES = { real: ['Gerçekçi', 'Gerçek çim, duvar, ağaç ve ışık'], toon: ['Çizgi film', 'Yumuşak ve renkli, F3D\'nin ilk hâli'], flat: ['Düşük poligon', 'Köşeli, sade yüzeyler, çok hızlı'], retro: ['Eski oyun', 'Pikselli, 90\'ların konsolu gibi'] };
// doku katmanları (web/real/tex/index.json sırası) ve ekrandaki adları
export const LAYERS = ['grass', 'forest', 'dirt', 'sand', 'rock', 'snow', 'moss', 'asphalt', 'brick', 'brickw', 'stone', 'tile', 'concrete', 'plaster', 'oak', 'carpet', 'planks', 'bark', 'metal', 'roof'];
export const SURFACES = { '': 'Kendiliğinden', brick: 'Tuğla', brickw: 'Beyaz tuğla', concrete: 'Beton', plaster: 'Sıva', planks: 'Ahşap kaplama', oak: 'Parke', stone: 'Taş döşeme', tile: 'Karo', roof: 'Kiremit', metal: 'Metal', asphalt: 'Asfalt', grass: 'Çim', dirt: 'Toprak', forest: 'Orman toprağı', sand: 'Kum', rock: 'Kaya', moss: 'Yosunlu kaya', snow: 'Kar', bark: 'Ağaç kabuğu', carpet: 'Kumaş' };
const L = n => LAYERS.indexOf(n), N = LAYERS.length;

// ---------- doku dizisi: bütün malzemeler tek çizimde kullanılır
const U = { rC: { value: null }, rN: { value: null }, rM: { value: Array.from({ length: N }, () => new THREE.Vector4(.3, .3, .3, .5)) } }; let have = 0, want = 0, hasN = false; export const texU = U;
function arr(size, srgb, fill) { const d = new Uint8Array(size * size * 4 * N); if (fill) for (let i = 0; i < d.length; i += 4) { const c = fill((i / 4 / size / size) | 0); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } const t = new THREE.DataArrayTexture(d, size, size, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = size > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = size > 1; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
U.rC.value = arr(1, true, () => [148, 148, 148]); U.rN.value = arr(1, false, () => [128, 128, 210]);
async function fill(size, suf, srgb) { const t = arr(size, srgb), d = t.image.data, c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true }); await Promise.all(LAYERS.map(async (n, i) => { const b = await createImageBitmap(await (await fetch(realUrl(`tex/${n}${suf}.webp`))).blob(), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', colorSpaceConversion: 'none' }); x.globalCompositeOperation = 'copy'; x.drawImage(b, 0, 0); b.close?.(); d.set(x.getImageData(0, 0, size, size).data, i * size * size * 4); })); return t; }
let job = Promise.resolve();
export function loadTextures(size, normals, done) {
  if (size <= have && (!normals || hasN)) return job; if (size <= want && (!normals || hasN === 1)) return job; want = Math.max(size, want); if (normals) hasN ||= 1;
  return job = job.then(async () => { const m = await realJson('tex/index.json'); m.forEach(([, s, c], i) => U.rM.value[i].set(c[0], c[1], c[2], 1 / s)); if (size > have) { const o = U.rC.value; U.rC.value = await fill(size, '', true); o.dispose(); have = size; if (hasN === 2) hasN = normals ? 1 : false; } if (normals && hasN !== 2) { const o = U.rN.value; U.rN.value = await fill(size, '_n', false); o.dispose(); hasN = 2; } done?.(); }).catch(e => console.error('Dokular açılamadı', e));
}
const HEAD = `precision highp sampler2DArray;uniform sampler2DArray rC;uniform sampler2DArray rN;uniform vec4 rM[${N}];`;

// eşya türüne göre ipucu: b yapı, n doğa, m metal, f kumaş, w ahşap
const KIND = {}; for (const [k, l] of Object.entries({ b: 'house tower hut cabin barn castle castlewall castlegate temple column ruin statue fountain well fencestone skyscraper apartment shop lighthouse pyramid windmill bridge tombstone box rbox arch dome map', n: 'rock cliff boulder island tree pine palm bush fern tallgrass flower mushroom cactus log stump volcano sunflower tulip rosebush lilypad seaweed coral coralfan deadtree bamboo birch', m: 'car truck racecar barrel lamp streetlight trafficlight stopsign hydrant mailbox trash machine generator pipes pipe valve gear cannon satellite solar moonbase rocket door_m gate_m elevator locker sword shield key anchor bigkey ventcover cage camera', f: 'sofa bed tent tipi balloon airballoon hay scarecrow', w: 'crate fence fencewhite door_w table chair bookshelf desk bench dock boat sailboat pirateship pallet sign ladder chest stairs boxes' })) l.split(' ').forEach(t => KIND[t] = k);
export const kindOf = t => KIND[t] || 'x'; const KN = { x: 0, b: 1, n: 2, m: 3, f: 4, w: 5 };
const PAT_L = { brick: 'brick', tile: 'tile', wood: 'oak', concrete: 'concrete', metal: 'metal', carpet: 'carpet', dirty: 'plaster' };
export const patLayer = p => PAT_L[p];
const PICK = `float pickL(vec3 c,int k){float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),s=(mx-mn)/(mx+.001);
if(k==3)return ${L('metal')}.;if(k==4)return ${L('carpet')}.;if(k==5)return s>.2&&c.r>c.b?${L('planks')}.:${L('metal')}.;
if(s>.25&&c.g>c.r*1.08&&c.g>c.b*1.1)return ${L('grass')}.;
if(k==2)return s<.3?(mx>.75?${L('snow')}.:${L('rock')}.):c.r>c.g&&c.g>c.b&&mx<.5?${L('bark')}.:${L('moss')}.;
if(s<.22)return mx>.6?${L('plaster')}.:mx>.12?(k==1?${L('stone')}.:${L('concrete')}.):${L('metal')}.;
if(c.r>c.g&&c.g>=c.b*.9&&s>.45&&c.g>c.b*1.25)return mx<.55?${L('planks')}.:${L('plaster')}.;
if(k==1&&c.r>c.g*1.7)return ${L('roof')}.;return ${L('plaster')}.;}`;
// herhangi bir malzemeye gerçek doku giydirir. layer: sabit katman adı ya da boş (renge göre seçer)
export function realSurface(s, { layer, kind = 'x', std, tint = true, emis = 0, sharp }) {
  Object.assign(s.uniforms, U); const fix = layer ? L(layer) : -1;
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vPp,vPn;flat varying float vLy;${PICK}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvPp=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz))*position;vPn=objectNormal;vLy=${fix >= 0 ? fix + '.' : `pickL(color.rgb,${KN[kind] || 0})`};`);
  let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}varying vec3 vPp,vPn;flat varying float vLy;uniform mat3 normalMatrix;vec2 rU[3];vec3 rW;`);
  f = f.replace('#include <color_fragment>', `#include <color_fragment>
  int ly=int(vLy+.5);{vec3 n0=normalize(vPn),q=vPp*rM[ly].w;rW=abs(n0);${std && !sharp ? 'rW=pow(rW,vec3(8.));rW/=rW.x+rW.y+rW.z;' : 'rW=rW.y>=max(rW.x,rW.z)?vec3(0,1,0):rW.x>rW.z?vec3(1,0,0):vec3(0,0,1);'}
  rU[0]=vec2(q.z,-q.y);rU[1]=ly==${L('roof')}?(abs(n0.x)>abs(n0.z)?vec2(q.z,q.x*sign(n0.x)):vec2(q.x,q.z*sign(n0.z))):q.xz;rU[2]=vec2(q.x,-q.y);if(ly==${L('bark')}){rU[0].y*=.6;rU[2].y*=.6;}}
  vec3 tx=${std && !sharp ? 'texture(rC,vec3(rU[0],vLy)).rgb*rW.x+texture(rC,vec3(rU[1],vLy)).rgb*rW.y+texture(rC,vec3(rU[2],vLy)).rgb*rW.z' : 'texture(rC,vec3(rW.y>.5?rU[1]:rW.x>.5?rU[0]:rU[2],vLy)).rgb'};
  ${fix >= 0 && !tint ? 'diffuseColor.rgb=tx;' : fix >= 0 ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),.15)*mix(vec3(1.),tx/rM[ly].rgb,.92)*.85;' : 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),.3)*mix(vec3(1.),min(tx/rM[ly].rgb,vec3(3.)),.9)*.8;'}`);
  if (std) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  vec3 r0=texture(rN,vec3(rU[0],vLy)).rgb,r1=texture(rN,vec3(rU[1],vLy)).rgb,r2=texture(rN,vec3(rU[2],vLy)).rgb;roughnessFactor=clamp(dot(vec3(r0.b,r1.b,r2.b),rW)*(roughnessFactor/.75),.06,1.);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {vec2 a=r0.xy*2.-1.,b=r1.xy*2.-1.,c=r2.xy*2.-1.;vec3 on=normalize(vPn)+(vec3(0.,a.y,a.x)*rW.x+vec3(b.x,0.,-b.y)*rW.y+vec3(c.x,c.y,0.)*rW.z)*.9;normal=normalize(normalMatrix*on)${''};if(!gl_FrontFacing)normal=-normal;}`);
  if (emis) f = f.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${(+emis).toFixed(2)};`);
  s.fragmentShader = f;
}

// ---------- arazi: her boya kendi gerçek dokusuyla, kenarlar dokuya göre karışır
const TP = [['grass', 1.55, 1.6, 1.25], ['grass', 1, 1.1, .9], ['dirt', 1.5, 1.45, 1.35], ['sand', .8, .78, .72], ['rock', .95, 1, 1.05], ['snow', .95, .95, .96], ['stone', 1, .98, .94], ['rock', 2.6, .5, .15], ['grass', 3.2, 1.6, 3.6], ['grass', 2, 1.3, 5], ['snow', .6, .8, .95], ['asphalt', .8, .8, .8], ['sand', .55, .68, 1.05], ['grass', 3.3, 2.3, .9]];
export function paintAttr(g, t) { const n = t.c.length, A = [0, 1, 2, 3].map(i => g.attributes['pw' + i] || (g.setAttribute('pw' + i, new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)), g.attributes['pw' + i])); for (const a of A) { a.array.fill(0); a.needsUpdate = true; } const M = t.n, Kw = [1, 4, 6, 4, 1]; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = j * M + i, c0 = t.c[o]; let own = 255; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const q = Math.min(M - 1, Math.max(0, j + b)) * M + Math.min(M - 1, Math.max(0, i + a)), c = t.c[q]; if (c !== c0) { const w = Kw[a + 2] * Kw[b + 2] * .99; own -= w; A[c >> 2].array[o * 4 + (c & 3)] += w; } } A[c0 >> 2].array[o * 4 + (c0 & 3)] += Math.min(255, own); } }
export function realTerrain(s, { std, lite }) {
  Object.assign(s.uniforms, U, { pT: { value: TP.map(p => new THREE.Vector4(p[1], p[2], p[3], L(p[0]))) } });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pw0,pw1,pw2,pw3;varying vec4 vw0,vw1,vw2,vw3;varying vec3 vWp,vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;vWn=objectNormal;vw0=pw0;vw1=pw1;vw2=pw2;vw3=pw3;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}uniform vec4 pT[14];varying vec4 vw0,vw1,vw2,vw3;varying vec3 vWp,vWn;uniform mat3 normalMatrix;
  float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
  vec3 tR;vec3 tN;
  vec3 lay(int p,vec2 w){vec4 q=pT[p];vec2 u=w*rM[int(q.w)].w;vec3 c=texture(rC,vec3(u,q.w)).rgb;${lite ? '' : 'vec3 c2=texture(rC,vec3(u.yx*.27+.37,q.w)).rgb;c=mix(c,c*c2/(rM[int(q.w)].rgb+.01),.6);'}${std ? 'tR=texture(rN,vec3(u,q.w)).rgb;' : ''}return c*q.rgb;}`)
    .replace('#include <color_fragment>', `
  float W[16];for(int i=0;i<4;i++){W[i]=vw0[i];W[4+i]=vw1[i];W[8+i]=vw2[i];W[12+i]=vw3[i];}vec3 gn=normalize(vWn);float n1=ns(vWp.xz*.9),n2=ns(vWp.xz*4.3),n3=ns(vWp.xz*.06+7.);
  float st=smoothstep(.2,.38,1.-gn.y+(n2-.5)*.1);float soft=W[0]+W[1]+W[2]+W[3]+W[13];if(W[3]>.5)st=smoothstep(.34,.5,1.-gn.y);W[4]+=st*soft*3.;
  int a=0,b=0;float wa=-1.,wb=-1.;for(int i=0;i<14;i++){float w=W[i];if(w>wa){wb=wa;b=a;wa=w;a=i;}else if(w>wb){wb=w;b=i;}}
  vec2 gp=a==4||st>.5?(abs(gn.x)>abs(gn.z)?vec2(vWp.z,-vWp.y):vec2(vWp.x,-vWp.y)):vWp.xz;if(gn.y>.72)gp=vWp.xz;
  vec3 ca=lay(a,a==4?gp:vWp.xz);tN=tR;if(wb>.02){vec3 cb=lay(b,b==4?gp:vWp.xz);vec3 nb=tR;float la=dot(ca,vec3(.4)),lb=dot(cb,vec3(.4));float k=smoothstep(-.16,.16,(wb-wa)+(n2-.5)*.55+(n1-.5)*.35)*smoothstep(.02,.1,wb);ca=mix(ca,cb,k);tN=mix(tN,nb,k);}
  ca*=mix(.78,1.18,n3)*(.9+.2*n1);if(a<2||a==13)ca=mix(ca,ca*vec3(1.25,1.08,.7),smoothstep(.45,.9,ns(vWp.xz*.11+31.)*.7+n1*.3)*.6);diffuseColor.rgb=ca;`);
  if (std) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(tN.b+.05,.35,1.);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 t=tN.xy*2.-1.;normal=normalize(normalMatrix*(gn+vec3(t.x,0.,-t.y)*.9));}');
}

// ---------- düşük poligon ve eski oyun
export function retroShader(s) { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=gl_Position;q.xyz/=q.w;q.xy=floor(q.xy*vec2(170.,110.)+.5)/vec2(170.,110.);q.xyz*=q.w;gl_Position=q;}'); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n{vec2 c=mod(floor(gl_FragCoord.xy),2.);float d=(c.x+c.y*2.-1.5)*.012;gl_FragColor.rgb=floor((gl_FragColor.rgb+d)*22.+.5)/22.;}'); }

// ---------- gökyüzü: bulutlu gök bir kez küpe çizilir, sonra bedava kullanılır
const SKYF = `varying vec3 d;uniform vec3 top,bot,sunC,sunD;uniform float cl,dk,seed;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,r=0.;for(int i=0;i<6;i++){r+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.3);a*=.5;}return r;}
void main(){vec3 n=normalize(d);float y=max(n.y,0.);float s=max(dot(n,sunD),0.);vec3 c=mix(bot,top,1.-exp(-y*3.4));c+=sunC*(pow(s,6.)*.10+pow(s,48.)*.22)*dk;c=mix(c,bot*.55,clamp(-n.y*4.,0.,1.));
if(cl>0.&&n.y>.015){vec3 p=vec3(n.xz/(n.y+.13)*1.25,seed);float q=fb(p+.35*fb(p*1.7));float m=smoothstep(1.02-cl*.56,1.3-cl*.56,q+.22);vec3 lp=p+vec3(sunD.xz/(sunD.y+.25)*.16,0.);float l=smoothstep(.75,.3,fb(lp+.35*fb(lp*1.7))-.0);
vec3 lit=mix(bot*.62+.05*dk,sunC*1.02+.1*dk,l)*mix(.55,1.,dk);lit+=sunC*pow(s,10.)*.5*(1.-m)*dk;float fd=smoothstep(.015,.2,n.y);c=mix(c,mix(bot,lit,.35+.65*fd),m*fd*.95);}
c+=sunC*(smoothstep(.99965,.9999,s)*9.)*dk;gl_FragColor=vec4(c,1.);}`;
let skyScene;
export function bakeSky(r, { top, bot, sunC, sunD, clouds, dark, size, seed = 3 }) {
  if (!skyScene) { const u = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, cl: { value: 0 }, dk: { value: 1 }, seed: { value: 3 } }, m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKYF })); m.frustumCulled = false; skyScene = new THREE.Scene(); skyScene.add(m); skyScene.userData = { u }; }
  const u = skyScene.userData.u; u.top.value.copy(top); u.bot.value.copy(bot); u.sunC.value.copy(sunC); u.sunD.value.copy(sunD); u.cl.value = clouds; u.dk.value = dark; u.seed.value = seed;
  const t = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(.1, 10, t), tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; c.update(r, skyScene); r.toneMapping = tm; return t;
}

// ---------- gerçek ağaçlar
export const TREES = { oak: ['Meşe', .28, 3], oakbig: ['Ulu meşe', .5, 5], ash: ['Dişbudak', .26, 3.4], aspen: ['Huş ağacı', .16, 4], pine: ['Çam ağacı', .24, 4], pinebig: ['Dev çam', .42, 7], palm: ['Hurma palmiyesi', .2, 6], bush1: ['Gür çalı', 0, 0], bush2: ['Alçak çalı', 0, 0], bush3: ['Sık çalı', 0, 0] };
// gerçekçi tarzda eski ağaç türleri bunlarla çizilir: [tür, boy oranı]
export const AS_TREE = { tree: ['oak', .55], maple: ['oak', .62], appletree: ['ash', .45], orangetree: ['ash', .42], cherry: ['ash', .45], willow: ['oakbig', .42], poplar: ['aspen', .6], birch: ['aspen', .5], acacia: ['oakbig', .36], pine: ['pine', .55], snowpine: ['pine', .55], xmastree: ['pine', .5], palm: ['palm', .6], bush: ['bush2', .5], rosebush: ['bush3', .7], fern: ['bush1', .35] };
const TR = new Map(), TT = new THREE.TextureLoader(), ttex = new Map(); const tt = (f, srgb) => { let t = ttex.get(f); if (!t) { t = TT.load(realUrl('tree/' + f)); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ttex.set(f, t); } return t; };
function leafGeo(p, uv, H, bush) { // yaprak normalleri taçtan dışarı bakar: yumuşak, dolgun gölgelenir
  const n = p.length / 3, N3 = new Float32Array(n * 3), idx = [], sw = new Float32Array(n); let cx = 0, cz = 0, lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { cx += p[i * 3] / n; cz += p[i * 3 + 2] / n; lo = Math.min(lo, p[i * 3 + 1]); hi = Math.max(hi, p[i * 3 + 1]); } const cy = lo + (hi - lo) * .35;
  for (let i = 0; i < n; i++) { const x = p[i * 3] - cx, y = (p[i * 3 + 1] - cy) * 1.1 + H * .06, z = p[i * 3 + 2] - cz, l = Math.hypot(x, y, z) || 1; N3[i * 3] = x / l; N3[i * 3 + 1] = y / l; N3[i * 3 + 2] = z / l; sw[i] = Math.min(1, l / (H * .35)); } for (let i = 0; i < n; i += 4) idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('ao', new THREE.BufferAttribute(sw, 1)); g.setIndex(idx); return g;
}
function palmGeo(lod) { // eğri gövde ve sarkan dallar
  const H = 8, S = [6, 4, 3][lod], R = [12, 6, 4][lod], T = new THREE.BufferGeometry(), p = [], n = [], uv = [], ix = [], bend = t => Math.pow(t, 1.8) * 1.1; for (let i = 0; i <= S * 2; i++) { const t = i / (S * 2), r = .2 - .09 * t + (t < .06 ? .09 * (1 - t / .06) : 0); for (let j = 0; j <= S + 1; j++) { const a = j / (S + 1) * Math.PI * 2; p.push(bend(t) + Math.cos(a) * r, t * H * .9, Math.sin(a) * r); n.push(Math.cos(a), 0, Math.sin(a)); uv.push(j / (S + 1), t * 7); } } for (let i = 0; i < S * 2; i++) for (let j = 0; j <= S; j++) { const a = i * (S + 2) + j, b = a + S + 2; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  T.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); T.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); T.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); T.setIndex(ix);
  const q = [], u = [], F = [22, 14, 9][lod], C = [5, 3, 2][lod], top = [bend(1), H * .9]; for (let i = 0; i < F; i++) { const a = i * 2.399 + .3, el = .95 - (i / F) * 1.25, L = 2.9 + (i * 7 % 5) * .13, w = lod === 2 ? 1 : .62, pt = k => { const d = k * L, y = Math.sin(el) * d - k * k * (1.35 + .5 * (1 - el)) * .9; return [Math.cos(el) * d * (1 - .12 * k * k), y]; }; for (let c = 0; c < C; c++) { const k0 = c / C, k1 = (c + 1) / C, A = pt(k0), B = pt(k1), P = (k, e, s) => { const fold = -Math.abs(s) * .16; return [top[0] + Math.cos(a) * e[0] - Math.sin(a) * s * w, top[1] + e[1] + fold, Math.sin(a) * e[0] + Math.cos(a) * s * w]; }; for (const [s0, s1, x0, x1] of lod === 2 ? [[-1, 1, 0, 1]] : [[-1, 0, 0, .5], [0, 1, .5, 1]]) { q.push(...P(k0, A, s0), ...P(k0, A, s1), ...P(k1, B, s1), ...P(k1, B, s0)); u.push(x0, 1 - k0, x1, 1 - k0, x1, 1 - k1, x0, 1 - k1); } } }
  return { trunk: T, leaf: leafGeo(new Float32Array(q), new Float32Array(u), H) };
}
export function treeKind(id) {
  let p = TR.get(id); if (p) return p; p = (async () => {
    if (id === 'palm') return { id, h: 8, lod: [0, 1, 2].map(palmGeo), bark: 'willow', leaf: 'palm', tint: '#ffffff', rep: [1, 1] };
    const ix = (await realJson('tree/index.json'))[id], b = await (await fetch(realUrl(`tree/${id}.bin`))).arrayBuffer(), A = (i, T) => new T(b, ix.a[i][0], ix.a[i][1]), lod = []; for (let l = 0; l < 3; l++) { const o = l * 6, pos = i => Float32Array.from(A(o + i, Int16Array), v => v / 1000), T = new THREE.BufferGeometry(); T.setAttribute('position', new THREE.BufferAttribute(pos(0), 3)); T.setAttribute('normal', new THREE.BufferAttribute(A(o + 1, Int8Array), 3, true)); T.setAttribute('uv', new THREE.BufferAttribute(A(o + 2, Float32Array), 2)); T.setIndex(new THREE.BufferAttribute(A(o + 3, Uint16Array), 1)); lod.push({ trunk: T, leaf: leafGeo(pos(4), Float32Array.from(A(o + 5, Uint8Array), v => v / 255), ix.h, id[0] === 'b') }); }
    return { id, h: ix.h, lod, bark: ix.bark, leaf: ix.leaf, tint: id === 'bush3' ? new THREE.Color('#9fc27a') : new THREE.Color(ix.tint), rep: [ix.ts[0], 1 / ix.ts[1]] };
  })(); TR.set(id, p); return p;
}
export class Forest {
  constructor(st) { this.st = st; this.list = new Set(); this.kinds = new Map(); this.g = new THREE.Group(); st.scene.add(this.g); this.m = new Map(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.last = -1; }
  mat(k, leaf) {
    const q = this.st.q, retro = this.st.sty === 'retro', key = k.id + leaf + q.std + this.st.sty; let m = this.m.get(key); if (m) return m; const T = this.st.time, C = leaf ? { map: tt(`leaf_${k.leaf}.webp`, true) } : {}; if (!leaf) { const ld = (f, c) => { const x = TT.load(realUrl('tree/' + f)); x.wrapS = x.wrapT = THREE.RepeatWrapping; if (c) x.colorSpace = THREE.SRGBColorSpace; x.repeat.set(k.rep[0], k.rep[1]); x.anisotropy = 4; return x; }; C.map = ld(`bark_${k.bark}.webp`, 1); if (q.std) C.normalMap = ld(`bark_${k.bark}_n.webp`); }
    if (leaf) { C.side = THREE.DoubleSide; C.alphaTest = .4; C.color = new THREE.Color(k.tint).lerp(new THREE.Color('#fff'), .3).multiplyScalar(k.leaf === 'pine' ? .95 : .82); } m = q.std ? new THREE.MeshStandardMaterial({ ...C, roughness: leaf ? 1 : .95, envMapIntensity: leaf ? .6 : 1 }) : new THREE.MeshLambertMaterial(C);
    m.onBeforeCompile = s => { s.uniforms.wt = T; s.uniforms.wH = { value: k.h }; s.uniforms.sD = this.st.skyU.sunD; s.uniforms.sC = { value: this.st.sun.color };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float wt,wH;${leaf ? 'attribute float ao;varying float vAo;varying vec3 vW,vTi;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n{vec3 ip=instanceMatrix[3].xyz;float y=position.y/wH;float w1=sin(wt*.9+ip.x*.3+ip.z*.2)*.035*wH*y*y;transformed.x+=w1;transformed.z+=w1*.5;${leaf ? 'transformed+=vec3(sin(wt*2.3+position.x*2.+position.y*3.+ip.x),sin(wt*1.9+position.z*2.5+ip.z)*.6,cos(wt*2.1+position.z*2.+position.y+ip.x))*.022*ao;vAo=ao;vW=(instanceMatrix*vec4(transformed,1.)).xyz;float r=fract(sin(dot(ip.xz,vec2(12.98,78.2)))*43758.5);vTi=mix(vec3(.82,.95,.8),vec3(1.16,1.05,.9),r);' : ''}}\n#endif`);
      if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;varying vec3 vW,vTi;uniform vec3 sD,sC;').replace('#include <alphatest_fragment>', 'diffuseColor.a*=1.+length(fwidth(vMapUv))*9.;\n#include <alphatest_fragment>\ndiffuseColor.rgb*=vTi*mix(.38,1.08,smoothstep(.15,1.,vAo));').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <emissivemap_fragment>', '{vec3 e=normalize(cameraPosition-vW);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.15,.5)*sC*pow(max(dot(-e,sD),0.),3.)*.55*vAo;}');
      if (retro) retroShader(s); }; m.customProgramCacheKey = () => 'tr' + leaf + this.st.sty; this.m.set(key, m); return m;
  }
  reset() { this.m.forEach(m => m.dispose()); this.m.clear(); this.g.children.slice().forEach(x => { x.dispose(); x.removeFromParent(); }); this.kinds.forEach(k => k.b = null); this.last = -1; }
  add(r, id) { const e = { r, id }; r.userData.tree = e; this.list.add(e); this.last = -1; return treeKind(id).then(async k => { await Promise.all([`leaf_${k.leaf}.webp`, `bark_${k.bark}.webp`].map(f => { const m = new Image; m.src = realUrl('tree/' + f); tt(f, true); return m.decode().catch(() => { }); })); if (!this.kinds.has(id)) this.kinds.set(id, { k, b: null }); e.k = this.kinds.get(id); e.rad = k.h * .75; this.last = -1; return k; }); }
  clear() { this.list.clear(); this.last = -1; for (const c of this.g.children) c.count = 0; }
  update(cam, moving) {
    if (!this.list.size) return; const t = this.st.time.value; this.n = (this.n || 0) + 1; const mv = !this.cp || this.cp.distanceToSquared(cam.position) > .25 || this.cq.angleTo(cam.quaternion) > .02; if (this.last >= 0 && !moving && !mv) return; if (this.last >= 0 && this.list.size > 300 && this.n % 3) return; this.last = t; this.cp = cam.position.clone(); this.cq = cam.quaternion.clone(); cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const q = this.st.q, D0 = [12, 15, 18, 28, 46][q.i] ** 2, D1 = [30, 38, 50, 80, 140][q.i] ** 2, far = (this.st.scene.fog?.far || 400) + 15, S = new THREE.Sphere();
    for (const K of this.kinds.values()) if (K.b) K.b.forEach(b => b.forEach(m => m.count = 0));
    for (const e of this.list) { const K = e.k; if (!K) continue; if (!e.r.parent) { this.list.delete(e); continue; } let o = e.r, vis = true; for (; o; o = o.parent) if (!o.visible) { vis = false; break; } if (!vis) continue; const M = e.r.matrixWorld, me = M.elements, s = Math.hypot(me[4], me[5], me[6]) * (e.r.userData.treeS || 1), dx = me[12] - cam.position.x, dy = me[13] - cam.position.y, dz = me[14] - cam.position.z, d = dx * dx + dy * dy + dz * dz, R = e.rad * s; if (d > (far + R) ** 2) continue; S.center.set(me[12], me[13] + R * .66, me[14]); S.radius = R * 1.15; if (d > 900 && !this.fr.intersectsSphere(S)) continue;
      const big = Math.max(1, s * K.k.h / 9) ** 2, l = d < D0 * big ? 0 : d < D1 * big ? 1 : 2; K.b ||= [0, 1, 2].map(l => this.bucket(K.k, l, 16)); let b = K.b[l], i = b[0].count; if (i >= b[0].instanceMatrix.count) { const nb = this.bucket(K.k, l, i * 2); b.forEach((m, j) => { nb[j].instanceMatrix.array.set(m.instanceMatrix.array); nb[j].count = m.count; m.dispose(); m.removeFromParent(); }); K.b[l] = b = nb; } const ts = e.r.userData.treeS || 1; for (const m of b) { const a = m.instanceMatrix.array, j = i * 16; for (let c = 0; c < 16; c++) a[j + c] = me[c] * (c < 12 ? ts : 1); m.count = i + 1; } }
    for (const K of this.kinds.values()) if (K.b) K.b.forEach(b => b.forEach(m => { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }));
  }
  bucket(k, l, n) { return [k.lod[l].trunk, k.lod[l].leaf].map((g, i) => { const m = new THREE.InstancedMesh(g, this.mat(k, i), n); m.count = 0; m.frustumCulled = false; m.castShadow = !!this.st.q.shadow && l < 2; m.receiveShadow = l < 2; m.raycast = () => { }; if (i) { m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tt(`leaf_${k.leaf}.webp`, true), alphaTest: .4, side: THREE.DoubleSide }); } this.g.add(m); return m; }); }
}

// ---------- gerçek eşyalar (Poly Haven, CC0)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), ML = new Map(); export const realModels = () => realJson('model/index.json');
export function realModel(id) { let p = ML.get(id); if (!p) ML.set(id, p = loader.loadAsync(realUrl(`model/${id}.glb`)).then(g => { g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (m.isMesh) m.userData.shared = true; }); return g; })); return p; }

const RS = { day: ['#2a5fa6', '#b4cde2', '#fff0dc', 1], sunset: ['#33467f', '#e6a678', '#ff9f5a', .8], dawn: ['#4a72b0', '#e6c4a8', '#ffd2a0', .85], cloudy: ['#8795a3', '#c3cbd1', '#dfe6ec', .55], night: ['#050916', '#16223f', '#8fa6e0', .22], jungle: ['#3f7ba6', '#c6d8c0', '#fff0cf', .9], dark: ['#030408', '#07090f', '#aab4d8', 0] };
const CL = { day: .55, sunset: .6, dawn: .5, cloudy: 1.15, night: .45, jungle: .7, aurora: 0, space: 0, galaxy: 0, dark: 0 };
// saat alçaldıkça gündüz göğü altın rengine döner
export function realSky(e, base) { const r = RS[e.sky] || base.slice(1), c = r.slice(0, 3).map(x => new THREE.Color(x)); let p = r[3]; const k = e.sky === 'day' || e.sky === 'jungle' ? THREE.MathUtils.smoothstep(32 - e.time, 0, 27) : 0; if (k) { c[0].lerp(new THREE.Color('#3b5288'), k * .7); c[1].lerp(new THREE.Color('#eab385'), k * .85); c[2].lerp(new THREE.Color('#ffa765'), k); p *= 1 - k * .12; } return { top: c[0], bot: c[1], sun: c[2], pow: p, clouds: e.clouds ? CL[e.sky] ?? .5 : 0 }; }
