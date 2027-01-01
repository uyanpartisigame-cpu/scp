#!/bin/bash
# Önce ./build.sh çalıştır. Kullanım: test/run.sh proje.json cikti.apk
set -e; cd "$(dirname "$0")/.."; SDK=${ANDROID_HOME:-/opt/android-sdk}; BT=$SDK/build-tools/35.0.0; T=$(mktemp -d)
javac -nowarn -d $T -cp $BT/lib/apksigner.jar android/app/com/f3d/app/Store.java ../app/src/com/scp/app/{ApkBuilder,Keys}.java ../core/com/scp/core/{Axml,Engine,Godbolt}.java test/ExportTest.java -cp $BT/lib/apksigner.jar:$SDK/platforms/android-35/android.jar 2>&1 | grep -v "^Picked\|^Note" || true
java -cp $T:$BT/lib/apksigner.jar ExportTest "$1" "$2" ${3:+"$3"} 2>&1 | grep -v ^Picked
$BT/apksigner verify --min-sdk-version 24 "$2" 2>&1 | grep -v "^Picked" || true; $BT/zipalign -c 4 "$2" && echo "hizalama tamam"
$BT/aapt2 dump badging "$2" | grep -E "^package|application-label:|launchable|uses-permission"
rm -r $T
