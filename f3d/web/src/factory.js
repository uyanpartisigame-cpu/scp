// "Oyuncak Fabrikası": kat planı, renk hatları ve canavarla kurulmuş örnek korku oyunu. Boş korku oyunu da burada.
import { makeObject, newScene } from './schema.js';
import { HEROES } from './hero.js';
import { newMap, room, STYLES, edgePos } from './plan.js';
const ST = Object.fromEntries(STYLES);
export const HORROR_PLAYER = { cam: 'first', speed: 3.3, jump: .9, dbl: false, hp: 3, attack: false, light: true, hands: true, run: 1.75, crouch: true };
export const HORROR_ENV = { sky: 'dark', amb: 1, fog: .5, clouds: false, grass: false, music: 'horror', water: false };
// kat planı üstünde eşya dizme yardımcısı: yerler hücre cinsinden
export function mapKit(sc, M) {
  const at = (x, z, y = 0) => [Math.round((x - M.n / 2) * M.cell * 100) / 100, y, Math.round((z - M.m / 2) * M.cell * 100) / 100];
  const add = (type, name, x, z, o = {}, y = 0) => { const e = makeObject(type, name, o); e.p = at(x, z, y); sc.objects.push(e); return e; };
  const map = makeObject('map', 'Kat planı'); map.map = M; map.p = [0, 0, 0]; sc.objects.push(map);
  const door = (k, type, name, open, kind) => { M.e[k] = kind || (type === 'gate_m' ? 'gate' : 'door'); const [x, z, a] = edgePos(M, k), e = makeObject(type, name, { comps: { open } }); e.p = [x, 0, z]; e.r = [0, a, 0]; e.edge = k; sc.objects.push(e); return e; };
  // duvara asar: yön = odanın hangi duvarı (k, g, d, b)
  const wall = (type, name, x, z, dir, y, o = {}) => { const d = .12 / M.cell, e = add(type, name, x + (dir === 'b' ? d : dir === 'd' ? -d : 0), z + (dir === 'k' ? d : dir === 'g' ? -d : 0), o, y); e.r = [0, { k: 0, g: 180, b: 90, d: -90 }[dir], 0]; return e; };
  const lamp = (x, z, o = {}) => add('ceillamp', 'Tavan lambası', x, z, { dist: 11, power: .75, ...o }, M.h);
  return { add, door, wall, lamp, map };
}
export function horrorBlank() {
  const sc = newScene('Korku'); Object.assign(sc.env, HORROR_ENV); const M = newMap(24, 18); room(M, 9, 7, 6, 5, ST['Fabrika']); const { add, lamp } = mapKit(sc, M);
  add('hero', 'Oyuncu', 12, 11, { r: [0, 180, 0], look: HEROES.boy[1], comps: { player: HORROR_PLAYER } }); lamp(12, 9.5); return sc;
}
export function factory() {
  const sc = newScene('Oyuncak Fabrikası'); Object.assign(sc.env, HORROR_ENV); const M = newMap(22, 20);
  const F = ST['Fabrika'], T = ST['Oyuncak odası'], K = { ...F, f: 'check', fc: '#8f8577' };
  room(M, 8, 13, 5, 4, K); room(M, 8, 17, 5, 3, ST['Gece odası']); room(M, 10, 7, 2, 6, { ...F, wc: '#7f9a9a', f: 'tile', fc: '#a5aaa6' }); room(M, 4, 9, 6, 4, ST['Ofis']); room(M, 12, 8, 6, 5, T);
  room(M, 5, 1, 12, 6, { ...F, f: 'concrete' }); room(M, 1, 2, 4, 5, ST['Metal tünel']); room(M, 17, 1, 4, 7, ST['Bodrum']);
  const { add, door, wall, lamp } = mapKit(sc, M);
  // giriş
  add('hero', 'Oyuncu', 10.5, 16.2, { r: [0, 180, 0], look: HEROES.boy[1], comps: { player: HORROR_PLAYER } }); M.e['h:10,13'] = 'open'; M.e['h:11,13'] = 'open';
  lamp(10.5, 15); wall('notepaper', 'Not', 9, 15, 'b', 1.2).p[0] -= 1.98; sc.objects.at(-1).comps = { note: { text: 'Gece bekçisine:\n\nFabrika kapandı ama içeride biri kaldı. Çıkış kapısı MAVİ hatta bağlı.\n\nÖnce elektriği aç. Sonra iki sigortayı bulup mavi kola tak.\n\nIşıklar sönerse koşma. Seni DUYAR.', file: '' } };
  door('h:10,17', 'gate_m', 'Çıkış kapısı', { how: 'up', lock: 'signal', ch: 'blue' }); wall('arrowsign', 'Çıkış tabelası', 9.2, 17, 'g', 2.1); wall('poster', 'Afiş', 12.4, 17, 'g', 1.5, { color: '#7a4fc4' }); add('desk', 'Masa', 12.2, 14.2, { r: [0, -90, 0] }); add('monitor', 'Ekran', 12.25, 14.2, { r: [0, -90, 0] }, .82); add('boxes', 'Koliler', 8.7, 13.7); add('plush', 'Peluş ayı', 8.7, 16.4, { r: [0, 50, 0] });
  // koridor
  lamp(11, 11, { flick: true, dist: 9 }); lamp(11, 8.5, { dist: 8, ch: 'yellow', power: .6 }); wall('pipes', 'Borular', 10, 12, 'b', 2.6, { s: [1, 1, 1] }); wall('wallclock', 'Duvar saati', 11.5, 7, 'k', 2.5);
  M.e['v:10,11'] = 'win'; door('v:10,9', 'door_m', 'Güvenlik kapısı', { how: 'slide', lock: 'signal', ch: 'green' }); door('v:12,10', 'door_w', 'Oyuncak odası kapısı', {}); door('h:10,7', 'door_m', 'Salon kapısı', { how: 'slide', lock: 'key', ch: 'red' });
  // güvenlik odası: kapıyı açan düğme camın arkasında, uzanan elle basılır
  wall('handbtn', 'Yeşil el düğmesi', 4, 11.5, 'b', 1.5, { comps: { button: { ch: 'green', how: 'hand' } } }); lamp(7, 11, { dist: 10, power: .6 }); add('desk', 'Masa', 5.2, 9.5, { r: [0, 0, 0] }); add('bigkey', 'Kırmızı anahtar', 5.1, 9.5, { comps: { item: { ch: 'red' } } }, .84); add('monitor', 'Ekran', 5.5, 9.4, {}, .82); add('chair', 'Sandalye', 5.2, 10.2, { r: [0, 180, 0] }); add('locker', 'Dolap', 8.6, 12.7, { r: [0, 180, 0], comps: { hide: {} } }); add('bookshelf', 'Kitaplık', 7.2, 9.3); wall('camera', 'Kamera', 4.3, 9, 'k', 2.8);
  add('tape', 'Kaset', 5.5, 9.65, { comps: { note: { text: 'KAYIT 7\n\n…Pofuduk çocukları çok severdi. Ama elektrik gidince uyuyor.\n\nElektrik gelince UYANIYOR.\n\nDolaplara saklan. Ellerin uzanır, onları kullan.' } } }, .83);
  // oyuncak odası
  lamp(15, 10.5, { dist: 12, color: '#ffd9a0', power: .7 }); add('toyshelf', 'Oyuncak rafı', 14, 8.35); add('toyshelf', 'Oyuncak rafı', 16, 8.35, { color: '#4f7fc4' }); add('blocks', 'Küpler', 13, 12.2); add('jackbox', 'Kutudaki palyaço', 17.3, 12.3, { r: [0, -130, 0] }); add('plush', 'Peluş ayı', 15, 12.3, { r: [0, 180, 0], color: '#a98bd8' }); add('table', 'Masa', 15, 10.3); add('fuse', 'Sigorta', 15, 10.3, { comps: { item: { kind: 'part' } } }, .8); add('locker', 'Dolap', 17.6, 9.5, { r: [0, -90, 0], color: '#d9604a', comps: { hide: {} } }); wall('poster', 'Afiş', 12.1, 11.9, 'b', 1.5);
  // ana salon
  for (const [x, z, o] of [[7, 3, {}], [11, 4.5, {}], [15, 3, {}]]) lamp(x, z, { ch: 'yellow', dist: 13, ...o }); add('walllamp', 'Kırmızı ışık', 11, 1.07, { dist: 9, power: .5 }, 2.5);
  add('conveyor', 'Taşıma bandı', 8, 3, { s: [1, 1, 1.5] }); add('conveyor', 'Taşıma bandı', 14, 4.6, { s: [1, 1, 1.2] }); add('machine', 'Makine', 8, 1.5); add('machine', 'Makine', 14, 1.5, { color: '#8f6a5f' }); add('boxes', 'Koliler', 16.3, 6.4); add('boxes', 'Koliler', 6, 6.4, { r: [0, 60, 0] }); add('cage', 'Kafes', 11, 1.9); add('locker', 'Dolap', 12.8, 6.7, { r: [0, 180, 0], comps: { hide: {} } });
  wall('powerbox', 'Sarı elektrik kaynağı', 16.99, 4.5, 'd', 1.4, { comps: { power: { ch: 'yellow', time: 16 } } });
  const mon = add('grin', 'Pofuduk', 11, 3.2, { s: [1.05, 1.05, 1.05], comps: { monster: { sleep: true, ch: 'yellow', speed: 4.7, walk: 1.7 } } });
  // elektrik odası
  door('v:5,4', 'door_m', 'Elektrik odası kapısı', { how: 'slide' }); wall('powerbox', 'Sarı elektrik alıcısı', 1, 4.5, 'b', 1.4, { color: '#3fc6e8', comps: { power: { role: 'dst', ch: 'yellow' } } }); add('generator', 'Jeneratör', 2, 2.6); add('bulb', 'Ampul', 3, 4.5, { flick: true, dist: 9, power: .6 }, M.h); add('fuse', 'Sigorta', 1.6, 6.4, { comps: { item: { kind: 'part' } } }); add('flag', 'Kayıt noktası', 4.2, 6.3, { comps: { check: {} } }); add('locker', 'Dolap', 4.4, 2.5, { r: [0, 0, 0], comps: { hide: {} } });
  // depo: kapısı elektrikle açılır, havalandırmadan oyuncak odasına kaçılır
  door('v:17,2', 'gate_m', 'Depo kapısı', { how: 'up', lock: 'signal', ch: 'yellow' }, 'gate'); M.e['h:17,8'] = 'vent'; lamp(19.5, 3, { ch: 'yellow', dist: 11 }); wall('lever', 'Mavi kol', 21, 4, 'd', 1.3, { comps: { button: { ch: 'blue', parts: 2 } } }); add('pallet', 'Palet', 18.4, 1.7); add('boxes', 'Koliler', 18.4, 1.7, {}, .17); add('boxes', 'Koliler', 20.3, 6.9, { r: [0, 30, 0] }); add('barrel', 'Varil', 17.5, 5.7, { phys: 'dynamic', mass: .4 }); wall('pipes', 'Borular', 19, 1, 'k', 2.5);
  // çıkış
  lamp(10.5, 18.6, { dist: 10, color: '#cfe6ff' }); add('portal', 'Çıkış', 10.5, 19.2, { comps: { goal: { next: 'win' } } });
  // olaylar
  const zone = (name, x, z, sx, sz, rules) => add('zone', name, x, z, { s: [sx, 2.5, sz], rules }, 1.25), on = (o, ...a) => o.rules.push({ on: 'signal', arg: a[0], once: true, do: a[1] });
  zone('Başlangıç', 10.5, 16.2, 2, 2, [{ on: 'start', do: [{ do: 'task', text: 'Notu oku ve içeri gir' }] }]);
  zone('Koridor korkusu', 11, 9.3, 3.6, 1, [{ on: 'touch', once: true, do: [{ do: 'dark', sec: 2.5 }, { do: 'sfx', text: 'knock', wait: .6 }, { do: 'sfx', text: 'whisper', wait: 1.6 }, { do: 'task', text: 'Salonun kırmızı anahtarını bul', wait: 3 }] }]);
  zone('Salon girişi', 10.5, 6.2, 2, 2, [{ on: 'touch', once: true, do: [{ do: 'task', text: 'Elektriği kaynaktan alıcıya taşı' }, { do: 'sfx', text: 'creak' }] }]);
  on(mon, 'yellow', [{ do: 'sfx', text: 'alarm' }, { do: 'msg', text: 'Pofuduk uyandı. SAKLAN!' }, { do: 'task', text: 'Depoya gir, mavi kola iki sigorta tak' }]); on(mon, 'blue', [{ do: 'sfx', text: 'scream' }, { do: 'task', text: 'KOŞ! Çıkış kapısı açıldı' }]);
  return sc;
}
