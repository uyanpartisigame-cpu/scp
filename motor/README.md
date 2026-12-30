# Oyun motoru

Telefonda çalışan 3D platform oyunu motoru ve editörü. Tek dosya: `motor.html`. Chrome'da açılır, internet gerekmez.

- **Dünya:** boş gri dünyayla başlar. Şekiller, arazi fırçası (yükselt, alçalt, düzle, boya), iç içe nesneler, bölümler, gökyüzü ve müzik.
- **Karakterler:** 14 hazır karakter ve canavar; kulak, kuyruk, saç, şapka, giysi, renk ve oranları değiştirilir. Rol: oyuncu, düşman, konuşan.
- **Animasyon:** hazır hareketler, durum başına seçim ve anahtar kareli animasyon editörü (parça parça döndür, kaydır, boyutlandır).
- **Oyun:** ana menü, bölüm kilidi, duraklatma, anahtar ve kapı, ışınlayıcı, düşen platform, kırılır kasa, kayıt noktası, bitiş.
- **Modeller ve ses:** `.glb` (idle / walk / run / jump / attack klipleri kendiliğinden) ve mp3 / ogg / wav yüklenir.
- **Script:** her nesneye JavaScript (`basla`, `guncelle(dt)`, `dokununca`). Komut listesi script penceresinde.
- **APK:** scp uygulamasında ⋮ → Oyun motoru → Dışa aktar → APK. Tarayıcıda: Oyunu kopyala, scp'ye yapıştır.

## Geliştirme
`npm install && npm run build` → `motor.html`. `npm test` tarayıcıda uçtan uca test eder (Playwright gerekir).

`src/modeller.js` nesneler ve roller · `karakter.js` · `animasyon.js` · `arazi.js` · `ses.js` · `fizik.js` çarpışma · `oyun.js` oyun çekirdeği · `ornek.js` örnek bölüm · `editor.*` editör

three.js (MIT) kullanır.
