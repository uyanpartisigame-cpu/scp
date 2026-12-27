// Nesne türleri, davranışlar ve kurallar: editör panelleri ve oyun motoru aynı tanımları kullanır.
const n = (k, label, def, min, max, step = .1) => ({ k, label, t: 'num', def, min, max, step });
const b = (k, label, def) => ({ k, label, t: 'bool', def });
const s = (k, label, def, opts) => ({ k, label, t: 'sel', def, opts });
const x = (k, label, def, ph) => ({ k, label, t: 'text', def, ph });

export const COMPS = {
  player: { label: 'Oyuncu', icon: 'user', hint: 'Dokunmatik kumandayla yönetilen karakter', f: [n('speed', 'Hız', 7, 1, 25), n('jump', 'Zıplama', 2.2, 0, 10), b('dbl', 'Çift zıplama', true), n('hp', 'Can', 3, 1, 20, 1), b('attack', 'Vurabilsin', true), s('cam', 'Kamera', 'third', [['third', 'Arkadan'], ['first', 'Gözünden'], ['side', 'Yandan'], ['top', 'Tepeden']]), n('dist', 'Kamera uzaklığı', 6.5, 2, 20)] },
  car: { label: 'Araba', icon: 'car', hint: 'Oyuncu varsa yanına gelip binilir, yoksa doğrudan sürülür', f: [n('power', 'Motor gücü', 1, .2, 5), n('steer', 'Direksiyon', 1, .3, 2), n('dist', 'Kamera uzaklığı', 8, 3, 20)] },
  enemy: { label: 'Düşman', icon: 'skull', hint: 'Dolaşır, oyuncuyu görünce kovalar. Üstüne basınca ya da vurunca yenilir', f: [n('speed', 'Hız', 2.6, 0, 15), n('range', 'Görme mesafesi', 8, 0, 60, .5), n('roam', 'Dolaşma alanı', 4, 0, 40, .5), n('hp', 'Can', 1, 1, 50, 1), n('dmg', 'Verdiği hasar', 1, 0, 10, 1), b('fly', 'Uçsun', false), n('drop', 'Bıraktığı altın', 1, 0, 50, 1)] },
  collect: { label: 'Toplanır', icon: 'coin', hint: 'Oyuncu dokununca toplanır', f: [s('what', 'Ne verir', 'coin', [['coin', 'Altın'], ['score', 'Puan'], ['hp', 'Can'], ['key', 'Anahtar']]), n('amount', 'Miktar', 1, 1, 1000, 1)] },
  move: { label: 'Gidip gelen', icon: 'move', hint: 'İki nokta arasında gider gelir, üstündekini taşır', f: [n('x', 'X yönünde', 4, -100, 100, .5), n('y', 'Y yönünde', 0, -100, 100, .5), n('z', 'Z yönünde', 0, -100, 100, .5), n('time', 'Süre (sn)', 3, .2, 60), n('wait', 'Bekleme (sn)', .5, 0, 20)] },
  spin: { label: 'Dönen', icon: 'rotate', hint: 'Sürekli kendi etrafında döner', f: [n('x', 'X hızı', 0, -720, 720, 5), n('y', 'Y hızı', 60, -720, 720, 5), n('z', 'Z hızı', 0, -720, 720, 5)] },
  bob: { label: 'Süzülen', icon: 'wave', hint: 'Yukarı aşağı yumuşakça süzülür', f: [n('h', 'Yükseklik', .2, 0, 5, .05), n('sp', 'Hız', 1, .1, 5)] },
  bounce: { label: 'Zıplatan', icon: 'spring', hint: 'Üstüne basanı fırlatır', f: [n('power', 'Yükseklik', 6, 1, 40, .5)] },
  hazard: { label: 'Zarar veren', icon: 'warn', hint: 'Dokunanın canını azaltır', f: [n('dmg', 'Hasar', 1, 1, 20, 1), b('kill', 'Hemen öldürsün', false)] },
  check: { label: 'Kayıt noktası', icon: 'flag', hint: 'Oyuncu ölünce buradan başlar', f: [] },
  goal: { label: 'Bitiş', icon: 'trophy', hint: 'Dokununca bölüm biter', f: [n('need', 'Gereken altın', 0, 0, 999, 1), s('next', 'Sonra', 'next', [['next', 'Sonraki sahne'], ['win', 'Oyunu kazan']])] },
  door: { label: 'Kilitli kapı', icon: 'lock', hint: 'Anahtar ya da altınla açılır', f: [n('keys', 'Gereken anahtar', 1, 0, 20, 1), n('coins', 'Gereken altın', 0, 0, 999, 1)] },
  npc: { label: 'Konuşan', icon: 'chat', hint: 'Yaklaşıp düğmeye basınca konuşur. Her satır ayrı sayfa', f: [x('text', 'Söyledikleri', 'Merhaba!\nBu adada bütün altınları bul.')] },
  breakable: { label: 'Kırılabilir', icon: 'hammer', hint: 'Vurunca kırılır', f: [n('hp', 'Dayanıklılık', 1, 1, 20, 1), n('drop', 'Çıkan altın', 1, 0, 50, 1)] },
  parts: { label: 'Parçacık', icon: 'spark', hint: 'Ateş, duman, kıvılcım gibi efektler', f: [s('kind', 'Efekt', 'fire', [['fire', 'Ateş'], ['smoke', 'Duman'], ['spark', 'Parıltı'], ['snow', 'Kar'], ['bubble', 'Kabarcık'], ['leaf', 'Yaprak']]), n('rate', 'Yoğunluk', 1, .1, 5), n('size', 'Boyut', 1, .1, 6), n('area', 'Alan', .4, 0, 40)] },
  sound: { label: 'Ses kaynağı', icon: 'sound', hint: 'Yaklaştıkça duyulan ses', f: [{ k: 'file', label: 'Ses dosyası', t: 'asset', kind: 'audio', def: '' }, n('vol', 'Ses', 1, 0, 1, .05), n('dist', 'Duyulma mesafesi', 15, 1, 200, 1)] },
};

export const EVENTS = { start: 'Oyun başlayınca', touch: 'Oyuncu dokununca', near: 'Oyuncu yaklaşınca', use: 'Düğmeye basınca', hit: 'Vurulunca', every: 'Her … saniyede', coins: 'Altın sayısı … olunca', enemies: 'Bütün düşmanlar yenilince' };
export const EVENT_ARG = { near: ['Mesafe', 3], every: ['Saniye', 2], coins: ['Altın', 10] };
export const ACTIONS = { msg: 'Mesaj göster', hide: 'Yok et', show: 'Göster', move: 'Kaydır (x, y, z)', turn: 'Döndür (x, y, z)', scale: 'Boyutlandır (x, y, z)', coin: 'Altın ver', score: 'Puan ver', hp: 'Can ver / al', launch: 'Oyuncuyu fırlat', tp: 'Oyuncuyu buraya ışınla', clone: 'Kopyasını üret', sfx: 'Ses çal', scene: 'Sahneye git', win: 'Oyunu kazan', lose: 'Oyunu kaybet' };
export const SFX = [['coin', 'Altın'], ['jump', 'Zıplama'], ['hit', 'Vuruş'], ['win', 'Kazanma'], ['lose', 'Kaybetme'], ['power', 'Güçlenme'], ['click', 'Tık'], ['boom', 'Patlama'], ['door', 'Kapı']];

const g = (label, items) => ({ label, items });
// [tür, ad, isteğe bağlı varsayılanlar]
export const PALETTE = [
  g('Karakter', [['bear', 'Ayı', { comps: { player: {} } }], ['cat', 'Kedi', { comps: { player: {} } }], ['bunny', 'Tavşan', { comps: { npc: {} } }], ['robot', 'Robot', { comps: { npc: {} } }], ['slime', 'Jöle düşman', { comps: { enemy: {} } }], ['bee', 'Arı düşman', { comps: { enemy: { fly: true, speed: 3.5 } } }], ['car', 'Araba', { comps: { car: {} } }]]),
  g('Oyun', [['coin', 'Altın', { comps: { collect: {}, spin: { y: 120 } } }], ['gem', 'Elmas', { comps: { collect: { amount: 5 }, spin: {} } }], ['star', 'Yıldız', { comps: { goal: {}, spin: {}, bob: {} } }], ['heart', 'Kalp', { comps: { collect: { what: 'hp' }, spin: {} } }], ['key', 'Anahtar', { comps: { collect: { what: 'key' }, spin: {} } }], ['flag', 'Bayrak', { comps: { check: {} } }], ['spring', 'Trambolin', { comps: { bounce: {} } }], ['spikes', 'Diken', { comps: { hazard: {} } }], ['portal', 'Geçit', { comps: { goal: {} } }], ['crate', 'Kasa', { comps: { breakable: {} } }], ['platform', 'Hareketli zemin', { comps: { move: {} } }], ['sign', 'Tabela', { comps: { npc: { text: 'Buraya yazını yaz' } } }]]),
  g('Şekil', [['rbox', 'Yumuşak kutu'], ['box', 'Kutu'], ['sphere', 'Küre'], ['cylinder', 'Silindir'], ['cone', 'Koni'], ['capsule', 'Kapsül'], ['torus', 'Halka'], ['dome', 'Kubbe'], ['ramp', 'Rampa'], ['stairs', 'Merdiven'], ['arch', 'Kemer'], ['tube', 'Boru']]),
  g('Doğa', [['terrain', 'Arazi'], ['island', 'Uçan ada'], ['tree', 'Ağaç'], ['pine', 'Çam'], ['palm', 'Palmiye'], ['bush', 'Çalı'], ['rock', 'Kaya'], ['cliff', 'Büyük kaya'], ['flower', 'Çiçek'], ['mushroom', 'Mantar'], ['cactus', 'Kaktüs'], ['log', 'Kütük'], ['cloud', 'Bulut'], ['pond', 'Su']]),
  g('Yapı', [['house', 'Ev'], ['tower', 'Kule'], ['bridge', 'Köprü'], ['fence', 'Çit'], ['barrel', 'Varil'], ['lamp', 'Lamba']]),
  g('Işık ve efekt', [['light', 'Işık'], ['empty', 'Ateş', { comps: { parts: {} } }], ['empty', 'Kar', { comps: { parts: { kind: 'snow', area: 14, rate: 3 } } }], ['empty', 'Parıltı', { comps: { parts: { kind: 'spark' } } }], ['empty', 'Ses', { comps: { sound: {} } }], ['empty', 'Boş nesne']]),
];
export const TYPE_NAME = { glb: 'Dış model' };
PALETTE.forEach(c => c.items.forEach(([t, nm]) => { if (t !== 'empty') TYPE_NAME[t] ??= nm; })); TYPE_NAME.empty = 'Boş';
const GHOST = new Set(['coin', 'gem', 'star', 'heart', 'key', 'flag', 'flower', 'cloud', 'pond', 'light', 'empty', 'spikes', 'portal', 'bush']);
export const defPhys = t => GHOST.has(t) ? 'none' : 'solid';
export const compDefaults = id => Object.fromEntries(COMPS[id].f.map(f => [f.k, f.def]));

let uid = Date.now() % 1e9;
export const newId = () => (uid++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
export function makeObject(type, name, extra = {}) {
  const o = { id: newId(), name: name || TYPE_NAME[type] || type, type, p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1], phys: defPhys(type), comps: {}, rules: [], script: '' };
  if (type === 'light') Object.assign(o, { color: '#ffd9a0', power: 1, dist: 12 });
  if (type === 'pond') Object.assign(o, { color: '#3fb2d8', s: [8, 1, 8] });
  if (type === 'lamp') o.emis = .0;
  const { comps, ...rest } = extra; Object.assign(o, structuredClone(rest));
  for (const [k, v] of Object.entries(comps || {})) o.comps[k] = { ...compDefaults(k), ...v };
  return o;
}
export const SKIES = { day: ['Gündüz', '#3d8fe0', '#cfeaff', '#fff3dc', 1], sunset: ['Gün batımı', '#4b4a9c', '#ffb27a', '#ffb066', .85], night: ['Gece', '#070b22', '#26346b', '#9fb6ff', .3], space: ['Uzay', '#030309', '#150d2c', '#dfe6ff', .55], cloudy: ['Kapalı', '#8fa3b5', '#d5dde3', '#e8eef5', .7], candy: ['Şeker', '#8f7af0', '#ffd0e8', '#ffe6f2', 1] };
export const defaultEnv = () => ({ sky: 'day', time: 45, angle: 40, sun: 1, amb: 1, fog: .5, clouds: true, water: false, waterY: -1, waterColor: '#2fa3cf', music: 'happy', gravity: 22, killY: -30, grass: true });
export const newScene = (name = 'Sahne 1') => ({ id: newId(), name, env: defaultEnv(), objects: [] });
export const newProject = name => ({ v: 1, id: 'p' + newId(), name, author: '', quality: 'auto', scenes: [newScene()], assets: [] });
