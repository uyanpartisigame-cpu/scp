// Duvar işleri: 3D ekranda duvar bulma, kapı/havalandırma açma, arkası boşsa oda ve tünel ekleme, anahtar koyma.
// o: kat planı nesnesi, M: planı, L: sahnenin nesne listesi (yerinde değişir)
import { STYLES, sides, edgePos, cellAt, cellPos, tidy } from './plan.js';
import { makeObject, LINES } from './schema.js';

const r2 = v => Math.round(v * 100) / 100, MAX = 50, STYLE = n => ({ ...STYLES.find(s => s[0] === n)[1] });
export const DOOR_CUT = { door_w: 'door', door_m: 'door', gate_m: 'gate', elevator: 'gate', ventcover: 'vent' }; // kapı nesnesi → duvardaki boşluk
const parse = k => [k[0], ...k.slice(2).split(',').map(Number)];
const spot = (o, M, k) => { const [a, b, r] = edgePos(M, k), S = o.s[0] || 1; return [[r2(o.p[0] + a * S), o.p[1], r2(o.p[2] + b * S)], r]; };
const onMap = (o, M, q) => { if (!q.edge) return false; const [p] = spot(o, M, q.edge); return Math.hypot(p[0] - q.p[0], p[2] - q.p[2]) < 1 && Math.abs(p[1] - q.p[1]) < 1; };
export const doorAt = (o, M, L, k) => L.find(q => q.edge === k && onMap(o, M, q));
export const isOuter = (M, k) => { const [a, b] = sides(M, k); return !a || !b; };
export const toLocal = (o, x, z) => [(x - o.p[0]) / (o.s[0] || 1), (z - o.p[2]) / (o.s[2] || 1)];

// yerel noktaya en yakın duvar parçası; ver: yüzey x'e mi z'ye mi bakıyor ('v' | 'h')
export function nearEdge(M, lx, lz, { max = .7, face, only } = {}) {
  const C = M.cell, cx = lx / C + M.n / 2, cz = lz / C + M.m / 2; let best = null, bd = max;
  for (let j = Math.floor(cz) - 1; j <= Math.floor(cz) + 1; j++) for (let i = Math.floor(cx) - 1; i <= Math.floor(cx) + 1; i++) for (const k of [`h:${i},${j}`, `v:${i},${j}`]) {
    const [a, b] = sides(M, k); if (a === b || only && !only(k)) continue; const h = k[0] === 'h', u = h ? cx - i : cz - j, d = Math.hypot(h ? cz - j : cx - i, Math.max(0, -u, u - 1)) * C + (face && face !== k[0] ? .12 : 0); if (d < bd) { bd = d; best = k; }
  } return best;
}
// planı ortası sabit kalacak şekilde büyütür
function grow(o, M, L, g) {
  const mine = L.filter(q => onMap(o, M, q)), sh = k => { const [t, x, z] = parse(k); return `${t}:${x + g},${z + g}`; }, n = M.n + 2 * g, m = M.m + 2 * g, c = Array(n * m).fill(0);
  for (let z = 0; z < M.m; z++) for (let x = 0; x < M.n; x++) c[(z + g) * n + x + g] = M.c[z * M.n + x]; M.e = Object.fromEntries(Object.entries(M.e).map(([k, v]) => [sh(k), v])); M.c = c; M.n = n; M.m = m; mine.forEach(q => q.edge = sh(q.edge)); return sh;
}
// dış duvarın dışarı bakan yönü
function face(M, k) { const [t, x, z] = parse(k), h = t === 'h', back = !!cellAt(M, x, z), s = back ? -1 : 1; return { h, s, d: h ? [0, s] : [s, 0], side: h ? [1, 0] : [0, 1], cell: h ? [x, back ? z - 1 : z] : [back ? x - 1 : x, z] }; }
const paintCell = (M, cells, R) => { const id = Math.max(0, ...Object.keys(M.r).map(Number)) + 1; M.r[id] = R; for (const [x, z] of cells) M.c[z * M.n + x] = id; return id; };
const roomStyle = (M, k, style) => { if (style != null) return { ...STYLES[style][1] }; const R = M.r[sides(M, k).find(Boolean)]; return R.low ? STYLE('Fabrika') : { ...R }; };
function addLamp(o, M, L, cx, cz) { const S = o.s[0] || 1, [lx, lz] = cellPos(M, cx + .5, cz + .5), q = makeObject('ceillamp', 'Tavan lambası', { dist: 11, power: .75 }); q.p = [r2(o.p[0] + lx * S), r2(o.p[1] + M.h * (o.s[1] || 1)), r2(o.p[2] + lz * S)]; L.push(name(L, q)); }
// dış duvarın arkasına yer açar. vent: tünel, road: koridor (ikisinin de ucunda oda); diğerleri: oda
// span: deliğin yan hücrelere taşması; len, size: hücre; far: tünelin öbür ucundaki açıklık
function behind(o, M, L, k, kind, { span = [0, 0], len = 3, size = 4, style = null, low = 1.2, far = 'vent' } = {}) {
  let [, x, z] = parse(k); const path = kind === 'vent' || kind === 'road', NEED = (path ? len : 0) + size + 2; let g = Math.max(0, NEED - x, NEED - z, x + NEED - M.n, z + NEED - M.m); g = Math.min(g, Math.floor((MAX - Math.max(M.n, M.m)) / 2)); if (g > 0) k = grow(o, M, L, g)(k);
  const { h, s, d, side, cell: a } = face(M, k), base = roomStyle(M, k, style), at = (i, j) => [a[0] + d[0] * i + side[0] * j, a[1] + d[1] * i + side[1] * j], inside = ([i, j]) => i >= 0 && j >= 0 && i < M.n && j < M.m, free = (i, j) => inside(at(i, j)) && !cellAt(M, ...at(i, j)), row = i => { for (let j = span[0]; j <= span[1]; j++) if (!free(i, j)) return false; return true; };
  const edge = i => { const [p, q] = at(i, 0); return h ? `h:${p},${s > 0 ? q : q + 1}` : `v:${s > 0 ? p : p + 1},${q}`; }, box = (i0, i1, j0, j1) => { const c = []; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) c.push(at(i, j)); return c; };
  let run = 0; while (run < NEED && row(run)) run++; if (!run) return null; let i0 = 0, out = 'room';
  if (path) { const meets = run <= len + 1 && inside(at(run, 0)), n = meets ? run : Math.min(len, run - 1); if (n > 0) { paintCell(M, box(0, n - 1, 0, 0), kind === 'vent' ? { ...STYLE('Metal tünel'), low } : base); M.e[edge(n)] = far; if (kind === 'road') addLamp(o, M, L, ...at((n - 1) / 2, 0)); if (meets) return { k, made: 'join' }; i0 = n; out = kind === 'vent' ? 'tunnel' : 'road'; } }
  let dep = Math.min(size, run - i0), [j0, j1] = span; const col = j => { for (let i = i0; i < i0 + dep; i++) if (!free(i, j)) return false; return true; }; if (dep > 1 && !col(j0 - 1) && !col(j1 + 1)) dep = Math.min(dep, 2); while (j1 - j0 < size - 1) { const A = col(j1 + 1) && (++j1, true), B = j1 - j0 < size - 1 && col(j0 - 1) && (--j0, true); if (!A && !B) break; }
  paintCell(M, box(i0, i0 + dep - 1, j0, j1), kind === 'road' && style == null ? { ...base } : base); addLamp(o, M, L, ...at(i0 + (dep - 1) / 2, (j0 + j1) / 2)); return { k, made: out };
}

// ---------- elle delme. u: duvar boyunca, y: yerden yükseklik (plan ölçüsünde metre)
// w, h: deliğin boyu; floor: yerden başlasın; one: tek duvar parçasında kalsın (yol ve tünel için)
export function holeAt(M, k, u, y, { w, h, floor, one }) {
  const C = M.cell, [t, x, z] = parse(k), hor = t === 'h', N = hor ? M.n : M.m, me = hor ? x : z, key = i => hor ? `h:${i},${z}` : `v:${x},${i}`, [a, b] = sides(M, k), good = i => { if (i < 0 || i >= N) return false; const [c, d] = sides(M, key(i)), e = M.e[key(i)]; return c === a && d === b && (!e || e.startsWith('x:')); };
  if (!good(me)) return null; let i0 = me, i1 = me; if (!one) { while (good(i0 - 1)) i0--; while (good(i1 + 1)) i1++; } const U0 = (i0 - N / 2) * C + .12, U1 = (i1 + 1 - N / 2) * C - .12, W = Math.min(w, U1 - U0), c = Math.min(U1 - W / 2, Math.max(U0 + W / 2, u)), R = Math.min(...[a, b].filter(Boolean).map(i => M.r[i].low || M.h));
  const hh = Math.min(h, R), lo = floor ? 0 : Math.max(0, Math.min(R - hh, y - hh / 2)), p = c - W / 2, q = c + W / 2, parts = []; for (let i = i0; i <= i1; i++) { const s = (i - N / 2) * C, A = Math.max(0, p - s), B = Math.min(C, q - s); if (B - A > .001) parts.push([i - me, r2(A), r2(B)]); } const low = lo < .3 ? 0 : lo;
  return { k, w: W, u: c, lo: r2(low), hi: r2(lo + hh), parts };
}
const putHole = (M, k, H) => { const [t, x, z] = parse(k); for (const [d, a, b] of H.parts) { const q = t === 'h' ? `h:${x + d},${z}` : `v:${x},${z + d}`, r = `${a},${b},${H.lo},${H.hi}`; M.e[q] = M.e[q]?.startsWith('x:') ? M.e[q] + ';' + r : 'x:' + r; } };
const lowFor = (M, ...H) => Math.min(M.h, Math.max(1.2, ...H.map(h => h.hi + .2)));
// back: tunnel | road | room | none
export function drill(o, M, L, H, { back, len, size, style }) {
  let k = H.k, made = null; if (isOuter(M, k) && back !== 'none') { const s = H.parts.map(p => p[0]), far = `x:${H.parts[0][1]},${H.parts[0][2]},${H.lo},${H.hi}`, r = behind(o, M, L, k, back === 'tunnel' ? 'vent' : back, { span: [Math.min(...s), Math.max(...s)], len, size, style, low: lowFor(M, H), far: back === 'tunnel' ? far : 'open' }); if (!r) return null; ({ k, made } = r); } putHole(M, k, H); tidy(M); return { k, made };
}
// iki duvarı boş hücrelerden geçen en kısa yolla bağlar
export function link(o, M, L, A, B, { back, style }) {
  if (!isOuter(M, A.k) || !isOuter(M, B.k)) return { err: 'Yol için arkası boş bir duvar seç. Bu duvarın arkasında zaten oda var' }; let ka = A.k, kb = B.k; if (ka === kb) return { err: 'Çıkış için başka bir duvara dokun' };
  const X = M.c.flatMap((v, i) => v ? [i % M.n] : []), Z = M.c.flatMap((v, i) => v ? [i / M.n | 0] : []), g = Math.min(Math.floor((MAX - Math.max(M.n, M.m)) / 2), Math.max(0, 3 - Math.min(...X), 3 - Math.min(...Z), Math.max(...X) + 4 - M.n, Math.max(...Z) + 4 - M.m)); if (g > 0) { const f = grow(o, M, L, g); ka = f(ka); kb = f(kb); }
  const a = face(M, ka).cell, b = face(M, kb).cell, id = ([x, z]) => z * M.n + x, ok = ([x, z]) => x >= 0 && z >= 0 && x < M.n && z < M.m && !cellAt(M, x, z); if (!ok(a) || !ok(b)) return { err: 'Burada yer kalmadı' };
  const from = new Map([[id(a), null]]), q = [a]; while (q.length && !from.has(id(b))) { const c = q.shift(); for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [c[0] + d[0], c[1] + d[1]]; if (ok(n) && !from.has(id(n))) { from.set(id(n), c); q.push(n); } } } if (!from.has(id(b))) return { err: 'Bu iki duvar arasında boş yer yok' };
  const cells = []; for (let c = b; c; c = from.get(id(c))) cells.push(c); const R = roomStyle(M, ka, style); paintCell(M, cells, back === 'tunnel' ? { ...STYLE('Metal tünel'), low: lowFor(M, A, B) } : R); if (back !== 'tunnel') for (let i = Math.min(2, cells.length >> 1); i < cells.length; i += 5) addLamp(o, M, L, ...cells[i]); putHole(M, ka, A); putHole(M, kb, B); tidy(M); return { k: kb, made: 'link', n: cells.length };
}
const name = (L, q) => { const b = q.name; let n = 1; while (L.some(z => z !== q && z.name === q.name)) q.name = `${b} ${++n}`; return q; };
const drop = (L, q) => { const i = L.indexOf(q); if (i >= 0) L.splice(i, 1); };
// duvarı aç: t = door | gate | vent | open | win | null (duvarı geri ör). ground: dış duvarın arkasında basılacak yer var. door: hazır kapı nesnesi
export function cutWall(o, M, L, k, t, { ground = false, door = null } = {}) {
  const old = doorAt(o, M, L, k); if (old && old !== door) drop(L, old); if (!t) { delete M.e[k]; return { k, door: null, made: null }; }
  let made = null; if (isOuter(M, k) && !ground && t !== 'win') { const b = behind(o, M, L, k, t); if (!b) return null; ({ k, made } = b); }
  M.e[k] = t; let q = door; if (!q && t !== 'open' && t !== 'win') { q = t === 'vent' ? makeObject('ventcover', 'Havalandırma kapağı', { comps: { open: { how: 'up' } } }) : t === 'gate' ? makeObject('gate_m', 'Büyük kapı', { comps: { open: { how: 'up' } } }) : makeObject('door_w', 'Kapı', { comps: { open: { how: 'swing' } } }); L.push(name(L, q)); }
  if (q) { const [p, r] = spot(o, M, k); q.edge = k; q.p = p; q.r = [0, Math.abs(q.r[1] % 180) === r ? q.r[1] : r, 0]; q.s = [o.s[0], o.s[1], o.s[0]]; if (!q.comps.open) q.comps.open = { how: t === 'door' ? 'swing' : 'up', lock: 'none', ch: 'red', auto: false }; } tidy(M); return { k, door: q, made };
}
// duvarı düz bir sıra hâlinde, aynı iki oda arasında seç
export function wholeWall(M, k) {
  const [t, x, z] = parse(k), key = i => t === 'h' ? `h:${x + i},${z}` : `v:${x},${z + i}`, [a, b] = sides(M, k), same = i => { const [c, d] = sides(M, key(i)); return c === a && d === b; }, out = [k]; for (const s of [1, -1]) for (let i = s; same(i) && !M.e[key(i)]; i += s) out.push(key(i)); return out;
}
export const keyFor = (L, d) => L.find(q => q.comps.item?.kind === 'key' && q.comps.item.ch === d.comps.open.ch);
// kapıyı anahtarlı yapar; rengi başka kapıda yoksa anahtarını da oyuncunun bulunduğu odaya koyar
export function lockWithKey(L, d) {
  const c = d.comps.open, used = new Set(L.filter(q => q !== d && (q.comps.open?.lock === 'key' || q.comps.item?.kind === 'key')).map(q => q.comps.open?.ch || q.comps.item.ch));
  if (c.lock !== 'key') { c.lock = 'key'; if (used.has(c.ch)) c.ch = Object.keys(LINES).find(k => !used.has(k)) || c.ch; if (d.type === 'door_w') { d.type = 'door_m'; delete d.color; c.how = 'slide'; } } const had = keyFor(L, d); if (had) return { key: had, isNew: false };
  const key = makeObject('bigkey', `${LINES[c.ch][0]} anahtar`, { comps: { item: { ch: c.ch }, bob: { h: .04 }, spin: { y: 70 } } }); key.p = keyPlace(L, d); L.push(name(L, key)); return { key, isNew: true };
}
function keyPlace(L, d) {
  const P = L.find(q => q.comps.player) || d, all = L.filter(q => q !== d && q.type !== 'map' && q.type !== 'terrain' && Math.abs(q.p[1] - P.p[1]) < 2); for (const o of L) if (o.type === 'map' && Math.abs(o.p[1] - P.p[1]) < 2) {
    const M = o.map, [lx, lz] = toLocal(o, P.p[0], P.p[2]), id = cellAt(M, Math.floor(lx / M.cell + M.n / 2), Math.floor(lz / M.cell + M.m / 2)); if (!id) continue; let best = null, bs = -1;
    for (let z = 0; z < M.m; z++) for (let x = 0; x < M.n; x++) if (cellAt(M, x, z) === id) { const [a, b] = cellPos(M, x + .5, z + .5), X = o.p[0] + a * o.s[0], Z = o.p[2] + b * o.s[0], n = Math.min(6, ...all.map(q => Math.hypot(q.p[0] - X, q.p[2] - Z))); if (n > bs) { bs = n; best = [r2(X), r2(o.p[1] + .05), r2(Z)]; } } if (best) return best;
  } return [r2(P.p[0] + 1.5), r2(P.p[1] + .05), r2(P.p[2] + 1)];
}

// ---------- havalandırma kapağı: delik tam kapağın arkasında ve kapak kadar
const lineOf = (M, k) => { const [t, x, z] = parse(k), h = t === 'h'; return { h, N: h ? M.n : M.m, key: i => h ? `h:${i},${z}` : `v:${x},${i}` }; };
const coverRect = (o, M, k, q) => { const [lx, lz] = toLocal(o, q.p[0], q.p[2]), u = k[0] === 'h' ? lx : lz, w = .96 * q.s[0] / (o.s[0] || 1), lo = Math.max(0, (q.p[1] - o.p[1]) / (o.s[1] || 1)); return { u, w, a: u - w / 2, b: u + w / 2, lo, hi: lo + .95 * q.s[1] / (o.s[1] || 1) }; };
// duvar sırasındaki elle delikler; all: değen bütün delikler, yoksa yalnızca kutunun içindekiler silinir
function fill(M, k, box, all) {
  const { N, key } = lineOf(M, k), C = M.cell, L = []; for (let i = 0; i < N; i++) { const e = M.e[key(i)], s = (i - N / 2) * C; if (e?.startsWith('x:')) for (const r of e.slice(2).split(';')) { const [a, b, lo, hi] = r.split(',').map(Number); L.push({ i, r, a: s + a, b: s + b, lo, hi }); } else if (all && ['open', 'vent'].includes(e)) { const g = e === 'vent' ? (C - .96) / 2 : 0; L.push({ i, a: s + g, b: s + C - g, lo: 0, hi: g ? .95 : M.h }); } }
  const gone = new Set(), hit = (p, q) => p.a < q.b + .03 && p.b > q.a - .03 && p.lo < q.hi + .03 && p.hi > q.lo - .03, todo = [box]; if (all) while (todo.length) { const c = todo.pop(); for (const r of L) if (!gone.has(r) && hit(c, r)) { gone.add(r); todo.push(r); } } else for (const r of L) if (r.a > box.a - .05 && r.b < box.b + .05 && Math.abs(r.lo - box.lo) < .1 && Math.abs(r.hi - box.hi) < .1) gone.add(r);
  for (const i of new Set([...gone].map(r => r.i))) { const rest = L.filter(r => r.i === i && !gone.has(r)).map(r => r.r); if (rest.length) M.e[key(i)] = 'x:' + rest.join(';'); else delete M.e[key(i)]; } return gone.size;
}
// kapağın arkasındaki delik tam ona göre mi?
export function coverFits(o, M, k, q) { if (q.edge) return M.e[q.edge] === 'vent' && onMap(o, M, q); const c = coverRect(o, M, k, q), { N, key } = lineOf(M, k), C = M.cell; let w = 0, big = false; for (let i = 0; i < N; i++) { const e = M.e[key(i)], s = (i - N / 2) * C; if (!e?.startsWith('x:')) { if (e === 'open' && c.a < s + C && c.b > s) return false; continue; } for (const r of e.slice(2).split(';')) { const [a, b, lo, hi] = r.split(',').map(Number), A = s + a, B = s + b; if (B < c.a - .03 || A > c.b + .03) continue; if (A < c.a - .08 || B > c.b + .08 || hi > c.hi + .12 || lo < c.lo - .12) big = true; w += Math.min(B, c.b) - Math.max(A, c.a); } } return !big && w > c.w - .15; }
// old: kapağın önceki hâli (taşınınca eski delik kapanır)
export function coverHole(o, M, L, k, q, { ground, back = 'tunnel', len = 3, size = 4, style = null, old } = {}) {
  const was = old || q, ek = q.edge; if (ek) { if (onMap(o, M, was) && M.e[ek] === 'vent') delete M.e[ek]; delete q.edge; } if (old && !ek) { const ok = nearEdge(M, ...toLocal(o, old.p[0], old.p[2]), { max: .5, face: Math.abs(old.r[1] % 180) === 90 ? 'v' : 'h' }); if (ok) fill(M, ok, coverRect(o, M, ok, old), false); }
  const y = (q.p[1] - o.p[1]) / (o.s[1] || 1); if (y < 1.6 && !old) q.p[1] = o.p[1]; let c = coverRect(o, M, k, q); if (!old) fill(M, k, c, true); const H = holeAt(M, k, c.u, c.lo + (c.hi - c.lo) / 2, { w: c.w, h: c.hi - c.lo, floor: c.lo < .01, one: isOuter(M, k) && !ground }); if (!H) return null;
  const [a, b, r] = edgePos(M, k), S = o.s[0] || 1, v = k[0] === 'h'; q.p = [r2(o.p[0] + (v ? H.u : a) * S), r2(o.p[1] + H.lo * (o.s[1] || 1)), r2(o.p[2] + (v ? b : H.u) * S)]; q.r = [0, Math.abs(q.r[1] % 180) === r ? q.r[1] : r, 0]; if (!q.comps.open) q.comps.open = { how: 'up', lock: 'none', ch: 'red', auto: false };
  return drill(o, M, L, H, { back: ground ? 'none' : back, len, size, style });
}
