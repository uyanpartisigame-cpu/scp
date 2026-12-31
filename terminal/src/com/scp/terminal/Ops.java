package com.scp.terminal;

import android.content.Context;
import android.os.FileObserver;

import com.scp.app.ApkBuilder;
import com.scp.app.Keys;
import com.scp.app.NativeBuilder;
import com.scp.core.Engine;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Kabuk komutları ile uygulama arasındaki köprü. Komut, uygulamanın özel klasöründe bir istek klasörü
 * oluşturur (cache/ipc/r.*: op, a1, a2…, in); uygulama yanıtı aynı klasöre yazar (msg, out, fname, status).
 * Klasöre başka uygulamalar erişemez.
 */
final class Ops {
    /** Ekran gerektiren işler; uygulama açık değilse null. */
    interface Ui {
        void view(String lang, String code) throws Exception;
        void install(File apk) throws Exception;
        void share(File f) throws Exception;
        /** İndirilenler'e yazma izni iste, sonucu bekle. */
        boolean storage() throws Exception;
        /** Metin düzenleyici aç; vazgeçilirse null. */
        String edit(String name, String text) throws Exception;
    }

    static volatile Ui ui;
    private static FileObserver observer; // tutulmazsa dinleme durur
    private static final ExecutorService POOL = Executors.newCachedThreadPool();
    private static final int MAX_CODE = 5 << 20;

    private Ops() {}

    static synchronized void start(Context ctx) {
        if (observer != null) return;
        final Context c = ctx.getApplicationContext();
        final File dir = Env.ipc(c);
        dir.mkdirs();
        try { for (File f : list(dir)) Rootfs.delete(f); } catch (IOException ignored) {}
        observer = new FileObserver(dir.getPath(), FileObserver.MOVED_TO) {
            @Override public void onEvent(int e, String name) {
                if (name != null && name.startsWith("r.")) POOL.execute(() -> serve(c, new File(dir, name)));
            }
        };
        observer.startWatching();
    }

    private static File[] list(File d) {
        File[] f = d.listFiles();
        return f == null ? new File[0] : f;
    }

    private static void serve(Context c, File r) {
        int status = 0;
        String msg;
        try {
            Reply y = run(c, r);
            msg = y.msg;
            status = y.status;
        } catch (Throwable t) {
            status = 1;
            msg = "Hata: " + (t.getMessage() == null ? t.toString() : t.getMessage());
        }
        try {
            write(r, "msg", msg);
            write(r, "status", String.valueOf(status));
        } catch (IOException ignored) {} // komut Ctrl+C ile kesilmiş, klasör silinmiş
    }

    private static final class Reply {
        final String msg; final int status;
        Reply(String m, int s) { msg = m; status = s; }
    }

    private static Reply ok(String m) { return new Reply(m, 0); }

    private static Reply run(Context c, File r) throws Exception {
        String op = arg(r, "op"), a1 = arg(r, "a1"), a2 = arg(r, "a2"), a3 = arg(r, "a3");
        File in = new File(r, "in");
        switch (op) {
            case "yap": return build(c, r, a1, a2, a3, text(in));
            case "calistir": return exec(c, r, a1, text(in));
            case "linux-kur":
                Rootfs.install(c, s -> write(r, "progress", s));
                return ok("✅ Ubuntu kuruldu. Paket kurmak için: apt update && apt install python3");
            case "linux-sil":
                Rootfs.delete(Env.root(c));
                return ok("Ubuntu silindi (dosyaların duruyor).");
            case "kur": {
                File f = shared(c, in, a1);
                if (!isApk(f)) throw new IOException(a1 + " bir APK değil");
                ui().install(f);
                return ok("Kurulum penceresi açılıyor…");
            }
            case "paylas":
                ui().share(shared(c, in, a1));
                return ok("Paylaşım penceresi açılıyor…");
            case "kaydet": {
                if (!ui().storage()) throw new IOException("Depolama izni verilmedi");
                File d = android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS);
                d.mkdirs();
                String n = cleanFile(a1);
                File out = new File(d, n);
                int dot = n.lastIndexOf('.');
                for (int i = 1; out.exists(); i++)
                    out = new File(d, dot > 0 ? n.substring(0, dot) + " (" + i + ")" + n.substring(dot) : n + " (" + i + ")");
                Files.copy(in.toPath(), out.toPath());
                android.media.MediaScannerConnection.scanFile(c, new String[]{out.getPath()}, null, null);
                return ok("✅ İndirilenler klasörüne kaydedildi: " + out.getName());
            }
            case "yaz": {
                String t = ui().edit(a1, in.exists() ? text(in) : "");
                if (t == null) return new Reply("Vazgeçildi, dosya değişmedi.", 1);
                write(r, "out", t);
                return ok("✅ " + a1 + " kaydedildi");
            }
            case "anahtar-yedekle": {
                if (a1.length() < 8) throw new IOException("Parola en az 8 karakter olmalı");
                Files.write(new File(r, "out").toPath(), Keys.load(keyDir(c)).exportEncrypted(a1.toCharArray()));
                return ok("✅ Anahtar yedeklendi. Parolayı unutma, kurtarmanın yolu yok.");
            }
            case "anahtar-yukle":
                try (InputStream i = new FileInputStream(in)) {
                    return ok("✅ Anahtar yüklendi:\n" + Keys.importEncrypted(keyDir(c), i, a1.toCharArray()).fingerprint());
                }
            case "anahtar":
                return ok("APK imza anahtarının parmak izi:\n" + Keys.load(keyDir(c)).fingerprint());
            default: throw new IOException("bilinmeyen istek");
        }
    }

    private static Ui ui() throws IOException {
        Ui u = ui;
        if (u == null) throw new IOException("Bunun için Terminal scp ekranı açık olmalı");
        return u;
    }

    private static File keyDir(Context c) { return new File(c.getFilesDir(), "sign"); }

    // ------------------------------------------------------------ APK / EXE / Linux

    private static String langOf(String file, String code) {
        String l = Engine.fromExt(file);
        return l != null ? l : Engine.detect(code);
    }

    private static void loadMarked(Context c) throws IOException {
        if (Engine.markedJs == null) Engine.markedJs = new String(Engine.readAll(c.getAssets().open("marked.js")), "UTF-8");
    }

    private static Reply build(Context c, File r, String target, String file, String label, String code) throws Exception {
        String lang = langOf(file, code), base = file.replaceFirst("\\.[^.]*$", "");
        label = (label.isEmpty() ? base : label).replaceAll("\\p{Cntrl}", "").trim();
        if (label.isEmpty()) label = "Uygulamam";
        if (label.length() > 50) label = label.substring(0, 50);
        String fname = cleanFile(label.replaceAll("\\s+", "_"));
        if (Engine.MD.equals(lang)) loadMarked(c);
        String html = Engine.localHtml(lang, code);
        File out = new File(r, "out");
        String info;
        if (target.equals("apk")) {
            Keys k = Keys.load(keyDir(c));
            Map<String, byte[]> as = new HashMap<>();
            as.put("assets/scp/lang", (html != null ? Engine.HTML : lang).getBytes("UTF-8"));
            as.put("assets/scp/code", (html != null ? html : code).getBytes("UTF-8"));
            as.put("assets/scp/stdin", new byte[0]);
            fname += ".apk";
            try (InputStream t = c.getAssets().open("template.apk")) {
                ApkBuilder.build(t, out, new File(r, "tmp"), label, ApkBuilder.packageFor(label, k.shortId()), as, k.pk8, k.cert);
            }
            info = "Telefona kurmak için:  kur " + fname;
        } else {
            int t = target.equals("exe") ? 0 : target.equals("linux") ? 1 : target.equals("linux-arm") ? 2 : -1;
            if (t < 0) throw new IOException("Hedef apk, exe, linux ya da linux-arm olmalı");
            fname += new String[]{".exe", "-linux-x64", "-linux-arm64"}[t];
            try (InputStream s = c.getAssets().open(NativeBuilder.TARGETS[t][0])) {
                NativeBuilder.build(s, out, label, lang, Engine.name(lang), code, "", html);
            }
            info = "İndirilenler'e almak için:  kaydet " + fname;
        }
        if (html == null) info = "Not: Bu program kodu çevrimiçi derleyicide çalıştırır, internet gerekir.\n" + info;
        write(r, "fname", fname);
        return ok("✅ " + fname + "  (" + out.length() / 1024 + " KB, " + Engine.name(lang) + ")\n" + info);
    }

    private static Reply exec(Context c, File r, String file, String code) throws Exception {
        String lang = langOf(file, code);
        if (Engine.isLocal(lang)) {
            ui().view(lang, code);
            return ok(Engine.name(lang) + " açılıyor…");
        }
        write(r, "progress", Engine.name(lang) + " çevrimiçi çalıştırılıyor…");
        File si = new File(r, "a2");
        Engine.Result x = Engine.run(lang, code, si.exists() ? text(si) : "");
        if (x.fail != null) throw new IOException("çalıştırılamadı: " + x.fail);
        boolean good = "0".equals(x.status);
        StringBuilder b = new StringBuilder();
        if (!good && !x.compile.trim().isEmpty()) b.append(x.compile.trim()).append('\n');
        b.append(x.out).append(x.err);
        if (!good) b.append("\n(çıkış: ").append(x.status).append(')');
        return new Reply(b.toString().replaceFirst("\n$", ""), good ? 0 : 1);
    }

    // ------------------------------------------------------------ dosyalar

    private static File shared(Context c, File in, String name) throws IOException {
        File d = ShareProvider.dir(c);
        for (File f : list(d)) if (System.currentTimeMillis() - f.lastModified() > 3600_000) f.delete();
        File f = new File(d, cleanFile(name));
        f.delete();
        Files.copy(in.toPath(), f.toPath());
        return f;
    }

    private static boolean isApk(File f) {
        try (java.util.zip.ZipFile z = new java.util.zip.ZipFile(f)) {
            return z.getEntry("AndroidManifest.xml") != null;
        } catch (IOException e) {
            return false;
        }
    }

    private static String cleanFile(String n) {
        n = n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").replaceFirst("^\\.+", "");
        return n.isEmpty() ? "dosya" : n.length() > 100 ? n.substring(n.length() - 100) : n;
    }

    private static String text(File f) throws IOException {
        return new String(Engine.readAll(new FileInputStream(f), MAX_CODE), "UTF-8");
    }

    private static String arg(File r, String n) throws IOException {
        File f = new File(r, n);
        return f.exists() ? text(f) : "";
    }

    /** Okuyan taraf yarım dosya görmesin diye yazıp yerine taşır. */
    private static void write(File r, String n, String s) throws IOException {
        File t = new File(r, n + ".tmp");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(s.getBytes(StandardCharsets.UTF_8)); }
        if (!t.renameTo(new File(r, n))) throw new IOException("yazılamadı");
    }
}
