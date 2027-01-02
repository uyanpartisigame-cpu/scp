// Hazır başlangıç oyunları. Hepsi editörde tamamen değiştirilebilir.
import { makeObject, newProject, newScene } from './schema.js';
import { newTerrain, packTerrain, terrainHeight } from './stage.js';
import { rng } from './models.js';
import { makeWorld } from './world.js';
import { house, hospital, school, maze, waterpark } from './maps.js';
import { newGame } from './newgame.js'; import { factory, horrorBlank } from './factory.js';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hill = (x, z, cx, cz, r, h) => h * ss(r, r * .35, Math.hypot(x - cx, z - cz));
const wav = (x, z) => Math.sin(x * .11 + 1) * Math.cos(z * .13) + .5 * Math.sin(x * .23 - z * .19);
function kit(sc, t) {
  const y = (x, z) => t ? terrainHeight(t, x, z) ?? 0 : 0;
  const add = (type, name, p, o = {}) => { const e = makeObject(type, name, o); e.p = p.length === 2 ? [p[0], y(p[0], p[1]), p[1]] : p; sc.objects.push(e); return e; };
  if (t) add('terrain', 'Arazi', [0, 0, 0], { terrain: packTerrain(t) }); return { add, y };
}
const COIN = { comps: { collect: {}, spin: { y: 120 } } };
const k1 = v => Math.round(v * 100) / 100;

function island() {
  const sc = newScene('Ayı Adası'), R = rng(12); Object.assign(sc.env, { water: true, waterY: -.6, waterColor: '#22a5c9', time: 48, angle: 35, fog: .3, killY: -12 });
  const path = (x, z) => Math.min(Math.abs(z - Math.sin(x * .12) * 4 - 6) - (x > -22 && x < 24 ? 0 : 9), Math.hypot(x - 8, 0) * .9 + (z < 8 && z > -14 ? 0 : 9));
  const t = newTerrain(110, 111, (x, z) => { const d = Math.hypot(x, z * 1.08) + wav(x * 1.6, z * 1.6) * 2.2; let h = ss(47, 33, d) * 3 - 2.6 + wav(x, z) * .35 * ss(45, 25, d); h += hill(x, z, 14, -22, 15, 5.5) + hill(x, z, 16, -25, 8, 4.5) + hill(x, z, -24, -14, 12, 3.6) + hill(x, z, -26, 20, 10, 2.2); h = h < -1.4 ? -1.4 + (h + 1.4) * 2 : h; const p = path(x, z); return [k1(h), h < -.05 ? 3 : p < 1.3 && h < 1.6 ? 2 : wav(x * 1.4 + 4, z * 1.2) > .55 ? 1 : 0]; });
  const { add, y } = kit(sc, t);
  add('bear', 'Ayı', [-14, 7], { r: [0, 90, 0], comps: { player: {} } });
  add('house', 'Ev', [-20, 0], { r: [0, 40, 0] }); add('bunny', 'Pamuk', [-10.5, 3.5], { r: [0, 60, 0], comps: { npc: { text: 'Hoş geldin!\nTepedeki yıldıza ulaşmak için 15 altın toplaman gerekiyor.\nJölelerin üstüne zıplayarak onları yenebilirsin.' } } });
  add('sign', 'Tabela', [3, 9], { r: [0, -20, 0], comps: { npc: { text: 'Kuzey: Tepe\nDoğu: Trambolin' } } });
  for (let i = 0; i < 6; i++) { const x = -8 + i * 2.2; add('coin', 'Altın', [x, y(x, Math.sin(x * .12) * 4 + 6) + .3, Math.sin(x * .12) * 4 + 6], COIN); }
  for (let i = 0; i < 5; i++) { const z = 2 - i * 2.6; add('coin', 'Altın', [8, y(8, z) + .3, z], COIN); }
  [[-24, -14], [-26, 20], [30, 6], [24, 16]].forEach(([x, z]) => add('coin', 'Altın', [x, y(x, z) + .3, z], COIN));
  add('spring', 'Trambolin', [22, 4], { comps: { bounce: { power: 7 } } }); add('island', 'Uçan ada', [27, y(22, 4) + 6.2, 0], {});
  for (let i = 0; i < 3; i++) add('gem', 'Elmas', [26 + i, y(22, 4) + 6.5, 0], { comps: { collect: { amount: 2 }, spin: {} } });
  add('platform', 'Hareketli zemin', [2, y(2, -14) + 2.2, -16], { comps: { move: { x: 0, y: 3.5, z: -5, time: 3 } } });
  add('star', 'Yıldız', [16, y(16, -25) + .3, -25], { s: [1.5, 1.5, 1.5], comps: { goal: { need: 15 }, spin: {}, bob: {} } });
  add('flag', 'Bayrak', [8, -9.5], { comps: { check: {} } });
  [[2, 2], [14, -9], [-22, 12], [26, 12]].forEach(([x, z], i) => add('slime', 'Jöle', [x, z], { color: ['#6fce5a', '#5ab4e6', '#e67fc0', '#f09a45'][i], comps: { enemy: {} } })); add('bee', 'Arı', [16, y(16, -16) + 1.4, -16], { comps: { enemy: { fly: true, speed: 3 } } });
  [[-3, 11], [-1.8, 11.3], [20, 9]].forEach(([x, z]) => add('crate', 'Kasa', [x, z], { comps: { breakable: {} } })); add('bridge', 'Köprü', [32, .1, -8], { r: [0, 60, 0] });
  add('empty', 'Kamp ateşi', [-15, y(-15, 1.5) + .2, 1.5], { comps: { parts: { kind: 'fire', size: 1.3, area: .25 } } }); add('light', 'Ateş ışığı', [-15, y(-15, 1.5) + 1, 1.5], { color: '#ff9a4a', dist: 9 }); [0, 1, 2].forEach(i => add('log', 'Kütük', [-15 + Math.cos(i * 2.1) * 1.7, y(-15, 1.5), 1.5 + Math.sin(i * 2.1) * 1.7], { r: [0, -i * 120 + 90, 0], s: [.7, .8, .8] }));
  const busy = sc.objects.filter(o => o.type !== 'terrain').map(o => [o.p[0], o.p[2], o.type === 'house' ? 4.5 : 2]);
  const put = (n, types, sMin, sMax, lo, hi, gap) => { for (let i = 0, g = 0; i < n && g < 900; g++) { const x = (R() - .5) * 90, z = (R() - .5) * 90, h = y(x, z), sl = Math.abs(y(x + 1, z) - h) + Math.abs(y(x, z + 1) - h); if (h < lo || h > hi || sl > .7 || path(x, z) < 2 || busy.some(b => Math.hypot(b[0] - x, b[1] - z) < b[2] + gap)) continue; const [ty, nm, cols] = types[R() * types.length | 0], s = k1(sMin + R() * (sMax - sMin)); add(ty, nm, [k1(x), k1(h - .05), k1(z)], { r: [0, Math.round(R() * 360), 0], s: [s, s, s], ...(cols ? { color: cols[R() * cols.length | 0] } : {}) }); busy.push([x, z, gap]); i++; } };
  put(26, [['tree', 'Ağaç', ['#5fae4a', '#7dba48', '#4f9d4f']], ['pine', 'Çam']], .9, 1.5, .4, 9, 1.7); put(9, [['palm', 'Palmiye']], .9, 1.3, -.4, .3, 2); put(12, [['rock', 'Kaya']], .5, 1.4, -.3, 9, 1.2); put(18, [['bush', 'Çalı'], ['mushroom', 'Mantar']], .7, 1.3, .3, 9, .8); put(30, [['flower', 'Çiçek', ['#ff8fb8', '#ffd34d', '#ffffff', '#b28cff']]], .8, 1.4, .3, 6, .4);
  return sc;
}
function sky() {
  const sc = newScene('Gökyüzü'); Object.assign(sc.env, { sky: 'candy', killY: -18, time: 40, fog: .2, grass: false, music: 'action' }); const { add } = kit(sc);
  add('island', 'Başlangıç', [0, 0, 0], { s: [1.4, 1.4, 1.4] }); add('bear', 'Ayı', [0, .1, 1.5], { r: [0, 180, 0], comps: { player: {} } }); add('tree', 'Ağaç', [2.4, 0, .6], { color: '#ff9ccf' });
  add('sign', 'Tabela', [-1.6, .05, -1.2], { comps: { npc: { text: 'Düşmeden yıldıza ulaş!\nİkinci kez basarsan havada bir daha zıplarsın.' } } });
  let z = -6.5; const C = ['#ff8fb0', '#8fb8ff', '#ffd27a', '#9fe0b0']; for (let i = 0; i < 4; i++) { add('rbox', 'Basamak', [i % 2 ? 1.3 : -1.3, i * .8, z], { s: [2.2, .6, 2.2], color: C[i] }); add('coin', 'Altın', [i % 2 ? 1.3 : -1.3, i * .8 + .45, z], COIN); z -= 3.6; }
  add('platform', 'Hareketli zemin', [-4, 3, z - .6], { color: '#ffd27a', comps: { move: { x: 8, time: 3 } } }); z -= 5.4; add('island', 'Ada', [0, 3.4, z], { color: '#8fd06a' }); add('flag', 'Bayrak', [1.6, 3.4, z], { comps: { check: {} } }); add('slime', 'Jöle', [-1, 3.6, z - .5], { color: '#b28cff', comps: { enemy: { roam: 1.5, range: 4 } } });
  z -= 5.5; add('cylinder', 'Dönen çubuk', [0, 5, z - 2], { s: [.6, 9, .6], r: [0, 0, 90], color: '#ff6b7d', comps: { spin: { x: 0, y: 70, z: 0 }, hazard: {} } }); add('cylinder', 'Yuvarlak zemin', [0, 3.6, z - 2], { s: [8, .7, 8], color: '#e8e2ff' }); for (let i = 0; i < 6; i++) add('coin', 'Altın', [k1(Math.cos(i * 1.047) * 3), 4.1, k1(z - 2 + Math.sin(i * 1.047) * 3)], COIN);
  z -= 9.5; add('spring', 'Trambolin', [0, 3.9, z + 2.6], { comps: { bounce: { power: 8 } } }); add('rbox', 'Taban', [0, 3.55, z + 2.6], { s: [2.4, .7, 2.4], color: C[1] }); add('island', 'Son ada', [0, 10, z - 4], { s: [1.2, 1.2, 1.2], color: '#8fd06a' }); add('star', 'Yıldız', [0, 10.4, z - 4.6], { s: [1.6, 1.6, 1.6], comps: { goal: {}, spin: {}, bob: {} } });
  add('key', 'Anahtar', [7.5, 4.6, z + 2.6], { comps: { collect: { what: 'key' }, spin: {} } }); add('platform', 'Zemin', [7.5, 4.2, z + 2.6]); add('rbox', 'Kapı', [0, 11.3, z - 2.7], { s: [3.2, 2.6, .4], color: '#c08a50', comps: { door: {} } }); [-1, 1].forEach(s => add('rbox', 'Duvar', [s * 2.7, 11.4, z - 3.4], { s: [2.2, 2.8, 2], color: '#d7c8ff' }));
  return sc;
}
function race() {
  const sc = newScene('Araba Dünyası'), R = rng(4), tr = (x, z) => { const a = Math.atan2(z / .72, x), r = 40 + Math.sin(a * 3) * 7 + Math.cos(a * 2) * 3; return Math.abs(Math.hypot(x, z / .72) - r); }; Object.assign(sc.env, { sky: 'sunset', time: 24, angle: 60, fog: .3, music: 'action' });
  const t = newTerrain(150, 121, (x, z) => { const d = tr(x, z), h = (wav(x, z) + 1.2) * 1.5 * ss(5, 16, d) + hill(x, z, 0, 0, 20, 5) + ss(58, 74, Math.max(Math.abs(x), Math.abs(z))) * 14; return [k1(h), d < 4.3 ? 6 : d < 5.4 ? 3 : wav(x * 1.3, z) > .5 ? 1 : 0]; }), { add, y } = kit(sc, t);
  const at = a => { let r = 40 + Math.sin(a * 3) * 7 + Math.cos(a * 2) * 3; return [k1(Math.cos(a) * r), k1(Math.sin(a) * r * .72)]; };
  const [sx, sz] = at(0); add('car', 'Araba', [sx, y(sx, sz) + .1, sz], { r: [0, 0, 0], comps: { car: { power: 1.2 } } });
  for (let i = 1; i < 30; i++) { const [x, z] = at(i / 30 * 6.283); add('coin', 'Altın', [x, y(x, z) + .4, z], { ...COIN, s: [1.6, 1.6, 1.6] }); }
  add('arch', 'Başlangıç kemeri', [sx, y(sx, sz + 5), sz + 6], { s: [5.5, 3, 1.5], color: '#f0563f' }); for (const a of [1.3, 3.4]) { const [x, z] = at(a), [u, w] = at(a + .05); add('ramp', 'Rampa', [x, y(x, z) + .5, z], { s: [6, 1.1, 5], r: [0, k1(Math.atan2(-(w - z), u - x) * 57.3), 0], color: '#ffb84d' }); }
  for (let i = 0; i < 9; i++) add('barrel', 'Varil', [k1(at(2.4)[0] + (i % 3) * 1), y(...at(2.4)) + (i / 3 | 0) * 1.02, at(2.4)[1]], { phys: 'dynamic', mass: .3 });
  for (let i = 0, g = 0; i < 70 && g < 900; g++) { const x = (R() - .5) * 135, z = (R() - .5) * 135; if (tr(x, z) < 8) continue; const p = R() < .7, s = k1(1 + R()); add(p ? 'pine' : 'rock', p ? 'Çam' : 'Kaya', [k1(x), k1(y(x, z) - .1), k1(z)], { s: [s, s, s], r: [0, Math.round(R() * 360), 0] }); i++; }
  const g = add('empty', 'Oyun kuralı', [0, 8, 0]); g.rules.push({ on: 'start', do: [{ do: 'msg', text: 'Pistteki 29 altını topla!' }] }, { on: 'coins', arg: 29, do: [{ do: 'win' }] }); return sc;
}
function blank() {
  const sc = newScene('Sahne 1'), t = newTerrain(60, 81, (x, z) => [k1(Math.max(0, hill(x, z, 14, -14, 14, 3))), 0]), { add } = kit(sc, t); add('bear', 'Ayı', [0, 0], { r: [0, 180, 0], comps: { player: {} } }); return sc;
}
export const TEMPLATES = [
  ['battle', 'Son Kalan: Ada', 'Gerçekçi: paraşüt, silahlar, siper kurma, fırtına', () => newGame({ style: 'real', kind: 'battle', place: 'tropic', seed: 11, name: 'Ada' }).scenes, ['t-battle']],
  ['outpost', 'Karakol Baskını', 'Gerçekçi: sonbahar ormanında nişancı görevi', () => newGame({ style: 'real', kind: 'shooter', place: 'autumn', seed: 5, name: 'Karakol' }).scenes, ['t-outpost']],
  ['adventure', 'Ayı Macerası', 'Ada, düşmanlar, altınlar ve iki bölüm', () => [island(), sky()], ['bear', '#3d9be0', '#7fd05a']],
  ['factory', 'Oyuncak Fabrikası', 'Korku: canavardan saklan, elektriği aç, kaç', () => [factory()], ['grin', '#0d0b16', '#5a2f4f']],
  ['hospital', 'Terk Edilmiş Hastane', 'Gerçekçi korku: hortlak, uzun adam ve paslı koğuşlar', () => [hospital()], ['t-hospital']],
  ['house', 'Perili Ev', 'Korku: gözünü gölgeden ayırma, yüz, anahtarı al', () => [house()], ['stalker', '#0d0b16', '#3a4a6b']],
  ['school', 'Gece Okulu', 'Korku: üç düğmeyi bul, palyaçodan kaç', () => [school()], ['clown', '#101a2b', '#3f7a6b']],
  ['maze', 'Labirent', 'Korku: karanlık yollar, üç sigorta', () => [maze()], ['grin', '#121a16', '#8f3a3a']],
  ['waterpark', 'Su Parkı', 'Havuzlar, kaydıraklar ve dalış', () => [waterpark()], ['turtle', '#35c4f0', '#ffe08a']],
  ['isles', 'Korsan Adaları', 'Adadan adaya yüz, sandıkları aç', () => [makeWorld({ theme: 'isles', size: 150, hills: .4, trees: .6, houses: 3, coins: 35, foes: 7, sea: true, hero: 'hero:pirate', seed: 21 }, 'Korsan Adaları')], ['sailboat', '#35a3e0', '#ffe2a0']],
  ['horror', 'Boş korku oyunu', 'Haritanı çiz, canavarını koy', () => [horrorBlank()], ['clown', '#16121f', '#7a2f35']],
  ['sky', 'Gökyüzü Parkuru', 'Zıplama, hareketli zemin, anahtar ve kapı', () => [sky()], ['star', '#b39af5', '#ffd0e8']],
  ['race', 'Araba Dünyası', 'Pist, rampalar ve fizik', () => [race()], ['car', '#5a4fa5', '#ffae78']],
  ['ocean', 'Deniz Macerası', 'Yunuslar, balıklar ve su altı', () => [makeWorld({ theme: 'tropic', size: 130, hills: .35, trees: .6, houses: 4, coins: 30, foes: 4, sea: true, hero: 'bear', seed: 41 }, 'Tropik Ada'), makeWorld({ theme: 'under', size: 110, hills: .4, trees: .7, houses: 0, coins: 25, foes: 4, sea: false, hero: 'hero:penguin', seed: 12 }, 'Su Altı')], ['dolphin', '#4fb4e8', '#1f7fc0']],
  ['knight', 'Şövalye Krallığı', 'Kaleler, şövalye ve örümcekler', () => [makeWorld({ theme: 'castle', size: 120, hills: .5, trees: .55, houses: 5, coins: 30, foes: 8, sea: true, hero: 'hero:knight', seed: 77 }, 'Krallık')], ['castle', '#5b8fd6', '#a9d98a']],
  ['space', 'Uzay Üssü', 'Düşük yerçekimi ve uzaylılar', () => [makeWorld({ theme: 'space', size: 120, hills: .6, trees: .5, houses: 5, coins: 30, foes: 6, sea: false, hero: 'hero:astronaut', seed: 5 }, 'Ay Üssü')], ['rocket', '#12062b', '#6a4a9c']],
  ['blank', 'Boş oyun', 'Düz arazi ve bir ayı', () => [blank()], ['rbox', '#5c6b80', '#a7b4c4']],
];
export function fromTemplate(id, name) { const t = TEMPLATES.find(t => t[0] === id), p = newProject(name || t[1]); p.scenes = t[3](); return p; }
