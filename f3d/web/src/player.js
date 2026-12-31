// Dışa aktarılan oyunların (APK) giriş noktası.
import { Stage } from './stage.js'; import { Game, autoStart } from './game.js'; import { host } from './host.js';
// bilgisayarda: fareyle bakma, sol tık vurma, F tam ekran
function desktop(g) {
  if (!matchMedia('(pointer:fine)').matches) return; g.input.lock = true; document.body.classList.add('pc'); addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && g.state === 'play') g.pause(); }); addEventListener('blur', () => g.pause());
  addEventListener('keydown', e => { if (e.code === 'F11' || e.code === 'KeyG') { e.preventDefault(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } });
  setTimeout(() => g.message('WASD yürü · Boşluk zıpla · Fare bak · Sol tık vur · E konuş · C dal · G tam ekran', 7), 400);
}
(async () => {
  try {
    const pc = window.F3D_GAME, p = pc ? pc.project : await (await fetch('/game/project.json')).json(); document.title = p.name; const stage = new Stage(document.getElementById('view'), { ...host, level: p.quality && p.quality !== 'auto' ? p.quality : autoStart(), url: (_, f) => pc ? pc.files[f] || '' : '/game/' + encodeURIComponent(f) }), g = window.__game = new Game(stage, p, document.getElementById('ui'), { onExit: window.F3DHost ? () => host.exit() : null });
    addEventListener('resize', () => stage.resize()); if (pc) desktop(g); window.f3dPause = () => g.hide(); window.f3dResume = () => g.resume(); window.f3dBack = () => { g.back(); return true; };
    await g.start(0); document.getElementById('boot').remove(); const loop = t => { requestAnimationFrame(loop); g.frame(t); }; requestAnimationFrame(loop);
  } catch (e) { document.getElementById('boot').textContent = 'Oyun açılamadı: ' + (e?.message || e); throw e; }
})();
