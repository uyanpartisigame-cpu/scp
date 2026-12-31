#!/bin/bash
# Terminal scp derleme betiği → terminal-scp.apk
# Ortak parçalar (şablon APK, Windows/Linux çalıştırıcıları, sınıflar) ../build.sh'ten gelir.
set -eo pipefail
cd "$(dirname "$0")/.."
SDK=${ANDROID_HOME:-/opt/android-sdk}; BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-35/android.jar
jc() { javac -nowarn -Xlint:none --release 8 "$@" 2>&1 | grep -v "^Note:\|^Picked up" || [ ${PIPESTATUS[0]} -eq 0 ]; }
[ -f build/assets/template.apk ] && [ -z "$TAM" ] || ./build.sh
[ -d build/term/lib ] && [ -z "$TAM" ] || terminal/native/build.sh

B=build/term/app; rm -rf $B; mkdir -p $B/{gen,classes,dex,assets/term,assets/scripts}
cp -r build/assets/stub build/assets/template.apk $B/assets/
cp app/assets-src/marked.js web/tts-shim.js $B/assets/ && mv $B/assets/tts-shim.js $B/assets/tts.js
cp terminal/web/{index.html,term.css,compat.js,term.js} terminal/web/vendor/{xterm.css,xterm.js,addon-fit.js} $B/assets/term/
cp terminal/scripts/* $B/assets/scripts/
cp terminal/LISANSLAR.txt $B/assets/

$BT/aapt2 compile --dir terminal/res -o $B/res.zip
$BT/aapt2 link -o $B/base.apk -I $JAR --manifest terminal/AndroidManifest.xml --java $B/gen -A $B/assets $B/res.zip
A=app/src/com/scp/app
jc -classpath $JAR:build/a/apksig -d $B/classes $(find core terminal/src $B/gen -name '*.java') $A/ApkBuilder.java $A/NativeBuilder.java $A/Keys.java
$BT/d8 --release --min-api 26 --lib $JAR --output $B/dex $(find $B/classes build/a/apksig -name '*.class') 2>&1 | grep -v "^Warning\|Missing class\|^$\|^Picked up" || [ ${PIPESTATUS[0]} -eq 0 ]
cp $B/base.apk $B/unsigned.apk
(cd $B/dex && zip -q ../unsigned.apk classes*.dex)
(cd build/term && zip -qr app/unsigned.apk lib)
$BT/zipalign -f -p 4 $B/unsigned.apk $B/aligned.apk
$BT/apksigner sign --key keys/release.pk8 --cert keys/release.der --out terminal-scp.apk $B/aligned.apk
$BT/apksigner verify terminal-scp.apk
if unzip -l terminal-scp.apk | grep -Eiq '\.(pk8|pem|key|keystore|jks)$'; then echo "HATA: APK içinde anahtar dosyası var!"; exit 1; fi
echo "OK: terminal-scp.apk ($(du -k terminal-scp.apk | cut -f1) KB)"
