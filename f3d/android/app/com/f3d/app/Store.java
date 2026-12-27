package com.f3d.app;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** Projelerin diskteki hali: projects/<id>/{project.json, thumb.jpg, files/...}. Saf Java. */
public final class Store {
    public static final long MAX = 300L << 20;
    public final File root;

    public Store(File root) { this.root = root; root.mkdirs(); }

    public File dir(String id) throws IOException {
        if (id == null || !id.matches("[a-zA-Z0-9]{1,40}")) throw new IOException("Geçersiz proje");
        return new File(root, id);
    }

    public File asset(String id, String name) throws IOException {
        if (name == null || name.isEmpty() || name.startsWith(".") || name.contains("/") || name.contains("\\")) throw new IOException("Geçersiz dosya adı");
        return new File(new File(dir(id), "files"), name);
    }

    /** Türkçe harfleri korur, sorunlu karakterleri atar, aynı ad varsa sonuna sayı ekler. */
    public File free(String id, String name) throws IOException {
        String s = name.replaceAll("[^\\p{L}\\p{N}._ -]", "_").replaceAll("^[. ]+", "");
        if (s.length() > 80) s = s.substring(s.length() - 80);
        if (s.isEmpty()) s = "dosya";
        int dot = s.lastIndexOf('.');
        String a = dot > 0 ? s.substring(0, dot) : s, e = dot > 0 ? s.substring(dot) : "";
        File f = asset(id, s);
        for (int i = 2; f.exists(); i++) f = asset(id, a + " " + i + e);
        f.getParentFile().mkdirs();
        return f;
    }

    public static void write(File f, byte[] d) throws IOException {
        f.getParentFile().mkdirs();
        File t = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(d); o.getFD().sync(); }
        if (!t.renameTo(f)) throw new IOException("Yazılamadı");
    }

    public static void delete(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File c : l) delete(c);
        f.delete();
    }

    public void zip(String id, File out) throws IOException {
        File d = dir(id);
        try (ZipOutputStream z = new ZipOutputStream(new FileOutputStream(out))) {
            for (String n : new String[]{"project.json", "thumb.jpg"}) add(z, n, new File(d, n));
            File[] l = new File(d, "files").listFiles();
            if (l != null) for (File f : l) add(z, "files/" + f.getName(), f);
        }
    }

    private static void add(ZipOutputStream z, String n, File f) throws IOException {
        if (!f.isFile()) return;
        z.putNextEntry(new ZipEntry(n));
        Files.copy(f.toPath(), z);
        z.closeEntry();
    }

    /** Yedeği yeni bir proje klasörüne açar. Yalnızca beklenen dosya adlarını kabul eder. */
    public void unzip(InputStream in, String id) throws IOException {
        File d = dir(id);
        long total = 0;
        boolean ok = false;
        try (ZipInputStream z = new ZipInputStream(new BufferedInputStream(in))) {
            ZipEntry e;
            byte[] b = new byte[65536];
            while ((e = z.getNextEntry()) != null) {
                String n = e.getName();
                File f;
                if (n.equals("project.json") || n.equals("thumb.jpg")) f = new File(d, n);
                else if (n.startsWith("files/") && !e.isDirectory()) f = asset(id, n.substring(6));
                else continue;
                f.getParentFile().mkdirs();
                try (FileOutputStream o = new FileOutputStream(f)) {
                    int k;
                    while ((k = z.read(b)) > 0) {
                        if ((total += k) > MAX) throw new IOException("Dosya çok büyük");
                        o.write(b, 0, k);
                    }
                }
                ok |= n.equals("project.json");
            }
            if (!ok) throw new IOException("Bu bir F3D yedeği değil");
        } catch (IOException | RuntimeException x) {
            delete(d);
            throw x;
        }
    }

    /** Oyun APK'sına konacak dosyalar. */
    public Map<String, byte[]> gameAssets(String id) throws IOException {
        Map<String, byte[]> m = new HashMap<>();
        m.put("assets/game/project.json", Files.readAllBytes(new File(dir(id), "project.json").toPath()));
        String json = new String(m.get("assets/game/project.json"), "UTF-8");
        File[] l = new File(dir(id), "files").listFiles();
        if (l != null) for (File f : l) if (json.contains(f.getName())) m.put("assets/game/" + f.getName(), Files.readAllBytes(f.toPath()));
        return m;
    }

    public static byte[] read(InputStream in, long max) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        int n;
        while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > max) throw new IOException("Dosya çok büyük"); }
        return o.toByteArray();
    }
}
