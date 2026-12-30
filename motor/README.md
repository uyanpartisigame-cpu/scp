# Oyun motoru

Telefonda çalışan 3D platform oyunu motoru ve editörü. Tek dosya: `motor.html`. Chrome'da açılır, internet gerekmez.

- **Editör:** dokunarak seçme, taşıma / döndürme / ölçekleme, özellikler, sahne listesi, geri al, otomatik kayıt.
- **Oyun:** yürüme, zıplama, çift zıplama, pençe, düşman, hareketli platform, kayıt noktası, bitiş. Ayı ve düşman kodla canlandırılır.
- **Modeller:** animasyonlu `.glb` yüklenir; idle / walk / run / jump / attack adlı klipler kendiliğinden kullanılır.
- **Script:** her nesneye JavaScript (`basla`, `guncelle(dt)`, `dokununca`). Komut listesi script penceresinde.
- **APK:** Menü → Oyunu dışa aktar → Oyunu kopyala. scp'de yapıştır, dili HTML seç, APK oluştur (en fazla 5 MB).

## Geliştirme
`npm install && npm run build` → `motor.html`. `npm test` tarayıcıda uçtan uca test eder (Playwright gerekir).

`src/modeller.js` modeller ve animasyon · `fizik.js` çarpışma · `oyun.js` oyun çekirdeği · `ornek.js` örnek bölüm · `editor.*` editör

three.js (MIT) kullanır.
