#!/bin/bash
# scp derleme betiği: masaüstü çalıştırıcıları (Go), şablon APK, sonra scp uygulaması.
set -eo pipefail
jc() { javac -nowarn -Xlint:none --release 8 "$@" 2>&1 | grep -v "^Note:\|^Picked up" || [ ${PIPESTATUS[0]} -eq 0 ]; }
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}; BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-35/android.jar
rm -rf build; mkdir -p build/t/{gen,classes,dex} build/a/{gen,classes,dex,apksig} build/assets/stub

# 1) scp'nin YAYIN anahtarı: sadece bu klasörde durur, hiçbir APK'nın içine konmaz.
#    Kaybedersen scp'yi güncelleyemezsin; sızarsa başkaları sahte scp güncellemesi yapabilir.
if [ ! -f keys/release.pk8 ]; then
  mkdir -p keys && chmod 700 keys
  openssl req -x509 -newkey rsa:4096 -nodes -days 10950 -subj "/CN=scp release" -keyout keys/release.pem -out keys/release.crt 2>/dev/null
  openssl pkcs8 -topk8 -nocrypt -in keys/release.pem -outform DER -out keys/release.pk8
  openssl x509 -in keys/release.crt -outform DER -out keys/release.der
  rm keys/release.pem; chmod 600 keys/*
fi

# 2) Masaüstü çalıştırıcıları (Windows .exe, Linux x64/ARM64)
(cd stub && for t in windows/amd64 linux/amd64 linux/arm64; do
  os=${t%/*}; arch=${t#*/}; o=../build/assets/stub/$os-$arch; [ $os = windows ] && o=$o.exe
  CGO_ENABLED=0 GOOS=$os GOARCH=$arch go build -trimpath -ldflags "-s -w -buildid=" -o $o .
done)

# 3) Şablon APK (üretilen Android uygulamalarının iskeleti, imzasız; telefonda imzalanır)
$BT/aapt2 compile --dir template/res -o build/t/res.zip
mkdir -p build/t/assets/scp && cp web/tts-shim.js build/t/assets/scp/tts.js
$BT/aapt2 link -o build/t/base.apk -I $JAR --manifest template/AndroidManifest.xml --java build/t/gen -A build/t/assets build/t/res.zip
jc -classpath $JAR -d build/t/classes $(find core -name '*.java')
$BT/d8 --release --min-api 24 --lib $JAR --output build/t/dex $(find build/t/classes -name '*.class')
cp build/t/base.apk build/assets/template.apk
(cd build/t/dex && zip -q ../../assets/template.apk classes.dex)
python3 web/make.py && cp web/scp.html motor/motor.html build/assets/

# 4) scp uygulaması
(cd build/a/apksig && unzip -q $BT/lib/apksigner.jar 'com/android/apksig/*')
$BT/aapt2 compile --dir app/res -o build/a/res.zip
$BT/aapt2 link -o build/a/base.apk -I $JAR --manifest app/AndroidManifest.xml --java build/a/gen -A build/assets build/a/res.zip
jc -classpath $JAR:build/a/apksig -d build/a/classes $(find core app/src build/a/gen -name '*.java')
$BT/d8 --release --min-api 26 --lib $JAR --output build/a/dex $(find build/a/classes build/a/apksig -name '*.class') 2>&1 | grep -v "^Warning\|Missing class\|^$\|^Picked up" || [ ${PIPESTATUS[0]} -eq 0 ]
cp build/a/base.apk build/a/unsigned.apk
(cd build/a/dex && zip -q ../unsigned.apk classes*.dex)
$BT/zipalign -f -p 4 build/a/unsigned.apk build/a/aligned.apk
$BT/apksigner sign --key keys/release.pk8 --cert keys/release.der --out scp.apk build/a/aligned.apk
$BT/apksigner verify scp.apk
# Güvenlik kontrolü: APK'nın içinde hiçbir özel anahtar olmamalı
if unzip -l scp.apk | grep -Eiq '\.(pk8|pem|key|keystore|jks)$'; then echo "HATA: APK içinde anahtar dosyası var!"; exit 1; fi
echo "OK: scp.apk ($(du -k scp.apk | cut -f1) KB)"
echo "Parmak izi: $($BT/apksigner verify --print-certs scp.apk | grep SHA-256 | cut -d: -f2- | tr -d ' ')"
