#!/bin/bash
# F3D derleme betiği: web motoru, oyun şablonu (template.apk), sonra f3d.apk.
# Gerekenler: Node 18+, JDK 11+, Android SDK (build-tools 35, platform 35), openssl
set -eo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}; BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-35/android.jar; SCP=..
quiet() { grep -v "^Picked up\|^Note:\|^Warning in\|^Missing class\|^$" || true; }
[ -d node_modules ] || npm ci
npm run -s build
rm -rf build; mkdir -p build/{t,a}/{gen,classes,dex} build/a/apksig build/t/assets build/a/assets

# F3D'nin yayın anahtarı: yalnızca bu bilgisayarda durur, depoya ve APK'ya girmez. Kaybolursa güncelleme çıkarılamaz.
if [ ! -f keys/release.pk8 ]; then
  mkdir -p keys && chmod 700 keys
  openssl req -x509 -newkey rsa:3072 -nodes -days 10950 -subj "/CN=F3D release" -keyout keys/release.pem -out keys/release.crt 2>/dev/null
  openssl pkcs8 -topk8 -nocrypt -in keys/release.pem -outform DER -out keys/release.pk8
  openssl x509 -in keys/release.crt -outform DER -out keys/release.der
  rm keys/release.pem; chmod 600 keys/*
fi

# 1) Oyun şablonu: telefonda içine oyun konup imzalanır
cp -r dist/game build/t/assets/app
$BT/aapt2 compile --dir android/template-res -o build/t/res.zip
$BT/aapt2 link -o build/t/base.apk -I $JAR --manifest android/template-AndroidManifest.xml -A build/t/assets build/t/res.zip
javac -nowarn --release 8 -Xlint:none -classpath $JAR -d build/t/classes $(find android/core -name '*.java') 2>&1 | quiet
$BT/d8 --release --min-api 24 --lib $JAR --output build/t/dex $(find build/t/classes -name '*.class') 2>&1 | quiet
(cd build/t/dex && zip -q ../base.apk classes.dex)

# 2) F3D uygulaması (APK yapma ve anahtar kodu scp ile ortak)
cp -r dist/app build/a/assets/app; cp build/t/base.apk build/a/assets/template.apk
(cd build/a/apksig && unzip -q $BT/lib/apksigner.jar 'com/android/apksig/*')
$BT/aapt2 compile --dir android/res -o build/a/res.zip
$BT/aapt2 link -o build/a/base.apk -I $JAR --manifest android/AndroidManifest.xml -A build/a/assets build/a/res.zip
javac -nowarn --release 8 -Xlint:none -classpath $JAR:build/a/apksig -d build/a/classes $(find android/core android/app -name '*.java') \
  $SCP/app/src/com/scp/app/{ApkBuilder,Keys}.java $SCP/core/com/scp/core/{Axml,Engine,Godbolt}.java 2>&1 | quiet
$BT/d8 --release --min-api 26 --lib $JAR --output build/a/dex $(find build/a/classes build/a/apksig -name '*.class') 2>&1 | quiet
(cd build/a/dex && zip -q ../base.apk classes*.dex)
$BT/zipalign -f -p 4 build/a/base.apk build/a/aligned.apk
$BT/apksigner sign --key keys/release.pk8 --cert keys/release.der --out f3d.apk build/a/aligned.apk 2>&1 | quiet
rm -f f3d.apk.idsig; $BT/apksigner verify f3d.apk 2>&1 | quiet
if unzip -l f3d.apk | grep -Eiq '\.(pk8|pem|der|keystore|jks)$'; then echo "HATA: APK içinde anahtar var"; exit 1; fi
echo "OK: f3d.apk ($(du -k f3d.apk | cut -f1) KB)"
