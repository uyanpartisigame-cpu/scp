// Kat planı: odalar, duvarlar, kapı boşlukları. Veri tek nesnede durur (o.map), geometri ve çarpışma buradan üretilir.
// e değeri: kapı türü ya da elle delik 'x:…'. r[no].low: alçak tavan (tünel). map = { n, m, cell, h, c:[oda no], r:{ no: stil }, e:{ 'h:x,z' | 'v:x,z': tür }, top }
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const STYLES = [
  ['Fabrika', { w: 'brick', wc: '#b5835c', f: 'concrete', fc: '#8d9096', cc: '#565b66' }], ['Oyuncak odası', { w: 'paper', wc: '#e9bd57', f: 'check', fc: '#d9604a', cc: '#f0e2c4' }],
  ['Hastane', { w: 'tile', wc: '#a9cfc4', f: 'tile', fc: '#dfe6e6', cc: '#cfd6d8' }], ['Ahşap ev', { w: 'paper', wc: '#8f6a78', f: 'wood', fc: '#9a6a42', cc: '#d8c8b0' }],
  ['Ofis', { w: 'dirty', wc: '#cfd3c2', f: 'carpet', fc: '#4f6a86', cc: '#e4e4dc' }], ['Bodrum', { w: 'concrete', wc: '#7d7a74', f: 'dirty', fc: '#6b655c', cc: '#4c4a47' }],
  ['Metal tünel', { w: 'metal', wc: '#76808f', f: 'grate', fc: '#6a7280', cc: '#4b525e' }], ['Okul', { w: 'dirty', wc: '#8fc0d8', f: 'wood', fc: '#c79a5f', cc: '#f0efe6' }],
  ['Kale', { w: 'brick', wc: '#8d8a88', f: 'brick', fc: '#77736e', cc: '#5f5c58' }], ['Gece odası', { w: 'stars', wc: '#3f4f8f', f: 'carpet', fc: '#6b4a8f', cc: '#2f3a6b' }],
];
export const OPENINGS = { door: ['Kapı', 1.2, 0, 2.2], gate: ['Geniş kapı', 1.8, 0, 2.6], open: ['Geçit'], vent: ['Havalandırma', .96, 0, .95], win: ['Pencere', 1.3, 1, 2.1] };
export const newMap = (n = 24, m = 18) => ({ n, m, cell: 2, h: 3.2, c: Array(n * m).fill(0), r: {}, e: {}, top: true });
export const cellAt = (M, x, z) => x < 0 || z < 0 || x >= M.n || z >= M.m ? 0 : M.c[z * M.n + x];
// kenarın iki yanındaki hücreler
export const sides = (M, k) => { const [t, x, z] = [k[0], ...k.slice(2).split(',').map(Number)]; return t === 'h' ? [cellAt(M, x, z - 1), cellAt(M, x, z)] : [cellAt(M, x - 1, z), cellAt(M, x, z)]; };
export const isWall = (M, k) => { const [a, b] = sides(M, k); return a !== b && M.e[k] !== 'open'; };
export function room(M, x, z, w, h, style) {
  const id = Math.max(0, ...Object.keys(M.r).map(Number)) + 1; M.r[id] = { ...style }; for (let j = Math.max(0, z); j < Math.min(M.m, z + h); j++) for (let i = Math.max(0, x); i < Math.min(M.n, x + w); i++) M.c[j * M.n + i] = id; tidy(M); return id;
}
export function erase(M, x, z, w, h) { for (let j = Math.max(0, z); j < Math.min(M.m, z + h); j++) for (let i = Math.max(0, x); i < Math.min(M.n, x + w); i++) M.c[j * M.n + i] = 0; tidy(M); }
// elle açılan delikler: 'x:a,b,alt,üst;…' (a, b: duvar parçasının başından metre)
export const holesOf = t => typeof t === 'string' && t.startsWith('x:') ? t.slice(2).split(';').map(r => r.split(',').map(Number)) : null;
// duvarı kalmayan kapıları ve kullanılmayan odaları atar
export function tidy(M) { const use = new Set(M.c); for (const k in M.r) if (!use.has(+k)) delete M.r[k]; for (const k in M.e) { const [a, b] = sides(M, k); if (a === b) delete M.e[k]; } }
export const cellPos = (M, x, z) => [(x - M.n / 2) * M.cell, (z - M.m / 2) * M.cell]; // hücre köşesinin yerel yeri
export const edgePos = (M, k) => { const [t, x, z] = [k[0], ...k.slice(2).split(',').map(Number)], [a, b] = cellPos(M, x, z), c = M.cell / 2; return t === 'h' ? [a + c, b, 0] : [a, b + c, 90]; };

const T = .1; // duvarın her yüzünün kalınlığı
// kutular: { p, s, pat, col, solid, top, edge }
export function mapBoxes(M) {
  const out = [], C = M.cell, H = M.h, add = (x0, y0, z0, x1, y1, z1, pat, col, o) => { if (x1 - x0 > .001 && y1 - y0 > .001 && z1 - z0 > .001) out.push({ p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0], pat, col, solid: true, ...o }); };
  // zemin ve tavan: aynı odanın hücreleri dikdörtgenlerde birleşir
  const done = new Uint8Array(M.n * M.m);
  for (let z = 0; z < M.m; z++) for (let x = 0; x < M.n; x++) {
    const id = cellAt(M, x, z); if (!id || done[z * M.n + x]) continue; let w = 1, d = 1; const ok = (i, j) => cellAt(M, i, j) === id && !done[j * M.n + i]; while (ok(x + w, z)) w++;
    grow: while (true) { for (let i = 0; i < w; i++) if (!ok(x + i, z + d)) break grow; d++; } for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) done[(z + j) * M.n + x + i] = 1;
    const [a, b] = cellPos(M, x, z), R = M.r[id]; add(a, -.2, b, a + w * C, 0, b + d * C, R.f, R.fc); if (M.top !== false && !R.sky) { const t = R.low || H; add(a, t, b, a + w * C, t + .15, b + d * C, '', R.cc, { top: true }); }
  }
  // duvarlar: her oda kendi yüzünü kendi boyasıyla örer
  for (const hor of [true, false]) { const A = hor ? M.n : M.m, B = hor ? M.m : M.n; for (let j = 0; j <= B; j++) for (const side of [0, 1]) {
    const key = i => hor ? `h:${i},${j}` : `v:${j},${i}`, me = i => hor ? cellAt(M, i, j - 1 + side) : cellAt(M, j - 1 + side, i), ot = i => hor ? cellAt(M, i, j - side) : cellAt(M, j - side, i), kind = i => i < 0 || i >= A || !me(i) || me(i) === ot(i) ? null : M.e[key(i)] || 'wall';
    const line = (j - B / 2) * C, t0 = side ? line : line - T, t1 = side ? line + T : line, put = (u0, y0, u1, y1, pat, col, o = {}, g = 0) => { const q0 = t0 - (side ? 0 : g), q1 = t1 + (side ? g : 0); hor ? add(u0, y0, q0, u1, y1, q1, pat, col, o) : add(q0, y0, u0, q1, y1, u1, pat, col, o); };
    for (let i = 0; i < A; i++) {
      const k = kind(i); if (!k || k === 'open') continue; const id = me(i), R = M.r[id], H = R.low || M.h; let u0 = (i - A / 2) * C, u1 = u0 + C;
      if (k === 'wall') { const s = i; while (kind(i + 1) === 'wall' && me(i + 1) === id) i++; u1 = (i + 1 - A / 2) * C; if (hor) { if (!kind(s - 1) && me(s - 1) === id && ot(s - 1) === id) u0 -= T; if (!kind(i + 1) && me(i + 1) === id && ot(i + 1) === id) u1 += T; } put(u0, 0, u1, H, R.w, R.wc); put(u0, 0, u1, .14, '', '#3d3a3a', { solid: false }, .03); continue; }
      const hs = holesOf(k); if (hs) { const X = [...new Set([0, C, ...hs.flatMap(h => [h[0], h[1]])])].sort((p, q) => p - q); for (let n = 0; n < X.length - 1; n++) { const a = X[n], b = X[n + 1]; let y = 0; for (const h of hs.filter(h => h[0] < b - .001 && h[1] > a + .001).sort((p, q) => p[2] - q[2])) { if (h[2] > y) put(u0 + a, y, u0 + b, Math.min(h[2], H), R.w, R.wc); y = Math.max(y, h[3]); } if (y < H) put(u0 + a, y, u0 + b, H, R.w, R.wc); if (!hs.some(h => h[0] < b - .001 && h[1] > a + .001 && h[2] < .14)) put(u0 + a, 0, u0 + b, .14, '', '#3d3a3a', { solid: false }, .03); } continue; }
      const [, w, lo, hi] = OPENINGS[k], a = u0 + (C - w) / 2, b = a + w, top = Math.min(hi, H - .1), fr = k === 'vent' ? '#8b94a3' : k === 'win' ? '#e6dfd0' : '#5a4034', F = { solid: false };
      put(u0, 0, a, H, R.w, R.wc); put(b, 0, u1, H, R.w, R.wc); put(a, top, b, H, R.w, R.wc); if (lo) put(a, 0, b, lo, R.w, R.wc);
      put(a - .09, lo, a, top + .09, '', fr, F, .03); put(b, lo, b + .09, top + .09, '', fr, F, .03); put(a, top, b, top + .09, '', fr, F, .03); if (lo) put(a - .09, lo - .07, b + .09, lo, '', fr, F, .05);
    }
  } }
  return out;
}
// desen başına bir geometri
export function mapGeometries(M) {
  const G = new Map(), c = new THREE.Color(); for (const b of mapBoxes(M)) { const g = new THREE.BoxGeometry(...b.s); g.translate(...b.p); c.set(b.col); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); const k = (b.pat || '') + (b.top ? '|top' : ''); (G.get(k) || G.set(k, []).get(k)).push(g); }
  return [...G].map(([k, l]) => { const g = mergeGeometries(l); l.forEach(x => x.dispose()); return { pat: k.split('|')[0], top: k.endsWith('|top'), g }; });
}
// dünya noktası hangi odada?
export function roomAt(M, lx, lz) { return cellAt(M, Math.floor(lx / M.cell + M.n / 2), Math.floor(lz / M.cell + M.m / 2)); }

// ---------- desenler: renkle çarpılan gri tonlu döşeme resimleri
export const PATS = { '': 'Düz', brick: 'Tuğla', tile: 'Karo', wood: 'Tahta', concrete: 'Beton', metal: 'Metal levha', check: 'Dama', paper: 'Duvar kâğıdı', carpet: 'Halı', dirty: 'Kirli boya', hazard: 'Uyarı şeridi', grate: 'Izgara', stars: 'Yıldızlı' };
export const PAT_M = { brick: 1.6, tile: 1.6, wood: 2, concrete: 4, metal: 2, check: 2, paper: 1.2, carpet: 1, dirty: 4, hazard: 1, grate: .5, stars: 1.6 }; // resmin kapladığı metre
const pc = {};
export function patTexture(name) {
  if (pc[name]) return pc[name]; const N = 256, k = document.createElement('canvas'); k.width = k.height = N; const x = k.getContext('2d'); let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647, g = (v, a = 1) => `rgba(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0},${a})`, box = (a, b, w, h, v, al) => { x.fillStyle = g(v, al); x.fillRect(a, b, w, h); };
  const spot = (n, lo, hi, v, a) => { for (let i = 0; i < n; i++) { const r = lo + R() * (hi - lo), cx = R() * N, cy = R() * N; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { const q = x.createRadialGradient(cx + dx, cy + dy, 0, cx + dx, cy + dy, r); q.addColorStop(0, g(v, a)); q.addColorStop(1, g(v, 0)); x.fillStyle = q; x.fillRect(cx + dx - r, cy + dy - r, r * 2, r * 2); } } }, dust = (n, a) => { for (let i = 0; i < n; i++) box(R() * N, R() * N, 1 + R() * 2, 1 + R() * 2, R() < .5 ? .3 : 1, a); };
  box(0, 0, N, N, .92);
  if (name === 'brick') { box(0, 0, N, N, .62); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const v = .8 + R() * .2, a = i * 64 + (j % 2) * 32, b = j * 32; for (const o of [0, N]) { box(a + 2 + o, b + 2, 60, 28, v); box(a + 2 + o, b + 2, 60, 3, Math.min(1, v + .08)); box(a + 2 + o, b + 27, 60, 3, v - .15); } } dust(500, .12); spot(8, 20, 60, .3, .2); }
  else if (name === 'tile') { box(0, 0, N, N, .66); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = .93 + R() * .07; box(i * 64 + 2, j * 64 + 2, 60, 60, v); box(i * 64 + 2, j * 64 + 2, 60, 3, 1); box(i * 64 + 2, j * 64 + 59, 60, 3, v - .12); } spot(6, 15, 45, .35, .16); }
  else if (name === 'wood') { for (let j = 0; j < 6; j++) { const b = j * N / 6, v = .78 + R() * .2; box(0, b, N, N / 6, v); for (let q = 0; q < 9; q++) box(0, b + R() * 40, N, 1, v - .12 + R() * .1, .5); box(0, b, N, 2, .42); const e = R() * N; box(e, b, 2, N / 6, .42); } }
  else if (name === 'concrete') { spot(40, 20, 70, .6, .16); spot(30, 20, 60, 1, .25); dust(1600, .12); box(0, 0, N, 2, .6); box(0, 0, 2, N, .6); }
  else if (name === 'metal') { box(0, 0, N, N, .86); for (let i = 0; i < 400; i++) box(R() * N, R() * N, 20 + R() * 40, 1, .7 + R() * .3, .25); for (const a of [0, 128]) { box(a, 0, 3, N, .45); box(a + 3, 0, 2, N, 1); box(0, a, N, 3, .45); box(0, a + 3, N, 2, 1); } for (const a of [14, 114, 142, 242]) for (const b of [14, 114, 142, 242]) { x.fillStyle = g(.5); x.beginPath(); x.arc(a + 1, b + 1, 5, 0, 7); x.fill(); x.fillStyle = g(1); x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); } spot(6, 20, 50, .35, .2); }
  else if (name === 'check') { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { box(i * 64, j * 64, 64, 64, (i + j) % 2 ? .99 : .42); box(i * 64, j * 64, 64, 1, .3); box(i * 64, j * 64, 1, 64, .3); } spot(6, 15, 50, .3, .18); }
  else if (name === 'paper') { for (let i = 0; i < 8; i++) box(i * 32, 0, 16, N, .78); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = i * 64 + 40, b = j * 64 + (i % 2) * 32 + 16; x.fillStyle = g(1); for (let q = 0; q < 4; q++) { x.beginPath(); x.ellipse(a + [0, 5, 0, -5][q], b + [-5, 0, 5, 0][q], 4, 4, 0, 0, 7); x.fill(); } x.fillStyle = g(.55); x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); } spot(4, 30, 60, .35, .18); }
  else if (name === 'carpet') { box(0, 0, N, N, .85); for (let i = 0; i < 9000; i++) box(R() * N, R() * N, 2, 3, .6 + R() * .4, .5); }
  else if (name === 'dirty') { spot(26, 20, 80, .45, .2); for (let i = 0; i < 16; i++) { const a = R() * N, l = 40 + R() * 140, b = R() * N; const q = x.createLinearGradient(0, b, 0, b + l); q.addColorStop(0, g(.35, .3)); q.addColorStop(1, g(.35, 0)); x.fillStyle = q; x.fillRect(a, b, 2 + R() * 7, l); } dust(600, .12); }
  else if (name === 'hazard') { box(0, 0, N, N, 1); x.fillStyle = g(.14); for (let i = -2; i < 5; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128 + 64, 0); x.lineTo(i * 128 - 192, 256); x.lineTo(i * 128 - 256, 256); x.fill(); x.beginPath(); x.moveTo(i * 128 + 128, 0); x.lineTo(i * 128 + 192, 0); x.lineTo(i * 128 - 64, 256); x.lineTo(i * 128 - 128, 256); x.fill(); } spot(5, 15, 40, .5, .2); }
  else if (name === 'grate') { box(0, 0, N, N, .3); for (const a of [0, 64, 128, 192]) { box(a, 0, 18, N, .85); box(0, a, N, 18, .95); } }
  else if (name === 'stars') { for (let i = 0; i < 26; i++) { const a = 12 + R() * 232, b = 12 + R() * 232, r = 4 + R() * 8; x.fillStyle = g(1); x.shadowColor = g(1, .8); x.beginPath(); for (let q = 0; q < 10; q++) { const t = q * Math.PI / 5, l = q % 2 ? r * .45 : r; x.lineTo(a + Math.sin(t) * l, b - Math.cos(t) * l); } x.fill(); } x.globalCompositeOperation = 'destination-over'; x.globalCompositeOperation = 'darken'; box(0, 0, N, N, .99, 0); x.globalCompositeOperation = 'source-over'; const im = x.getImageData(0, 0, N, N); for (let i = 0; i < im.data.length; i += 4) { const v = im.data[i] > 240 ? 255 : 150; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; } x.putImageData(im, 0, 0); }
  const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return pc[name] = t;
}
