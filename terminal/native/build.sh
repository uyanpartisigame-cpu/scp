#!/bin/bash
# Yerel parçalar: libscpterm.so (PTY) ve proot (Ubuntu ortamı için, GPL-2.0).
# proot ve talloc kaynakları sabit sürümlerden indirilir; çıktı: ../../build/term/lib/<abi>/
set -eo pipefail
cd "$(dirname "$0")"; HERE=$PWD
PROOT_REPO=https://github.com/termux/proot
PROOT_COMMIT=38186ea7fbdd3b2dafdac8c60d441b4933694109
TALLOC_URL=https://archive.ubuntu.com/ubuntu/pool/main/t/talloc/talloc_2.4.2.orig.tar.gz
TALLOC_SHA=85ecf9e465e20f98f9950a52e9a411e14320bc555fa257d87697b7e7a9b1d8a6
SDK=${ANDROID_HOME:-/opt/android-sdk}
NDK=${ANDROID_NDK_HOME:-$(ls -d $SDK/ndk/* | sort -V | tail -1)}
BIN=$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin
SRC=$HERE/../../tools/src; OUT=$HERE/../../build/term
awk --version 2>/dev/null | grep -q GNU || { echo "gawk gerekir"; exit 1; }
mkdir -p "$SRC" "$OUT"; SRC=$(cd "$SRC"; pwd); OUT=$(cd "$OUT"; pwd)

if [ "$(git -C "$SRC/proot" rev-parse HEAD 2>/dev/null)" != $PROOT_COMMIT ]; then
  rm -rf "$SRC/proot"; git init -q "$SRC/proot"
  git -C "$SRC/proot" fetch -q --depth 1 $PROOT_REPO $PROOT_COMMIT
  git -C "$SRC/proot" checkout -q FETCH_HEAD
fi
if [ ! -f "$SRC/talloc/talloc.c" ]; then
  curl -sSfL -o "$SRC/talloc.tgz" $TALLOC_URL
  echo "$TALLOC_SHA  $SRC/talloc.tgz" | sha256sum -c --quiet
  mkdir -p "$SRC/talloc"; tar xzf "$SRC/talloc.tgz" -C "$SRC/talloc" --strip 1
fi

build() { # abi hedef
  local abi=$1 cc="$BIN/$2-clang" o=$OUT/obj/$1 lib=$OUT/lib/$1
  # Android 15+ 16 KB bellek sayfası kullanabilir
  local page="-Wl,-z,max-page-size=16384"
  rm -rf "$o" "$lib"; mkdir -p "$o" "$lib"; cp -r "$SRC/proot/src" "$o/proot"
  $cc -O2 -fPIC -shared -Wall $page -Wl,-z,relro,-z,now -o "$lib/libscpterm.so" "$HERE/pty.c"
  $cc -O2 -w -I"$HERE/talloc-shim" -I"$SRC/talloc" -c "$SRC/talloc/talloc.c" -o "$o/talloc.o"
  $BIN/llvm-ar rcs "$o/libtalloc.a" "$o/talloc.o"
  (cd "$o/proot" && CPPFLAGS="-I$SRC/talloc" CFLAGS="-w" LDFLAGS="-L$o $page" LOADER_LDFLAGS="$page" \
    make -s CC="$cc" STRIP=$BIN/llvm-strip OBJCOPY=$BIN/llvm-objcopy \
      OBJDUMP=$BIN/llvm-objdump GIT=true PROOT_UNBUNDLE_LOADER=. proot)
  cp "$o/proot/proot" "$lib/libproot.so"
  cp "$o/proot/loader/loader" "$lib/libproot-loader.so"
  [ -f "$o/proot/loader/loader-m32" ] && cp "$o/proot/loader/loader-m32" "$lib/libproot-loader32.so"
  $BIN/llvm-strip "$lib"/*.so
}
for t in ${ABIS:-arm64-v8a:aarch64-linux-android26 armeabi-v7a:armv7a-linux-androideabi26 x86_64:x86_64-linux-android26}; do
  build ${t%%:*} ${t#*:} & p="$p $!"
done
for i in $p; do wait $i; done
ls -l $OUT/lib/*
