package com.scp.terminal;

import android.content.Context;

import com.scp.core.Engine;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/** Klasörler, ortam değişkenleri ve kabuk komutları (yap, calistir, linux…). */
final class Env {
    private Env() {}

    static File home(Context c) { return new File(c.getFilesDir(), "home"); }
    static File bin(Context c) { return new File(c.getFilesDir(), "bin"); }
    /** Aynı komutların Ubuntu içindeki hâli (/opt/scp/bin). */
    static File guestBin(Context c) { return new File(c.getFilesDir(), "gbin"); }
    static File root(Context c) { return new File(c.getFilesDir(), "ubuntu"); }
    static File ipc(Context c) { return new File(c.getCacheDir(), "ipc"); }
    static File tmp(Context c) { return new File(c.getCacheDir(), "tmp"); }

    private static boolean ready;

    static synchronized void prepare(Context c) throws IOException {
        if (ready) return;
        for (File d : new File[]{home(c), bin(c), guestBin(c), tmp(c)}) d.mkdirs();
        String[] all = c.getAssets().list("scripts");
        for (String n : all == null ? new String[0] : all) {
            String s = new String(Engine.readAll(c.getAssets().open("scripts/" + n)), "UTF-8");
            // guest- : yalnız Ubuntu, android- : yalnız Android kabuğu, diğerleri ikisi de
            if (!n.startsWith("guest-")) install(new File(bin(c), n.replaceFirst("^android-", "")), s.replaceFirst("^#!/bin/sh", "#!/system/bin/sh"));
            if (!n.startsWith("android-")) install(new File(guestBin(c), n.replaceFirst("^guest-", "")), s);
        }
        ready = true;
    }

    /** Çalışan bir komut dosyası yarıda değişmesin diye önce yanına yazıp yer değiştirir. */
    private static void install(File f, String s) throws IOException {
        File t = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(s.getBytes("UTF-8")); }
        t.setExecutable(true, true);
        if (!t.renameTo(f)) throw new IOException("yazılamadı: " + f);
    }

    static String[] vars(Context c) {
        List<String> v = new ArrayList<>();
        for (String k : new String[]{"ANDROID_ROOT", "ANDROID_DATA", "ANDROID_ART_ROOT", "ANDROID_I18N_ROOT", "ANDROID_TZDATA_ROOT",
                "ANDROID_RUNTIME_ROOT", "BOOTCLASSPATH", "DEX2OATBOOTCLASSPATH", "EXTERNAL_STORAGE"}) {
            String x = System.getenv(k);
            if (x != null) v.add(k + "=" + x);
        }
        String bin = bin(c).getPath();
        v.add("HOME=" + home(c));
        v.add("PATH=" + bin + ":/system/bin:/system/xbin:/vendor/bin");
        v.add("TMPDIR=" + tmp(c));
        v.add("TERM=xterm-256color");
        v.add("COLORTERM=truecolor");
        v.add("LANG=C.UTF-8");
        v.add("ENV=" + bin + "/kabuk.rc");
        v.add("SCP_BIN=" + bin);
        v.add("SCP_GBIN=" + guestBin(c));
        v.add("SCP_ROOT=" + root(c));
        v.add("SCP_IPC=" + ipc(c));
        v.add("SCP_LIB=" + c.getApplicationInfo().nativeLibraryDir);
        return v.toArray(new String[0]);
    }

    /** Ubuntu kuruluysa sekmeler doğrudan onunla açılır. */
    static String[] shell(Context c) {
        return Rootfs.installed(c) ? new String[]{"/system/bin/sh", bin(c) + "/linux"} : androidShell();
    }

    static String[] androidShell() { return new String[]{"/system/bin/sh", "-l"}; }
}
