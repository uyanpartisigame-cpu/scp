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
// dış duvarın arkasına yer açar. vent: tünel, ucunda oda; diğerleri: oda
function behind(o, M, L, k, kind) {
  let [t, x, z] = parse(k), g = 0; const NEED = 9; g = Math.max(0, NEED - x, NEED - z, x + NEED - M.n, z + NEED - M.m); if (g) { g = Math.min(g, Math.floor((MAX - Math.max(M.n, M.m)) / 2)); if (g > 0) { k = grow(o, M, L, g)(k); [t, x, z] = parse(k); } }
  const h = t === 'h', flip = h ? !!cellAt(M, x, z) : !!cellAt(M, x, z), s = flip ? -1 : 1, d = h ? [0, s] : [s, 0], a = h ? [x, flip ? z - 1 : z] : [flip ? x - 1 : x, z], side = h ? [1, 0] : [0, 1];
  const inId = sides(M, k).find(Boolean), base = M.r[inId].low ? STYLE('Fabrika') : { ...M.r[inId] }, at = (i, j) => [a[0] + d[0] * i + side[0] * j, a[1] + d[1] * i + side[1] * j], inside = ([i, j]) => i >= 0 && j >= 0 && i < M.n && j < M.m, free = (i, j) => inside(at(i, j)) && !cellAt(M, ...at(i, j));
  const edge = i => { const [p, q] = at(i, 0); return h ? `h:${p},${s > 0 ? q : q + 1}` : `v:${s > 0 ? p : p + 1},${q}`; }; // i. hücrenin bize bakan kenarı
  const paint = (i0, i1, j0, j1, R) => { const id = Math.max(0, ...Object.keys(M.r).map(Number)) + 1; M.r[id] = R; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const [p, q] = at(i, j); M.c[q * M.n + p] = id; } return id; };
  let run = 0; while (run < 9 && free(run, 0)) run++; if (!run) return null; const meets = run < 9 && inside(at(run, 0)); let i0 = 0, out = 'room';
  if (kind === 'vent') { const len = meets ? run : Math.min(3, run - 1); if (len > 0) { paint(0, len - 1, 0, 0, { ...STYLE('Metal tünel'), low: 1.2 }); M.e[edge(len)] = 'vent'; if (meets) return { k, made: 'join' }; i0 = len; out = 'tunnel'; } }
  let dep = Math.min(4, run - i0), j0 = 0, j1 = 0; const col = j => { for (let i = i0; i < i0 + dep; i++) if (!free(i, j)) return false; return true; }; if (dep > 1 && !col(-1) && !col(1)) dep = Math.min(dep, 2); while (j1 - j0 < 3) { const A = j1 - j0 < 3 && col(j1 + 1) && ++j1, B = j1 - j0 < 3 && col(j0 - 1) && (--j0, true); if (!A && !B) break; }
  paint(i0, i0 + dep - 1, j0, j1, base); const mid = at(i0 + (dep - 1) / 2, (j0 + j1) / 2), S = o.s[0] || 1, [lx, lz] = cellPos(M, mid[0] + .5, mid[1] + .5), lamp = makeObject('ceillamp', 'Tavan lambası', { dist: 11, power: .75 }); lamp.p = [r2(o.p[0] + lx * S), r2(o.p[1] + M.h * S), r2(o.p[2] + lz * S)]; L.push(name(L, lamp)); return { k, made: out };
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
