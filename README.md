# scp

Kodu yapıştır, çalıştır, paketle: Android APK, Windows EXE, Linux (x64 / ARM64).

## Derleme
`./build.sh` → `scp.apk` (Android SDK build-tools 35, platform 35, Go ve OpenSSL gerekir)

## Terminal scp (`terminal/`)
Açılınca doğrudan terminal gelen ayrı Android uygulaması: komut yapıştır, çalıştır; koddan APK / EXE / Linux programı üret.

- Derleme: `terminal/build.sh` → `terminal-scp.apk` (yukarıdakilere ek olarak Android NDK 27, `gawk`, `make`)
  - `TAM=1 terminal/build.sh` ortak parçaları ve `proot`'u da baştan derler
- Komutlar uygulamada `yardim` yazınca listelenir: `yaz`, `calistir`, `yap apk|exe|linux`, `kur`, `kaydet`, `linux-kur`…
- `linux-kur`: resmî Ubuntu 24.04'ü indirir (≈30 MB, SHA-256 doğrulamalı), root gerekmez; sonra `apt install …` çalışır.
- `yap exe/linux`: Ubuntu'da derleyici kuruluysa C, C++ ve Go gerçekten derlenir (internetsiz çalışır).
  Diğer dillerde üretilen program scp'deki gibi kodu çevrimiçi derleyicide çalıştırır; HTML/JS tarayıcı penceresinde açılır.
- `targetSdkVersion 28` bilerek seçildi (nedeni manifestte). Bu yüzden Play Store'a yüklenemez, APK olarak dağıtılır.
- Üçüncü taraf lisansları: `terminal/LISANSLAR.txt`

## Güvenlik
- **`keys/` klasörü gizlidir.** scp'nin yayın anahtarı oradadır ve hiçbir APK'nın içine konmaz.
  - Kaybedersen scp'ye güncelleme çıkaramazsın; yedekle (USB, şifreli bulut).
  - Sızarsa başkaları sahte scp güncellemesi yapabilir. Asla GitHub'a, sohbete, e-postaya koyma.
  - `.gitignore` zaten dışarıda tutar.
- Gerçek scp'nin imza parmak izi (SHA-256):
  `3a768a082343cc8e472513435327a4f68045ddec861a33b61239e9d866a7b61e`
  Uygulamada ⋮ → Hakkında'da da görünür. Farklıysa o kopya sahtedir.
- scp'nin ürettiği APK'lar, her telefonun **kendi** oluşturduğu anahtarla imzalanır
  (⋮ → İmza anahtarım → Yedekle ile parolalı yedeklenir).
