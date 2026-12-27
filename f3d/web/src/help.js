export const SNIPPETS = [['', `// self: bu nesne, game: oyun
function onStart() {

}
function onUpdate(dt) {
  // her karede çalışır, dt geçen saniye
}
`], ['Takip et', `function onUpdate(dt) {
  if (!game.player) return;
  self.lookAt(game.player);
  if (self.distanceTo(game.player) > 2) {
    self.position.x += Math.sin(self.rotation.y) * 3 * dt;
    self.position.z += Math.cos(self.rotation.y) * 3 * dt;
  }
}`], ['Top at', `function onStart() {
  game.every(2, () => {
    const p = self.position;
    const top = game.spawn('sphere', p.x, p.y + 2, p.z, { phys: 'dynamic', color: '#e5533d', bouncy: 0.6 });
    top.push(game.random(-4, 4), 6, game.random(-4, 4));
    game.after(6, () => top.destroy());
  });
}`], ['Dokununca', `function onTouch(who) {
  game.message('Bana dokundun!');
  game.sound('power');
  game.effect(self.position.x, self.position.y + 1, self.position.z, '#ff8fb8', 20);
}`], ['Geri sayım', `let kalan = 60;
function onStart() {
  game.every(1, () => {
    kalan--;
    if (kalan % 10 === 0) game.message(kalan + ' saniye kaldı');
    if (kalan <= 0) game.lose();
  });
}`]];
const T = r => `<table>${r.map(([a, b]) => `<tr><td><code>${a}</code></td><td>${b}</td></tr>`).join('')}</table>`;
export const API_HELP = `<div class="api"><h3>Olaylar</h3>${T([['onStart()', 'Sahne başlayınca'], ['onUpdate(dt)', 'Her karede'], ['onTouch(who)', 'Oyuncu dokununca'], ['onHit()', 'Oyuncu vurunca'], ['onTap()', 'Ekranda üstüne dokununca'], ['onUse()', 'Oyuncu yakındayken düğmeye basınca']])}
<h3>self</h3>${T([['position, rotation, scale', 'x, y, z değerleri (açılar radyan)'], ['moveTo(x, y, z, sn)', 'Yumuşakça taşı'], ['turnBy(x, y, z, sn)', 'Derece olarak döndür'], ['teleport(x, y, z)', 'Hemen taşı'], ['push(x, y, z)', 'İt (oyuncu, araba ya da hareketli fizik)'], ['lookAt(nesne)', 'Ona dön'], ['distanceTo(nesne)', 'Uzaklık'], ['show() hide() destroy()', 'Göster, gizle, yok et'], ['copy(x, y, z)', 'Kopyasını oluştur'], ['setColor("#ff0000")', 'Rengini değiştir'], ['damage(n)', 'Hasar ver'], ['play("ad")', 'GLB animasyonu oynat'], ['data', 'Kendi değerlerini saklayacağın yer']])}
<h3>game</h3>${T([['player', 'Oyuncu nesnesi'], ['find("ad") findAll("ad")', 'Nesneyi adıyla bul'], ['spawn("tree", x, y, z, {})', 'Yeni nesne: box, sphere, coin, tree, slime…'], ['message("yazı")', 'Ekrana yazı'], ['coins, score, keys', 'Sayaçlar'], ['addCoins(n)', 'Altın ver'], ['after(sn, işlev)', 'Bir süre sonra çalıştır'], ['every(sn, işlev)', 'Tekrar tekrar çalıştır'], ['input.x, input.y', 'Kumanda çubuğu'], ['input.down("jump")', 'Düğme basılı mı: jump, attack, use'], ['input.pressed("jump")', 'Düğmeye şimdi mi basıldı'], ['sound("coin")', 'Ses: coin, jump, hit, win, power, boom, door'], ['music("happy")', 'Müzik: happy, calm, mystery, action, none'], ['effect(x, y, z, renk, n)', 'Parçacık patlaması'], ['launch(h) hurt(n) shake(sn)', 'Fırlat, hasar ver, ekranı salla'], ['win() lose() restart()', 'Kazan, kaybet, baştan başla'], ['scene(2) ya da scene("ad")', 'Sahne değiştir'], ['save("k", v) load("k", v)', 'Kalıcı kaydet, oku'], ['camera, scene3d, THREE', 'Gelişmiş kullanım (three.js)']])}</div>`;
