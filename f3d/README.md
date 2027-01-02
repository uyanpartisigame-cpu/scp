# F3D

Android'de çalışan 3D oyun motoru ve editörü. Oyunu telefonda yaparsın, dener ve ayrı bir APK olarak çıkarırsın. İnternet gerekmez.

## Derleme
`./build.sh` → `f3d.apk` (Node 18+, JDK 11+, Android SDK build-tools 35 ve platform 35, openssl)

Test: `test/run.sh proje.json oyun.apk` telefondaki dışa aktarma yolunu masaüstünde çalıştırır.

## Yapı
| Yer | Ne yapar |
| --- | --- |
| `web/src/stage.js` | Görüntü: kalite seviyeleri, gökyüzü, su, arazi, çim, malzemeler (three.js) |
| `web/src/models.js` | Kodla üretilen yumuşak hatlı modeller ve karakter animasyonları |
| `web/src/props.js`, `animals.js` | Ek eşyalar, ağaçlar, yapılar; hayvanlar ve deniz canlıları |
| `web/src/hero.js`, `designer.js` | Parçalardan kurulan karakterler ve karakter tasarlama ekranı |
| `web/src/game.js` | Oyun döngüsü: fizik (Rapier), oyuncu, düşman, araba, kurallar, kod |
| `web/src/schema.js` | Nesne türleri, davranışlar, kurallar. Editör panelleri buradan üretilir |
| `web/src/editor.js` | Editör arayüzü |
| `web/src/world.js` | Dünya üretici: tema ve ayarlardan oynanabilir sahne kurar |
| `web/src/templates.js` | Hazır başlangıç oyunları |
| `android/core` | Editör ve oyunların ortak WebView kabuğu |
| `android/app` | Proje deposu, dosya seçme, APK yapma |

APK yapma ve imzalama kodu üst klasördeki `scp` ile ortaktır (`ApkBuilder`, `Keys`, `Axml`).

## Dışa aktarma ve ZIP
- **APK:** Android uygulaması.
- **Windows ve Linux ZIP'i:** `oyun.html` tek başına çalışır (tarayıcı motoru, internet gerekmez); `OYNA-Windows.bat` ve `oyna-linux.sh` kendi penceresinde açar. `f3d-proje/` klasörü sayesinde aynı ZIP F3D'de yeniden düzenlenir.
- **ZIP aç:** F3D ZIP'leri düzenlenir; `index.html` içeren web oyunları (Godot Web çıktısı dahil) `WebGameActivity` içinde, F3D köprüsü olmadan ve her biri kendi adresinde oynatılır.

## Korku oyunları ve kat planı
- `web/src/plan.js`: kat planı verisi (`o.map`: hücreler, oda stilleri, kenar boşlukları), duvar geometrisi, çarpışma kutuları ve kaplama desenleri. `planner.js`: parmakla çizme ekranı.
- `web/src/walls.js`: 3D ekranda dokunulan duvarı bulur; kapı, havalandırma ve geçit açar, dış duvarın arkasına oda ya da alçak tavanlı tünel (`low`) ekler, kapıya anahtar koyar. Del aracı (`drill`, `link`) istenen boyda delik açar (`e: 'x:a,b,alt,üst'`) ve iki duvarı boş hücrelerden yolla bağlar.
- `web/src/horror.js`: el feneri, uzanan eller, kapılar, saklanma, yakalanma ve canavar. `Nav` yürünebilir kareleri fizikten çıkarır, canavar akış haritasıyla yol bulur.
- **Renk hatları** (`LINES`, `schema.js`): aynı renkteki bütün düğmeler ve elektrik alıcıları açılınca o renkteki kapı, ışık ve canavar çalışır.
- `web/src/spooky.js`: korku eşyaları ve canavarlar. `factory.js`: "Oyuncak Fabrikası" örneği.

## Sular ve haritalar
- `web/src/water.js`: `waterAt` bir noktadaki suyu bulur (deniz ya da Su nesnesi). Oyun başlarken Su nesnesinin altındaki arazi oyunun kopyasında kazılır, kayıtlı sahne değişmez. Deniz dibi arazinin dışında da sürer.
- `web/src/maps.js`: Perili Ev, Gece Okulu, Labirent, Su Parkı. Dünya temaları `world.js` içinde.

## Görünüm tarzları ve gerçekçi oyunlar
- Sahnenin tarzı `env.style` içinde durur: `real`, `flat`, `retro`; yoksa çizgi film (eski projeler aynı görünür).
- `web/src/real.js`: doku dizisi, gerçekçi arazi, gökyüzü ve mesafeye göre sadeleşen ağaçlar. `houses.js`: binalar, yapı parçaları, arabalar. `guns.js`: silahlar.
- `web/src/human.js`: boy, kilo, kas ve yaşa göre kurulan insan, pozlar ve silah tutma. `humandesign.js`: tasarlama ekranı.
- `web/src/shooter.js`: nişan alma, askerler (`soldier`), yerdeki silahlar (`weapon`), yapı kurma, fırtına (`storm`), küçük harita.
- `web/src/newgame.js`: Yeni oyun ekranının kurduğu sahneler; `realFiles` dışa aktarılan oyuna yalnızca kullanılan dosyaları seçer.
- `web/real`: hazır veriler ve kaynakları (`LISANS.md`). `tools/assets.py`, `trees.cjs`, `rocks.cjs` bunları indirilen kaynak paketlerinden üretir. `tools/thumbs.cjs` küçük resimleri çizer. `assets.py model` kayaları sıkıştırılmış yazar; ardından `rocks.cjs` çalıştırılmalıdır.

## Çarpışma şekilleri
Hazır eşyalar üçgen ağı yerine parça parça kutu, silindir ve dışbükey şekil kullanır (`compound`, `game.js`). Yeni eşya eklerken `P(...)` parçaları bu şekle kendiliğinden çevrilir.

## Kalite seviyeleri
En düşük, Düşük, Orta, Yüksek, En yüksek ve Otomatik. Otomatik, oyun takılırsa önce çözünürlüğü sonra seviyeyi düşürür; telefon rahatsa yükseltir.

## Güvenlik
- `keys/` F3D'nin yayın anahtarıdır, depoya girmez. Kaybolursa mevcut kurulumların üstüne güncelleme çıkarılamaz; yedekle.
- Dışa aktarılan oyunlar her telefonun kendi anahtarıyla imzalanır.
- Uygulamanın ve oyunların internet izni yoktur; başkasından alınan projedeki kod dışarıya veri gönderemez.
