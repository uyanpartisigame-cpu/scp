# Terminal scp komutlarının ortak kısmı: uygulamaya istek gönderir, yanıtı bekler.
# istek OP DOSYA(veya "") [değer…]   → $R: yanıt klasörü, $KOD: sonuç
hata() { echo "$*" >&2; exit 1; }
istek() {
  T=$SCP_IPC/t.$$; R=$SCP_IPC/r.$$
  rm -rf "$T" "$R"; mkdir -p "$T" || hata "Uygulamaya ulaşılamadı"
  printf %s "$1" >"$T/op"
  if [ -n "$2" ]; then cat -- "$2" >"$T/in" || { rm -rf "$T"; exit 1; }; fi
  shift 2; i=0
  for a; do i=$((i+1)); printf %s "$a" >"$T/a$i"; done
  trap 'rm -rf "$T" "$R"' EXIT
  trap 'exit 130' INT TERM HUP
  mv "$T" "$R"
  P=
  while [ ! -f "$R/status" ]; do
    [ -d "$R" ] || hata "İstek iptal edildi"
    if [ -f "$R/progress" ]; then P=1; printf '\r\033[K%s' "$(cat "$R/progress" 2>/dev/null)" >&2; fi
    sleep 0.2
  done
  [ -z "$P" ] || printf '\r\033[K' >&2
  KOD=$(cat "$R/status")
}
yaz_mesaj() { if [ "$KOD" = 0 ]; then cat "$R/msg"; echo; else { cat "$R/msg"; echo; } >&2; fi; }
dosya_var() { [ -n "$1" ] || hata "Kullanım: $KULLANIM"; [ -f "$1" ] || hata "Dosya bulunamadı: $1"; }
