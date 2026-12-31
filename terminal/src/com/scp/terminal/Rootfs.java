package com.scp.terminal;

import android.content.Context;
import android.os.Build;
import android.system.Os;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.security.MessageDigest;
import java.util.zip.GZIPInputStream;

/** Resmi Ubuntu Base paketini indirir, SHA-256 ile doğrular ve uygulamanın klasörüne açar (root gerekmez). */
final class Rootfs {
    private Rootfs() {}

    interface Progress { void say(String s) throws IOException; }

    private static final String VER = "24.04.5";
    private static final String BASE = "https://cdimage.ubuntu.com/ubuntu-base/releases/24.04/release/ubuntu-base-" + VER + "-base-";
    private static final String[][] ARCH = {
            {"arm64-v8a", "arm64", "a91d5a93010193712d346d761372b7c9db6dfcf093893161c64ca107f05914f2"},
            {"armeabi-v7a", "armhf", "4fcee4d278f1c5232e085a021a85e4c6cef3853557a88d98ff380b5e5d5841bb"},
            {"x86_64", "amd64", "e77b6f10c2590cef872b33ee9f635a0e3fd1f57fb074c0e52b5c7f56147a0c86"},
    };

    static boolean installed(Context c) { return new File(Env.root(c), ".scp/hazir").exists(); }

    static synchronized void install(Context c, Progress p) throws Exception {
        if (installed(c)) return;
        // Uygulamanın yerel dosyaları hangi mimariyle kurulduysa onu kullan
        String abi = Build.SUPPORTED_ABIS[0];
        String[] a = null;
        for (String[] x : ARCH) if (x[0].equals(abi)) a = x;
        if (a == null) throw new IOException("Bu işlemci desteklenmiyor: " + abi);
        if (c.getFilesDir().getUsableSpace() < 600L << 20) throw new IOException("En az 600 MB boş yer gerekiyor");
        File gz = new File(c.getCacheDir(), "ubuntu.tar.gz"), tmp = new File(c.getFilesDir(), "ubuntu.tmp");
        try {
            download(BASE + a[1] + ".tar.gz", gz, a[2], p);
            delete(tmp);
            tmp.mkdirs();
            extract(gz, tmp, p);
            configure(tmp);
            delete(Env.root(c));
            if (!tmp.renameTo(Env.root(c))) throw new IOException("klasör taşınamadı");
        } finally {
            gz.delete();
            delete(tmp);
        }
        File skel = new File(Env.root(c), "etc/skel");
        for (String n : new String[]{".bashrc", ".profile"}) {
            File to = new File(Env.home(c), n), from = new File(skel, n);
            if (!to.exists() && from.exists()) Files.copy(from.toPath(), to.toPath());
        }
        p.say("Ubuntu " + VER + " hazır");
    }

    private static void download(String url, File out, String sha, Progress p) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(20000);
        h.setReadTimeout(60000);
        if (h.getResponseCode() != 200) throw new IOException("Ubuntu indirilemedi: HTTP " + h.getResponseCode());
        long total = h.getContentLength(), done = 0, last = 0;
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = h.getInputStream(); FileOutputStream o = new FileOutputStream(out)) {
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) {
                o.write(b, 0, n);
                md.update(b, 0, n);
                done += n;
                if (done - last > 300000) {
                    last = done;
                    p.say(String.format("Ubuntu indiriliyor… %.1f / %.1f MB", done / 1e6, total / 1e6));
                }
            }
        }
        StringBuilder hex = new StringBuilder();
        for (byte x : md.digest()) hex.append(String.format("%02x", x));
        if (!hex.toString().equals(sha)) throw new IOException("İndirilen dosya eksik ya da değişmiş (SHA-256 uyuşmuyor). Tekrar dene.");
    }

    // ------------------------------------------------------------ tar

    static void extract(File gz, File root, Progress p) throws Exception {
        try (DataInputStream in = new DataInputStream(new BufferedInputStream(new GZIPInputStream(new FileInputStream(gz), 65536), 65536))) {
            byte[] h = new byte[512], buf = new byte[65536];
            String longName = null, longLink = null;
            int count = 0;
            while (true) {
                try { in.readFully(h); } catch (EOFException e) { break; }
                if (h[0] == 0) break;
                String name = str(h, 0, 100), link = str(h, 157, 100);
                if (str(h, 257, 5).equals("ustar") && h[262] == 0 && h[345] != 0) name = str(h, 345, 155) + "/" + name;
                long size = oct(h, 124, 12);
                int mode = (int) oct(h, 100, 8) & 0777;
                char type = (char) h[156];
                long pad = (512 - size % 512) % 512;
                if (type == 'L' || type == 'K' || type == 'x' || type == 'g') {
                    byte[] d = new byte[(int) size];
                    in.readFully(d);
                    skip(in, pad);
                    if (type == 'L') longName = str(d, 0, d.length);
                    else if (type == 'K') longLink = str(d, 0, d.length);
                    else if (type == 'x') {
                        String v = pax(d, "path");
                        if (v != null) longName = v;
                        v = pax(d, "linkpath");
                        if (v != null) longLink = v;
                    }
                    continue;
                }
                if (longName != null) name = longName;
                if (longLink != null) link = longLink;
                longName = longLink = null;
                File f = inside(root, name);
                if (type == '5') {
                    f.mkdirs();
                    Os.chmod(f.getPath(), mode | 0700);
                } else if (type == '2') {
                    f.getParentFile().mkdirs();
                    Os.symlink(link, f.getPath());
                } else if (type == '1') {
                    // Android uygulamalara sabit bağlantı izni vermez; kopyala
                    Files.copy(inside(root, link).toPath(), f.toPath(), LinkOption.NOFOLLOW_LINKS);
                } else if (type == '0' || type == 0) {
                    f.getParentFile().mkdirs();
                    try (FileOutputStream o = new FileOutputStream(f)) {
                        for (long left = size; left > 0; ) {
                            int n = in.read(buf, 0, (int) Math.min(buf.length, left));
                            if (n < 0) throw new EOFException();
                            o.write(buf, 0, n);
                            left -= n;
                        }
                    }
                    Os.chmod(f.getPath(), mode | 0600);
                    skip(in, pad);
                } // aygıt dosyaları atlanır; /dev Android'den bağlanır
                if (++count % 200 == 0) p.say("Ubuntu açılıyor… " + count + " dosya");
            }
            if (count < 100) throw new IOException("arşiv bozuk");
        }
    }

    private static File inside(File root, String name) throws IOException {
        for (String s : name.split("/")) if (s.equals("..")) throw new IOException("geçersiz yol: " + name);
        return new File(root, name);
    }

    private static void skip(DataInputStream in, long n) throws IOException {
        in.readFully(new byte[(int) n]);
    }

    private static String str(byte[] b, int off, int len) {
        int e = off;
        while (e < off + len && b[e] != 0) e++;
        return new String(b, off, e - off, StandardCharsets.UTF_8);
    }

    private static long oct(byte[] b, int off, int len) {
        String s = str(b, off, len).trim();
        return s.isEmpty() ? 0 : Long.parseLong(s, 8);
    }

    private static String pax(byte[] d, String key) {
        int i = 0;
        while (i < d.length) {
            int sp = i;
            while (sp < d.length && d[sp] != ' ') sp++;
            int len = Integer.parseInt(new String(d, i, sp - i, StandardCharsets.US_ASCII));
            String kv = new String(d, sp + 1, i + len - sp - 2, StandardCharsets.UTF_8);
            if (kv.startsWith(key + "=")) return kv.substring(key.length() + 1);
            i += len;
        }
        return null;
    }

    // ------------------------------------------------------------ ayar

    private static void configure(File r) throws Exception {
        write(r, "etc/resolv.conf", "nameserver 1.1.1.1\nnameserver 8.8.8.8\n");
        write(r, "etc/hosts", "127.0.0.1 localhost\n::1 localhost\n");
        write(r, "etc/hostname", "telefon\n");
        // apt'nin ayrı kullanıcıya geçmesi proot altında çalışmaz
        write(r, "etc/apt/apt.conf.d/90scp", "APT::Sandbox::User \"root\";\nDpkg::Use-Pty \"0\";\n");
        // Telefonda servis yöneticisi yok; paket kurulumu servis başlatmaya çalışmasın
        write(r, "usr/sbin/policy-rc.d", "#!/bin/sh\nexit 101\n");
        Os.chmod(new File(r, "usr/sbin/policy-rc.d").getPath(), 0755);
        // Android'in gizlediği /proc dosyalarının yerine geçecek basit örnekler
        write(r, ".scp/proc/loadavg", "0.10 0.10 0.10 1/200 1000\n");
        write(r, ".scp/proc/uptime", "1000.00 1000.00\n");
        write(r, ".scp/proc/version", "Linux version 6.1.0 (scp@telefon) #1 SMP\n");
        write(r, ".scp/proc/stat", "cpu  100 0 100 10000 0 0 0 0 0 0\ncpu0 100 0 100 10000 0 0 0 0 0 0\nintr 0\nctxt 0\nbtime 1700000000\nprocesses 100\nprocs_running 1\nprocs_blocked 0\nsoftirq 0\n");
        write(r, ".scp/proc/vmstat", "nr_free_pages 100000\n");
        new File(r, "opt/scp/bin").mkdirs();
        new File(r, "opt/scp/ipc").mkdirs();
        new File(r, "sdcard").mkdirs();
        write(r, ".scp/hazir", VER + "\n");
    }

    private static void write(File r, String n, String s) throws IOException {
        Path f = new File(r, n).toPath();
        Files.createDirectories(f.getParent());
        Files.deleteIfExists(f);
        Files.write(f, s.getBytes(StandardCharsets.UTF_8));
    }

    /** Sembolik bağlantıları izlemeden siler. */
    static void delete(File d) throws IOException {
        if (!Files.exists(d.toPath(), LinkOption.NOFOLLOW_LINKS)) return;
        Files.walkFileTree(d.toPath(), new SimpleFileVisitor<Path>() {
            @Override public FileVisitResult preVisitDirectory(Path p, BasicFileAttributes a) {
                p.toFile().setWritable(true, true);
                p.toFile().setExecutable(true, true);
                return FileVisitResult.CONTINUE;
            }
            @Override public FileVisitResult visitFile(Path p, BasicFileAttributes a) throws IOException {
                Files.delete(p);
                return FileVisitResult.CONTINUE;
            }
            @Override public FileVisitResult postVisitDirectory(Path p, IOException e) throws IOException {
                Files.delete(p);
                return FileVisitResult.CONTINUE;
            }
        });
    }
}
