// Sesler: dosyasız, WebAudio ile anlık üretilen efektler ve müzik.
let ctx, master, mus, timer, vol = 1, musVol = 1;
export function audio() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); mus = ctx.createGain(); mus.connect(master); setVol(vol, musVol); } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
export function setVol(v, m = musVol) { vol = v; musVol = m; if (ctx) { master.gain.value = v * .8; mus.gain.value = m * .5; } }
export const suspend = () => ctx?.suspend(), resume = () => ctx?.resume();
function tone(f, t, d, type = 'sine', v = .2, f2, out = master) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); }
let nb; function noise(t, d, f, v = .3, out = master, q = 1) { if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5, d + .02); }
const FX = {
  coin: t => { tone(988, t, .08, 'triangle', .22); tone(1319, t + .07, .28, 'triangle', .22); },
  jump: t => tone(260, t, .2, 'triangle', .22, 620), jump2: t => tone(400, t, .2, 'triangle', .2, 900),
  land: t => noise(t, .09, 260, .25), swing: t => noise(t, .16, 1500, .25, master, .7),
  hit: t => { noise(t, .15, 700, .6); tone(200, t, .15, 'square', .1, 80); }, hurt: t => { tone(420, t, .25, 'sawtooth', .12, 140); noise(t, .1, 400, .3); },
  win: t => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * .11, .4, 'triangle', .2)), lose: t => [440, 392, 330, 247].forEach((f, i) => tone(f, t + i * .18, .35, 'triangle', .2)),
  power: t => [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * .06, .2, 'square', .07)), click: t => tone(700, t, .05, 'sine', .15, 500),
  boom: t => { noise(t, .5, 160, .9, master, .5); tone(110, t, .4, 'sine', .4, 35); }, door: t => { noise(t, .35, 320, .4); tone(150, t, .35, 'sawtooth', .06, 230); }, spring: t => tone(180, t, .35, 'sine', .3, 950), splash: t => noise(t, .35, 900, .4, master, .5), talk: t => tone(320 + Math.random() * 160, t, .06, 'triangle', .14),
};
export function sfx(n) { try { audio(); (FX[n] || FX.click)(ctx.currentTime); } catch { } }
export const SONGS = { none: 'Yok', happy: 'Neşeli', calm: 'Sakin', mystery: 'Gizemli', action: 'Hareketli' };
const N = m => 440 * 2 ** ((m - 69) / 12);
const SONG = {
  happy: { bpm: 126, ch: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74], [67, 71, 74]], sc: [0, 2, 4, 7, 9], d: 1, w: 'triangle' },
  calm: { bpm: 76, ch: [[57, 60, 64], [65, 69, 72], [60, 64, 67], [67, 71, 74]], sc: [0, 2, 4, 7, 9], d: 0, w: 'sine' },
  mystery: { bpm: 88, ch: [[57, 60, 64], [58, 62, 65], [57, 60, 64], [56, 59, 64]], sc: [9, 11, 0, 4, 5], d: .4, w: 'sine' },
  action: { bpm: 150, ch: [[57, 60, 64], [57, 60, 64], [65, 69, 72], [67, 71, 74]], sc: [9, 0, 2, 4, 7], d: 1.4, w: 'square' },
};
export function music(name) {
  clearInterval(timer); timer = 0; const s = SONG[name]; if (!s) return; try { audio(); } catch { return; } let step = 0, next = ctx.currentTime + .1, deg = 2, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, sp = 60 / s.bpm / 2;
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
