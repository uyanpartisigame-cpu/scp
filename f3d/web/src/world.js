// Dünya üretici: birkaç ayardan arazisi, ağaçları, köyü, yolları, altınları ve düşmanları olan oynanabilir bir sahne kurar.
import { makeObject, newScene } from './schema.js';
import { newTerrain, packTerrain, terrainHeight } from './stage.js';
import { rng } from './models.js';
// boya numaraları: 0 çim, 1 koyu çim, 2 toprak, 3 kum, 4 kaya, 5 kar, 6 taş yol, 7 lav
const COL = { green: ['#5fae4a', '#7dba48', '#4f9d4f'], fall: ['#d9822b', '#c9502e', '#e0b03a'], pink: ['#ff9ccf', '#f7b6dd', '#b28cff'], snow: ['#e9f3fb', '#cfe3f0', '#8fb9a8'], dark: ['#4a7d57', '#3d6b5c'], fl: ['#ff8fb8', '#ffd34d', '#ffffff', '#b28cff'] };
export const THEMES = {
  meadow: { n: 'Yeşil vadi', c: ['#7fb85c', '#3d8fe0'], g: 0, g2: 1, path: 2, sky: 'day', music: 'happy', tr: [['tree', COL.green], ['tree', COL.green], ['pine']], sm: [['bush'], ['flower', COL.fl], ['flower', COL.fl], ['mushroom']], rk: '#a39c92', foe: '#6fce5a' },
  desert: { n: 'Çöl', c: ['#ecd596', '#e08b4a'], g: 3, g2: 3, path: 6, sky: 'day', music: 'mystery', tr: [['palm'], ['cactus'], ['cactus']], sm: [['cactus'], ['rock', ['#c99a68']]], rk: '#c08a5c', foe: '#f09a45' },
  snow: { n: 'Karlı dağ', c: ['#f4f8ff', '#8fb3d9'], g: 5, g2: 5, path: 4, sky: 'cloudy', music: 'calm', tr: [['pine', COL.snow], ['pine']], sm: [['rock', ['#b9c4d1']], ['bush', ['#cfe0ea']]], rk: '#8e99a8', foe: '#5ab4e6', fx: 'snow' },
  autumn: { n: 'Sonbahar', c: ['#d9822b', '#8a5a38'], g: 1, g2: 2, path: 2, sky: 'sunset', music: 'calm', tr: [['tree', COL.fall], ['tree', COL.fall], ['pine']], sm: [['mushroom'], ['bush', COL.fall], ['log']], rk: '#978b7d', foe: '#e67fc0', fx: 'leaf' },
  candy: { n: 'Şeker diyarı', c: ['#ffb3dc', '#8f7af0'], g: 0, g2: 3, path: 5, sky: 'candy', music: 'happy', tr: [['tree', COL.pink], ['mushroom', ['#ff6fae', '#8f7af0'], 3]], sm: [['flower', COL.fl], ['gem', COL.pink], ['mushroom', ['#ff6fae']]], rk: '#c9a6e8', foe: '#ff8fb8' },
  volcano: { n: 'Yanardağ', c: ['#ff5a1f', '#33262b'], g: 4, g2: 2, path: 3, sky: 'sunset', music: 'action', tr: [['pine', ['#5b4a45', '#6b5148']], ['cliff', ['#5c5054']]], sm: [['rock', ['#5c5054']], ['log', ['#4a3630']]], rk: '#4e4549', foe: '#ff6b3d', fx: 'spark', lava: 1 },
  night: { n: 'Gece ormanı', c: ['#26346b', '#070b22'], g: 1, g2: 1, path: 6, sky: 'night', music: 'mystery', tr: [['tree', COL.dark], ['pine', ['#2f6b5a']]], sm: [['mushroom', ['#5ab4e6', '#b28cff']], ['flower', ['#9fd8ff']], ['bush', COL.dark]], rk: '#6d7385', foe: '#b28cff', lamps: 1 },
};
export const worldDefaults = () => ({ theme: 'meadow', size: 110, hills: .5, trees: .5, houses: 4, coins: 30, foes: 5, sea: true, hero: 'bear', seed: 1 + Math.floor(Math.random() * 99999) });
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, r2 = v => Math.round(v * 100) / 100;
function noise(seed) { const R = rng(seed), T = Float32Array.from({ length: 4096 }, R), h = (x, y) => T[((x & 63) + (y & 63) * 64)]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v * 1; }; }

export function makeWorld(w, name) {
  const T = THEMES[w.theme] || THEMES.meadow, R = rng(w.seed * 7919 + 13), N = noise(w.seed), S = w.size, H = S / 2, sc = newScene(name || T.n), taken = [];
  const fbm = (x, z) => N(x * .028 + 9, z * .028 + 5) * .62 + N(x * .066 + 31, z * .066) * .28 + N(x * .15, z * .15 + 17) * .1;
  Object.assign(sc.env, { sky: T.sky, music: T.music, time: T.sky === 'sunset' ? 26 : 48, water: !!w.sea, waterY: -.5, waterColor: T.lava ? '#e8481c' : w.theme === 'candy' ? '#ff9fd6' : '#22a5c9', fog: .35, killY: -14, grass: T.g < 2 });
  // hedef tepe ve köy merkezleri
  const ta = R() * 6.283, gx = Math.cos(ta) * H * .55, gz = Math.sin(ta) * H * .55, hv = [], town = Math.min(H * .3, 7 + w.houses * 1.1);
  for (let i = 0; i < w.houses; i++) { const a = ta + 1 + (i + .5) / w.houses * 4.3, r = town * (.8 + (i % 2) * .35); hv.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const road = (x, z) => { const q = Math.sin(x * .13) * 1.6 + Math.sin(z * .17) * 1.4; let d = seg(x + q, z - q, 0, 0, gx, gz); for (const [a, b] of hv) d = Math.min(d, seg(x, z, 0, 0, a, b)); return d; };
  const amp = 2 + w.hills * 15, n = S <= 80 ? 81 : S <= 130 ? 105 : 129, top = 3.5 + w.hills * 7;
  const t = newTerrain(S, n, (x, z) => {
    const d = Math.hypot(x, z), flat = ss(town * 1.15, town * 1.9, d); let h = .6 + Math.max(0, fbm(x, z) - .36) * amp * flat; h += top * ss(H * .42, 3, Math.hypot(x - gx, z - gz));
    const e = Math.max(Math.abs(x), Math.abs(z)) / H; if (w.sea) { const c = d / H + (N(x * .05 + 3, z * .05 + 8) - .5) * .22; h = h * ss(.93, .68, c) - 3.2 * ss(.7, .95, c); } else h += ss(.8, 1, e) * (9 + w.hills * 8);
    const p = road(x, z); let c = p < 1.25 && h > -.1 ? T.path : h > amp * .5 + 3 && w.theme !== 'desert' ? T.lava ? 7 : 4 : N(x * .09 + 40, z * .09) > .62 ? T.g2 : T.g; if (w.sea && h < .1) c = T.lava ? 4 : 3; return [r2(h), c];
  });
  const y = (x, z) => terrainHeight(t, x, z) ?? 0, slope = (x, z) => Math.hypot(y(x + .7, z) - y(x - .7, z), y(x, z + .7) - y(x, z - .7)) / 1.4;
  const add = (type, nm, x, z, o = {}, dy = 0) => { const e = makeObject(type, nm, o); e.p = [r2(x), r2(y(x, z) + dy), r2(z)]; sc.objects.push(e); return e; };
  const free = (x, z, r) => !taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r), hold = (x, z, r) => taken.push([x, z, r]);
  add('terrain', 'Arazi', 0, 0, { terrain: packTerrain(t) }).p = [0, 0, 0];
  add(w.hero, 'Oyuncu', 0, 0, { r: [0, Math.round(Math.atan2(gx, gz) * 57.3), 0], comps: { player: {} } }, .05); hold(0, 0, 2.5);
  hv.forEach(([x, z], i) => { add('house', 'Ev', x, z, { r: [0, Math.round(Math.atan2(-x, -z) * 57.3), 0], color: ['#d9604a', '#4f7fc4', '#57a862', '#e0a03a'][i % 4] }, -.05); hold(x, z, 3.2); if (T.lamps || i % 2) { const lx = x * .62, lz = z * .62 + 1.6; add('lamp', 'Lamba', lx, lz); hold(lx, lz, .8); } });
  const need = Math.max(0, Math.round(w.coins * .5)); if (w.houses) { const a = ta + .55, x = Math.cos(a) * 4, z = Math.sin(a) * 4; add(w.hero === 'bunny' ? 'cat' : 'bunny', 'Köylü', x, z, { r: [0, Math.round(Math.atan2(-x, -z) * 57.3), 0], comps: { npc: { text: `Hoş geldin!\nYolu izleyip tepedeki yıldıza ulaş.${need ? `\nÖnce ${need} altın toplaman gerekiyor.` : ''}` } } }); hold(x, z, 1.2); }
  add('star', 'Yıldız', gx, gz, { s: [1.6, 1.6, 1.6], comps: { goal: { need, next: 'next' }, spin: {}, bob: {} } }, .4); hold(gx, gz, 3); add('flag', 'Kayıt bayrağı', gx * .5, gz * .5, { comps: { check: {} } }); hold(gx * .5, gz * .5, 1);
  const spot = (fn, tries = 60) => { for (let i = 0; i < tries; i++) { const x = (R() - .5) * S * .9, z = (R() - .5) * S * .9, h = y(x, z); if ((w.sea ? h > .15 : Math.max(Math.abs(x), Math.abs(z)) < H * .8) && fn(x, z, h)) return [x, z]; } return null; };
  const line = Math.min(w.coins, Math.round(w.coins * .4)); let left = w.coins; for (let i = 0; i < line; i++) { const k = .12 + i / line * .78, x = gx * k, z = gz * k; if (!free(x, z, .4)) continue; add('coin', 'Altın', x, z, { comps: { collect: {}, spin: { y: 120 } } }, .25); hold(x, z, .5); left--; }
  while (left-- > 0) { const p = spot((x, z) => slope(x, z) < .7 && free(x, z, .8)); if (!p) break; add('coin', 'Altın', ...p, { comps: { collect: {}, spin: { y: 120 } } }, .25); hold(...p, .6); }
  for (let i = 0; i < w.foes; i++) { const p = spot((x, z) => slope(x, z) < .5 && Math.hypot(x, z) > town * 1.5 && free(x, z, 1.5)); if (!p) break; const bee = i % 4 === 3; add(bee ? 'bee' : 'slime', bee ? 'Arı' : 'Jöle', ...p, bee ? { comps: { enemy: { fly: true, speed: 3.2 } } } : { color: T.foe, comps: { enemy: {} } }, bee ? 1.2 : 0); hold(...p, 1.5); }
  for (let i = 0; i < 3; i++) { const p = spot((x, z) => slope(x, z) < .4 && free(x, z, 1)); if (p) { add('crate', 'Kasa', ...p, { comps: { breakable: { drop: 2 } } }); hold(...p, 1); } }
  const area = S * S / 12100, put = (cnt, L, lo, hi, gap, sl, dy) => { for (let i = 0; i < cnt; i++) { const p = spot((x, z) => slope(x, z) < sl && road(x, z) > 1.7 + gap * .4 && free(x, z, gap), 14); if (!p) continue; const [ty, cs, big] = L[Math.floor(R() * L.length)], s = r2((lo + R() * (hi - lo)) * (big || 1)); add(ty, { tree: 'Ağaç', pine: 'Çam', palm: 'Palmiye', cactus: 'Kaktüs', rock: 'Kaya', cliff: 'Büyük kaya', bush: 'Çalı', flower: 'Çiçek', mushroom: 'Mantar', log: 'Kütük', gem: 'Kristal' }[ty], ...p, { r: [0, Math.round(R() * 360), 0], s: [s, s, s], ...(cs ? { color: cs[Math.floor(R() * cs.length)] } : {}) }, dy); hold(...p, gap); } };
  put(Math.min(260, Math.round(110 * w.trees * area)), T.tr, .85, 1.5, 1.5, .8, -.08); put(Math.round(14 * area), [['rock', [T.rk]]], .5, 1.5, 1, 1, -.08); put(Math.min(160, Math.round((20 + 60 * w.trees) * area)), T.sm, .7, 1.3, .5, .8, -.03);
  if (T.fx) { const e = add('empty', { snow: 'Kar yağışı', leaf: 'Yapraklar', spark: 'Kıvılcım' }[T.fx], 0, 0, { comps: { parts: { kind: T.fx, area: 16, rate: 3 } } }, T.fx === 'spark' ? 0 : 1); e.parent = null; }
  return sc;
}
