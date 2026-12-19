# scp

Kodu yapıştır, çalıştır, paketle: Android APK, Windows EXE, Linux (x64 / ARM64).

## Derleme
`./build.sh` → `scp.apk` (Android SDK build-tools 35, platform 35, Go ve OpenSSL gerekir)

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
