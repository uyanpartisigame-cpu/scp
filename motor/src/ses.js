// Efektler, kodla üretilen müzikler ve yüklenen ses dosyaları.
let ac, kapali = false, calan = null;
const baglam = () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; };
const NOTALAR = {
  topla: [[880, .06], [1320, .12]], zipla: [[300, .05], [520, .09]], vur: [[180, .06], [90, .1]], hasar: [[220, .1], [140, .18]],
  yay: [[260, .06], [420, .06], [760, .14]], kayit: [[520, .08], [660, .08], [880, .16]], can: [[660, .08], [990, .16]], anahtar: [[1050, .07], [1400, .07], [1750, .14]], kapi: [[140, .15], [180, .15], [240, .25]], isinla: [[400, .05], [800, .05], [1200, .05], [1600, .1]],
  kazan: [[523, .12], [659, .12], [784, .12], [1047, .35]], kaybet: [[392, .16], [330, .16], [262, .35]], konus: [[480, .04], [560, .04], [510, .05]],
};
export const SESLER = Object.keys(NOTALAR);
function nota(f, t, s, ses, tur, hedef) { const o = ac.createOscillator(), g = ac.createGain(); o.type = tur; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(ses, t); g.gain.exponentialRampToValueAtTime(.0008, t + s); o.connect(g).connect(hedef); o.start(t); o.stop(t + s + .02); }
export function cal(ad, dosyalar) {
  if (kapali) return;
  try {
    const d = Object.values(dosyalar || {}).find(x => x.ad === ad);
    if (d) { new Audio(d.veri).play().catch(() => {}); return; }
    baglam(); let t = ac.currentTime;
    for (const [f, s] of NOTALAR[ad] || NOTALAR.topla) { nota(f, t, s * 1.6, .13, ad === 'vur' || ad === 'hasar' || ad === 'kapi' ? 'square' : 'triangle', ac.destination); t += s; }
  } catch { /* ses yoksa oyun sessiz sürer */ }
}
// akor: kök yarım ton; ezgi: 16 adım (gam derecesi, - = sus)
const GAM = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
export const MUZIKLER = {
  yok: { ad: 'Yok' },
  neseli: { ad: 'Neşeli ada', hiz: 132, kok: 60, gam: 'major', akor: [0, 5, 3, 4], ezgi: ['0-2-4-4-5-4-2-0-', '5-7-5-3-1-3-5---', '3-5-7-5-3-1-0---', '4-6-8-6-4-2-1---'], ses: 'triangle', davul: 1 },
  sakin: { ad: 'Sakin orman', hiz: 84, kok: 57, gam: 'major', akor: [0, 3, 5, 4], ezgi: ['4---2---0---2---', '5---3---0---3---', '7---5---4---2---', '1---4---6---4---'], ses: 'sine' },
  macera: { ad: 'Macera', hiz: 148, kok: 57, gam: 'minor', akor: [0, 5, 2, 6], ezgi: ['0-0-2-4-7-4-2-0-', '5-5-7-9-7-5-4-2-', '2-2-4-6-9-6-4-2-', '6-4-6-8-6-4-3-1-'], ses: 'square', davul: 1 },
  gece: { ad: 'Gizemli gece', hiz: 92, kok: 52, gam: 'minor', akor: [0, 0, 5, 4], ezgi: ['0---4--3----2---', '0---7--6----4---', '5---2--4----2---', '4---1--2----1---'], ses: 'sine' },
  patron: { ad: 'Büyük dövüş', hiz: 168, kok: 50, gam: 'minor', akor: [0, 0, 5, 6], ezgi: ['0-0-3-0-4-0-3-2-', '0-0-3-0-7-6-4-3-', '5-5-4-5-7-5-4-2-', '6-6-4-6-8-6-4-1-'], ses: 'sawtooth', davul: 1 },
};
export function muzikDur() { if (!calan) return; clearInterval(calan.z); calan.ses?.pause(); try { calan.g?.gain.linearRampToValueAtTime(0, ac.currentTime + .15); } catch { /* kapanmış */ } calan = null; }
export function muzikCal(id, dosyalar) {
  muzikDur(); if (!id || id === 'yok') return;
  const d = dosyalar?.[id], m = MUZIKLER[id];
  if (d) { const a = new Audio(d.veri); a.loop = true; a.volume = .5; a.muted = kapali; calan = { ses: a, id }; a.play().catch(() => {}); return; }
  if (!m) return;
  try { baglam(); } catch { return; }
  const g = ac.createGain(); g.gain.value = kapali ? 0 : .42; g.connect(ac.destination);
  const adim = 30 / m.hiz / 1; let t = ac.currentTime + .1, n = 0;
  const f = x => 440 * 2 ** ((m.kok + GAM[m.gam][((x % 7) + 7) % 7] + 12 * Math.floor(x / 7) - 69) / 12);
  const dolu = () => {
    if (ac.state !== 'running') { t = ac.currentTime + .1; return; }
    if (t < ac.currentTime) t = ac.currentTime + .05;
    while (t < ac.currentTime + .35) {
      const olcu = Math.floor(n / 16) % 4, i = n % 16, kok = m.akor[olcu], e = m.ezgi[olcu][i];
      if (i % 4 === 0) nota(f(kok - 14 + (i % 8 ? 4 : 0)), t, adim * 3.4, .22, 'triangle', g);
      if (i % 2 === 0) nota(f(kok + [0, 2, 4, 2][(i / 2) % 4] - 7), t, adim * 1.8, .06, 'sine', g);
      if (e !== '-') nota(f(+e + (Math.floor(n / 64) % 2 ? 7 : 0)), t, adim * 2.4, m.ses === 'sine' ? .15 : m.ses === 'triangle' ? .13 : .05, m.ses, g);
      if (m.davul && i % 4 === 0) nota(i % 8 ? 190 : 70, t, .09, i % 8 ? .07 : .25, i % 8 ? 'square' : 'sine', g);
      t += adim; n++;
    }
  };
  calan = { z: setInterval(dolu, 90), g, id }; dolu();
}
export function sesAyar(acik) { kapali = !acik; if (calan?.g) calan.g.gain.value = kapali ? 0 : .42; if (calan?.ses) calan.ses.muted = kapali; }
export const sesAcik = () => !kapali;
/** İlk dokunuşta sesi uyandır (tarayıcı kuralı). */
export function sesUyandir() { try { if (ac?.state === 'suspended') ac.resume(); if (calan?.ses?.paused) calan.ses.play().catch(() => {}); } catch { /* yok */ } }
