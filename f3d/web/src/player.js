// Dışa aktarılan oyunların (APK) giriş noktası.
import { Stage } from './stage.js'; import { Game } from './game.js'; import { host } from './host.js';
(async () => {
  try {
    const p = await (await fetch('/game/project.json')).json(); document.title = p.name; const stage = new Stage(document.getElementById('view'), { ...host, url: (_, f) => '/game/' + encodeURIComponent(f) }), g = window.__game = new Game(stage, p, document.getElementById('ui'), { onExit: window.F3DHost ? () => host.exit() : null });
    addEventListener('resize', () => stage.resize()); window.f3dPause = () => g.hide(); window.f3dResume = () => g.resume(); window.f3dBack = () => { g.back(); return true; };
    await g.start(0); document.getElementById('boot').remove(); const loop = t => { requestAnimationFrame(loop); g.frame(t); }; requestAnimationFrame(loop);
  } catch (e) { document.getElementById('boot').textContent = 'Oyun açılamadı: ' + (e?.message || e); throw e; }
})();
