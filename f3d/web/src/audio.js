// Sesler: dosyasız, WebAudio ile anlık üretilen efektler ve müzik.
let dest; let ctx, master, mus, timer, vol = 1, musVol = 1;
export function audio() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); dest = master; mus = ctx.createGain(); mus.connect(master); setVol(vol, musVol); } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
export function setVol(v, m = musVol) { vol = v; musVol = m; if (ctx) { master.gain.value = v * .8; mus.gain.value = m * .5; } }
export const suspend = () => ctx?.suspend(), resume = () => ctx?.resume();
function tone(f, t, d, type = 'sine', v = .2, f2, out = dest) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); }
let nb; function noise(t, d, f, v = .3, out = dest, q = 1) { if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5, d + .02); }
const FX = {
  coin: t => { tone(988, t, .08, 'triangle', .22); tone(1319, t + .07, .28, 'triangle', .22); },
  jump: t => tone(260, t, .2, 'triangle', .22, 620), jump2: t => tone(400, t, .2, 'triangle', .2, 900),
  land: t => noise(t, .09, 260, .25), swing: t => noise(t, .16, 1500, .25, dest, .7),
  hit: t => { noise(t, .15, 700, .6); tone(200, t, .15, 'square', .1, 80); }, hurt: t => { tone(420, t, .25, 'sawtooth', .12, 140); noise(t, .1, 400, .3); },
  win: t => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * .11, .4, 'triangle', .2)), lose: t => [440, 392, 330, 247].forEach((f, i) => tone(f, t + i * .18, .35, 'triangle', .2)),
  power: t => [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * .06, .2, 'square', .07)), click: t => tone(700, t, .05, 'sine', .15, 500),
  boom: t => { noise(t, .5, 160, .9, dest, .5); tone(110, t, .4, 'sine', .4, 35); }, door: t => { noise(t, .35, 320, .4); tone(150, t, .35, 'sawtooth', .06, 230); }, spring: t => tone(180, t, .35, 'sine', .3, 950), splash: t => noise(t, .35, 900, .4, dest, .5), creak: t => { for (let i = 0; i < 7; i++) tone(190 + Math.random() * 60 + i * 18, t + i * .07, .09, 'sawtooth', .05, 150 + Math.random() * 90); noise(t, .5, 900, .06); },
  growl: t => { for (let i = 0; i < 9; i++) tone(62 + Math.random() * 22, t + i * .09, .14, 'sawtooth', .2, 48); noise(t, .9, 190, .5, dest, 2); },
  scream: t => { for (const f of [620, 760, 930, 1180]) { tone(f, t, .22, 'sawtooth', .22, f * 1.9); tone(f * 1.9, t + .2, .95, 'sawtooth', .2, f * .8); } noise(t, 1.1, 2400, 1, dest, .6); noise(t, .8, 500, .9, dest, .6); tone(70, t, .9, 'square', .35, 32); },
  knock: t => { for (const d of [0, .19, .38]) { noise(t + d, .09, 210, 1, dest, 2); tone(95, t + d, .1, 'sine', .5, 60); } }, alarm: t => { for (let i = 0; i < 6; i++) tone(i % 2 ? 620 : 830, t + i * .22, .2, 'square', .09); },
  zap: t => { for (let i = 0; i < 6; i++) noise(t + i * .04 * Math.random() * 2, .05, 3000 + Math.random() * 3000, .35); tone(110, t, .28, 'sawtooth', .1, 70); }, whisper: t => { for (let i = 0; i < 8; i++) noise(t + i * .13 + Math.random() * .05, .12, 2400 + Math.random() * 2200, .16, dest, 3); },
  gun_rifle: t => { noise(t, .05, 2600, 1, dest, .5); noise(t, .2, 620, .8, dest, .6); tone(150, t, .1, 'triangle', .5, 50); }, gun_pistol: t => { noise(t, .04, 3200, .9, dest, .6); noise(t, .14, 900, .6, dest, .7); tone(210, t, .08, 'triangle', .4, 70); }, gun_shotgun: t => { noise(t, .07, 1700, 1, dest, .4); noise(t, .38, 360, 1, dest, .5); tone(95, t, .22, 'triangle', .7, 36); noise(t + .38, .05, 2200, .25); noise(t + .5, .05, 1700, .25); }, gun_sniper: t => { noise(t, .06, 2100, 1, dest, .4); noise(t, .7, 300, .9, dest, .5); tone(120, t, .28, 'triangle', .7, 32); noise(t + .55, .05, 2600, .2); },
  reload: t => { noise(t, .05, 2600, .3, dest, 2); noise(t + .22, .06, 1500, .35, dest, 2); tone(320, t + .22, .04, 'square', .06); }, tick: t => tone(1500, t, .05, 'square', .07, 900), head: t => { tone(1900, t, .06, 'square', .09, 1300); tone(2500, t + .05, .1, 'triangle', .12); }, thud: t => { noise(t, .1, 240, .7); tone(130, t, .1, 'sine', .4, 60); },
  step: t => { noise(t, .07, 330 + Math.random() * 120, .3, dest, 1.2); tone(85, t, .06, 'sine', .18, 50); }, stomp: t => { noise(t, .16, 130, .9, dest, 1); tone(62, t, .2, 'sine', .7, 34); }, heart: t => { tone(58, t, .12, 'sine', .8, 40); tone(52, t + .2, .14, 'sine', .6, 36); }, talk: t => tone(320 + Math.random() * 160, t, .06, 'triangle', .14),
};
// v: ses düzeyi, p: sol-sağ yönü (-1..1)
export function sfx(n, v = 1, p = 0) { if (v < .02) return; try { audio(); if (v === 1 && !p) return (FX[n] || FX.click)(ctx.currentTime); const g = ctx.createGain(); g.gain.value = v; if (p && ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p)); g.connect(s).connect(master); } else g.connect(master); dest = g; try { (FX[n] || FX.click)(ctx.currentTime); } finally { dest = master; } setTimeout(() => g.disconnect(), 3000); } catch { } }
export const SONGS = { none: 'Yok', happy: 'Neşeli', calm: 'Sakin', mystery: 'Gizemli', action: 'Hareketli', horror: 'Korku', chase: 'Kovalamaca' };
const N = m => 440 * 2 ** ((m - 69) / 12);
const SONG = {
  happy: { bpm: 126, ch: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74], [67, 71, 74]], sc: [0, 2, 4, 7, 9], d: 1, w: 'triangle' },
  calm: { bpm: 76, ch: [[57, 60, 64], [65, 69, 72], [60, 64, 67], [67, 71, 74]], sc: [0, 2, 4, 7, 9], d: 0, w: 'sine' },
  mystery: { bpm: 88, ch: [[57, 60, 64], [58, 62, 65], [57, 60, 64], [56, 59, 64]], sc: [9, 11, 0, 4, 5], d: .4, w: 'sine' },
  chase: { bpm: 172, ch: [[45, 51, 52], [45, 51, 52], [46, 52, 53], [44, 50, 51]], sc: [9, 10, 3, 4, 9], d: 1.6, w: 'sawtooth' },
  action: { bpm: 150, ch: [[57, 60, 64], [57, 60, 64], [65, 69, 72], [67, 71, 74]], sc: [9, 0, 2, 4, 7], d: 1.4, w: 'square' },
};
export function music(name) {
  clearInterval(timer); timer = 0; if (name === 'horror') { // uğultu, uzak tıkırtılar, ara sıra gerilen sesler
    try { audio(); } catch { return; } let nx = 0, ev = ctx.currentTime + 6; timer = setInterval(() => { if (ctx.state !== 'running') return; const t = ctx.currentTime; if (nx < t) nx = t; while (nx < t + 1) { const r = 36 + [0, 1, 0, -2][(nx / 7 | 0) % 4]; for (const [k, v] of [[r, .5], [r + .12, .4], [r + 7, .12], [r + 13, .07]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = k > r + 5 ? 'triangle' : 'sine'; o.frequency.value = N(k); g.gain.setValueAtTime(0, nx); g.gain.linearRampToValueAtTime(v, nx + 3); g.gain.linearRampToValueAtTime(0, nx + 8); o.connect(g).connect(mus); o.start(nx); o.stop(nx + 8.1); } nx += 5; }
      if (t > ev) { ev = t + 5 + Math.random() * 11; const k = Math.random(); if (k < .35) for (let i = 0; i < 4; i++) noise(t + i * .16, .08, 500 + Math.random() * 500, .5, mus, 4); else if (k < .7) tone(N(74 + Math.random() * 9), t, 2.6, 'sine', .09, N(70), mus); else noise(t, 2.2, 260, .4, mus, 3); } }, 250); return; }
  const s = SONG[name]; if (!s) return; try { audio(); } catch { return; } let step = 0, next = ctx.currentTime + .1, deg = 2, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, sp = 60 / s.bpm / 2;
  timer = setInterval(() => {
    if (ctx.state !== 'running') { next = ctx.currentTime + .1; return; } if (next < ctx.currentTime - .5) next = ctx.currentTime + .05;
    while (next < ctx.currentTime + .25) {
      const i = step % 8, c = s.ch[(step >> 3) % s.ch.length], t = next; if (step % 64 === 0) seed = 7 + (step >> 6) % 3 * 31;
      if (i === 0 || i === 4 || (s.d > 1 && i % 2 === 0)) tone(N(c[0] - 24 + (i === 4 ? 7 : 0)), t, sp * 1.7, 'triangle', .22, 0, mus);
      if (s.d ? i % 2 === 1 : i === 0) c.forEach(n => tone(N(n), t, sp * (s.d ? .9 : 7), s.d ? 'triangle' : 'sine', s.d ? .05 : .07, 0, mus));
      if (rnd() < (s.d ? .62 : .4)) { deg = Math.max(0, Math.min(8, deg + Math.round(rnd() * 4 - 2))); tone(N(72 + s.sc[deg % 5] + (deg > 4 ? 12 : 0)), t, sp * (s.d ? 1.3 : 3), s.w, s.w === 'square' ? .035 : .1, 0, mus); }
      if (s.d) { if (i % 4 === 0) tone(120, t, .12, 'sine', .3 * s.d, 45, mus); if (i % 4 === 2) noise(t, .1, 1800, .12 * s.d, mus); noise(t, .03, 7000, .05 * s.d, mus); }
      step++; next += sp;
    }
  }, 60);
}
export const stopMusic = () => { clearInterval(timer); timer = 0; };
