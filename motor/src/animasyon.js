// Anahtar kareli animasyon: hazır hareketler ve kullanıcının yaptıkları aynı biçimdedir.
// {ad, sure, dongu, duz, izler: {parça: [{t, p:[x,y,z], r:[derece], s:[x,y,z]}]}}  parça 'ic' = nesnenin tamamı
import * as THREE from 'three';
export const PARCALAR = { ic: 'Tümü', govde: 'Gövde', bas: 'Baş', solKol: 'Sol kol', sagKol: 'Sağ kol', solBacak: 'Sol bacak', sagBacak: 'Sağ bacak', kuyruk: 'Kuyruk' };
export const DURUMLAR = { dur: 'Dururken', yuru: 'Yürürken', kos: 'Koşarken', zipla: 'Havadayken', saldir: 'Vururken' };
const r = (t, ...a) => ({ t, r: a }), p = (t, ...a) => ({ t, p: a }), s = (t, ...a) => ({ t, s: a }), pr = (t, a, b) => ({ t, p: a, r: b });
const A = (ad, sure, izler, ek) => ({ ad, sure, dongu: true, izler, ...ek });
export const HAZIR = {
  salla: A('El sallama', 1, { sagKol: [r(0, 0, 0, -155), r(.5, 0, 0, -110)], bas: [r(0, 0, 0, 6), r(.5, 0, 0, -4)] }),
  dans: A('Dans', 1.2, { ic: [pr(0, [0, 0, 0], [0, -18, 0]), pr(.3, [.06, .12, 0], [0, 0, 0]), pr(.6, [0, 0, 0], [0, 18, 0]), pr(.9, [-.06, .12, 0], [0, 0, 0])], solKol: [r(0, 0, 0, 150), r(.6, -60, 0, 25)], sagKol: [r(0, -60, 0, -25), r(.6, 0, 0, -150)], solBacak: [r(0, -35, 0, 0), r(.6, 0, 0, 12)], sagBacak: [r(0, 0, 0, -12), r(.6, -35, 0, 0)], bas: [r(0, 0, 0, 12), r(.6, 0, 0, -12)] }),
  robotdans: A('Robot dansı', 1.6, { govde: [r(0, 0, 30, 0), r(.4, 0, 30, 0), r(.5, 0, -30, 0), r(1.2, 0, -30, 0)], solKol: [r(0, -90, 0, 0), r(.4, -90, 0, 0), r(.5, 0, 0, 90), r(1.2, 0, 0, 90)], sagKol: [r(0, 0, 0, -90), r(.4, 0, 0, -90), r(.5, -90, 0, 0), r(1.2, -90, 0, 0)], bas: [r(0, 0, -40, 0), r(.4, 0, -40, 0), r(.5, 0, 40, 0), r(1.2, 0, 40, 0)] }),
  sevin: A('Sevinme', .7, { ic: [p(0, 0, 0, 0), p(.35, 0, .45, 0)], solKol: [r(0, 0, 0, 110), r(.35, 0, 0, 160)], sagKol: [r(0, 0, 0, -110), r(.35, 0, 0, -160)], solBacak: [r(0, 0, 0, 0), r(.35, -30, 0, 10)], sagBacak: [r(0, 0, 0, 0), r(.35, 25, 0, -10)] }),
  alkis: A('Alkış', .4, { solKol: [r(0, -80, -15, 0), r(.2, -80, -48, 0)], sagKol: [r(0, -80, 15, 0), r(.2, -80, 48, 0)] }),
  otur: A('Oturma', 3, { ic: [p(0, 0, -.24, 0)], solBacak: [r(0, -85, 10, 0)], sagBacak: [r(0, -85, -10, 0)], solKol: [r(0, 12, 0, 22)], sagKol: [r(0, 12, 0, -22)], bas: [r(0, 0, -14, 0), r(1.5, 0, 14, 0)] }),
  uyu: A('Uyuma', 3, { ic: [pr(0, [0, .3, .6], [-90, 0, 0])], govde: [s(0, 1, 1, 1), s(1.5, 1.05, 1.02, 1.08)], solKol: [r(0, 0, 0, 25)], sagKol: [r(0, 0, 0, -25)] }),
  selam: A('Selam verme', 2, { govde: [r(0, 0, 0, 0), r(.6, 42, 0, 0), r(1.2, 42, 0, 0)], bas: [r(0, 0, 0, 0), r(.6, 18, 0, 0), r(1.2, 18, 0, 0)], sagKol: [r(0, 0, 0, -10), r(.6, -70, 40, 0), r(1.2, -70, 40, 0)] }),
  kork: A('Korkma', .16, { ic: [p(0, -.02, -.06, 0), p(.08, .02, -.06, 0)], solKol: [r(0, -125, -28, 0)], sagKol: [r(0, -125, 28, 0)], bas: [r(0, 14, 0, 0)] }),
  takla: A('Takla', .7, { ic: [pr(0, [0, 0, 0], [0, 0, 0]), pr(.175, [0, .55, -.6], [90, 0, 0]), pr(.35, [0, 1.35, 0], [180, 0, 0]), pr(.525, [0, .55, .6], [270, 0, 0]), pr(.7, [0, 0, 0], [360, 0, 0])], solBacak: [r(0, -80, 0, 0)], sagBacak: [r(0, -80, 0, 0)], solKol: [r(0, -70, 0, 0)], sagKol: [r(0, -70, 0, 0)] }, { duz: true }),
  yumruk: A('Yumruk', .4, { sagKol: [r(0, 30, 0, -20), r(.12, -95, 12, 0), r(.26, -95, 12, 0)], solKol: [r(0, -60, -20, 0)], govde: [r(0, 0, -25, 0), r(.12, 8, 32, 0), r(.26, 8, 32, 0)] }),
  tekme: A('Tekme', .5, { sagBacak: [r(0, 40, 0, 0), r(.18, -100, 0, 0), r(.3, -100, 0, 0)], govde: [r(0, 5, 0, 0), r(.18, -18, 0, 0), r(.3, -18, 0, 0)], solKol: [r(0, 0, 0, 40), r(.18, 0, 0, 80)], sagKol: [r(0, 0, 0, -40), r(.18, 0, 0, -80)] }),
  donme: A('Fırıldak vuruş', .4, { ic: [r(0, 0, 0, 0), r(.4, 0, 360, 0)], solKol: [r(0, 0, 0, 90)], sagKol: [r(0, 0, 0, -90)] }, { duz: true }),
  sinsi: A('Sinsi yürüyüş', 1, { govde: [r(0, 30, -8, 0), r(.5, 30, 8, 0)], solBacak: [r(0, -50, 0, 0), r(.5, 30, 0, 0)], sagBacak: [r(0, 30, 0, 0), r(.5, -50, 0, 0)], solKol: [r(0, -70, 0, 10)], sagKol: [r(0, -70, 0, -10)], bas: [r(0, -22, 0, 0)] }),
  yuzme: A('Yüzme / uçma', 1, { ic: [pr(0, [0, .3, -.4], [70, 0, 0]), pr(.5, [0, .4, -.4], [70, 0, 0])], solKol: [r(0, 0, 0, 165), r(.5, 0, 0, 60)], sagKol: [r(0, 0, 0, -165), r(.5, 0, 0, -60)], solBacak: [r(0, 25, 0, 0), r(.5, -20, 0, 0)], sagBacak: [r(0, -20, 0, 0), r(.5, 25, 0, 0)], bas: [r(0, -45, 0, 0)] }),
  suzul: A('Süzülme', 3, { ic: [p(0, 0, 0, 0), p(1.5, 0, .5, 0)] }),
  don: A('Dönme', 3, { ic: [r(0, 0, 0, 0), r(3, 0, 360, 0)] }, { duz: true }),
  nabiz: A('Büyüyüp küçülme', 1, { ic: [s(0, 1, 1, 1), s(.5, 1.18, 1.18, 1.18)] }),
  sarkac: A('Sarkaç', 2, { ic: [r(0, 0, 0, -30), r(1, 0, 0, 30)] }),
  sek: A('Zıplayıp durma', .9, { ic: [{ t: 0, s: [1.15, .8, 1.15] }, { t: .15, p: [0, .2, 0], s: [.92, 1.12, .92] }, { t: .45, p: [0, 1.2, 0] }, { t: .8, p: [0, .1, 0] }] }),
};

/** İzin t anındaki değeri. Döngüde son kareden ilk kareye yumuşak döner. */
export function ornekle(iz, t, an, c = { p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] }) {
  let a = iz[0], b = null;
  for (const k of iz) { if (k.t <= t + 1e-6) a = k; else { b = k; break; } }
  let u = 0, ta = a.t, tb;
  if (b) { tb = b.t; if (t < ta) { b = null; } } else if (an.dongu && iz.length > 1 && a.t < an.sure - 1e-3) { b = iz[0]; tb = an.sure; }
  if (b) { u = Math.min(1, Math.max(0, (t - ta) / (tb - ta || 1))); if (!an.duz) u = u * u * (3 - 2 * u); }
  for (const [k, v] of [['p', 0], ['r', 0], ['s', 1]]) for (let i = 0; i < 3; i++) { const x = a[k]?.[i] ?? v; c[k][i] = b ? x + ((b[k]?.[i] ?? v) - x) * u : x; }
  return c;
}
const D = Math.PI / 180;
/** Düğümün parçalarını bulur ve dinlenme pozunu ilk seferde saklar. */
export function parcalar(g) {
  const u = g.userData;
  if (!u.anParca) {
    u.anParca = u.kemik ? { ...u.kemik } : { ic: u.icGrup || g };
    for (const n of Object.values(u.anParca)) if (!n.userData.din) n.userData.din = { p: n.position.clone(), r: n.rotation.clone(), s: n.scale.clone() };
  }
  return u.anParca;
}
/** y: 0..1 yumuşak geçiş (1 = doğrudan). */
export function animUygula(g, an, t, y = 1) {
  if (an.dongu) t = ((t % an.sure) + an.sure) % an.sure; else t = Math.min(an.sure, t);
  for (const [ad, n] of Object.entries(parcalar(g))) {
    const d = n.userData.din, iz = an.izler[ad], c = iz?.length ? ornekle(iz, t, an) : null, k = c && ad === 'ic' ? 1 : y; // kökte tam dönüş yumuşatılmaz
    const hp = c ? c.p : [0, 0, 0], hr = c ? c.r : [0, 0, 0], hs = c ? c.s : [1, 1, 1];
    n.position.x += (d.p.x + hp[0] - n.position.x) * k; n.position.y += (d.p.y + hp[1] - n.position.y) * k; n.position.z += (d.p.z + hp[2] - n.position.z) * k;
    n.rotation.set(n.rotation.x + (d.r.x + hr[0] * D - n.rotation.x) * k, n.rotation.y + (d.r.y + hr[1] * D - n.rotation.y) * k, n.rotation.z + (d.r.z + hr[2] * D - n.rotation.z) * k);
    n.scale.set(n.scale.x + (d.s.x * hs[0] - n.scale.x) * k, n.scale.y + (d.s.y * hs[1] - n.scale.y) * k, n.scale.z + (d.s.z * hs[2] - n.scale.z) * k);
  }
}
export function pozSifirla(g) { for (const n of Object.values(parcalar(g))) { const d = n.userData.din; n.position.copy(d.p); n.rotation.copy(d.r); n.scale.copy(d.s); } }
export const animBul = (proje, id) => (id ? proje.animasyonlar?.[id] || HAZIR[id] || null : null);
/** Kullanıcı verisini güvenli hale getirir. */
export function animDuzelt(a) {
  const say = (x, v) => (Number.isFinite(x) ? x : v), izler = {};
  for (const [k, iz] of Object.entries(a?.izler || {})) if (PARCALAR[k] && Array.isArray(iz)) { const l = iz.filter(x => Number.isFinite(x?.t)).map(x => { const c = { t: Math.max(0, x.t) }; for (const h of ['p', 'r', 's']) if (Array.isArray(x[h])) c[h] = [0, 1, 2].map(i => say(x[h][i], h === 's' ? 1 : 0)); return c; }).sort((x, y) => x.t - y.t); if (l.length) izler[k] = l; }
  return { ad: String(a?.ad || 'Animasyon').slice(0, 40), sure: Math.max(.05, say(a?.sure, 1)), dongu: a?.dongu !== false, duz: !!a?.duz, izler };
}
