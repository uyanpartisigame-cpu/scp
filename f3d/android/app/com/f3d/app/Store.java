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
            File w = new File(d, "web");
            if (w.isDirectory()) { tree(z, w, ""); return; }
            project(z, d, "");
        }
    }

    private static void project(ZipOutputStream z, File d, String pre) throws IOException {
        for (String n : new String[]{"project.json", "thumb.jpg"}) add(z, pre + n, new File(d, n));
        File[] l = new File(d, "files").listFiles();
        if (l != null) for (File f : l) add(z, pre + "files/" + f.getName(), f);
    }

    private static void tree(ZipOutputStream z, File d, String pre) throws IOException {
        File[] l = d.listFiles();
        if (l != null) for (File f : l) if (f.isDirectory()) tree(z, f, pre + f.getName() + "/"); else add(z, pre + f.getName(), f);
    }

    private static void text(ZipOutputStream z, String n, String t) throws IOException {
        z.putNextEntry(new ZipEntry(n));
        z.write(t.getBytes("UTF-8"));
        z.closeEntry();
    }

    /**
     * Bilgisayar paketi: her şeyi içinde olan tek bir oyun.html, Windows ve Linux başlatıcıları ve F3D'de yeniden açılabilen proje.
     * js ve css oyun şablonundan (template.apk) gelir.
     */
    public void pcZip(String id, String name, String js, String css, java.util.Map<String, byte[]> real, File out) throws IOException {
        File d = dir(id);
        String json = new String(Files.readAllBytes(new File(d, "project.json").toPath()), "UTF-8");
        String safe = name.replaceAll("[&<>\"']", "");
        try (ZipOutputStream z = new ZipOutputStream(new FileOutputStream(out))) {
            z.putNextEntry(new ZipEntry("oyun.html"));
            write(z, "<!doctype html><html lang=\"tr\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"><title>" + safe + "</title><style>" + css + "</style></head><body><canvas id=\"view\"></canvas><div id=\"ui\"></div><div id=\"boot\">Yükleniyor</div><script>window.F3D_GAME={project:");
            write(z, script(json));
            write(z, ",files:{");
            File[] l = new File(d, "files").listFiles();
            boolean first = true;
            if (l != null) for (File f : l) if (json.contains(f.getName())) {
                write(z, (first ? "" : ",") + script(quote(f.getName())) + ":\"data:" + mime(f.getName()) + ";base64,");
                z.write(java.util.Base64.getEncoder().encode(Files.readAllBytes(f.toPath())));
                write(z, "\"");
                first = false;
            }
            write(z, "}};window.F3D_REAL={");
            first = true;
            for (java.util.Map.Entry<String, byte[]> e : real.entrySet()) {
                write(z, (first ? "" : ",") + quote(e.getKey()) + ":\"data:" + (e.getKey().endsWith(".webp") ? "image/webp" : "application/octet-stream") + ";base64,");
                z.write(java.util.Base64.getEncoder().encode(e.getValue()));
                write(z, "\"");
                first = false;
            }
            write(z, "}</script><script>");
            write(z, js.replace("</script", "<\\/script").replace("<!--", "<\\!--"));
            write(z, "</script></body></html>");
            z.closeEntry();
            text(z, "OYNA-Windows.bat", "@echo off\r\nset \"F=%~dp0oyun.html\"\r\n"
                    + "for %%P in (\"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe\" \"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe\" \"%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe\" \"%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe\") do if exist %%P (start \"\" %%P \"--app=file:///%F:\\=/%\" --start-maximized & exit /b)\r\n"
                    + "start \"\" \"%F%\"\r\n");
            text(z, "oyna-linux.sh", "#!/bin/sh\ncd \"$(dirname \"$0\")\" || exit 1\nF=\"$PWD/oyun.html\"\nfor b in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge brave-browser; do\n  if command -v \"$b\" >/dev/null 2>&1; then exec \"$b\" \"--app=file://$F\" --start-maximized; fi\ndone\nexec xdg-open \"$F\"\n");
            text(z, "BENIOKU.txt", name + "\r\n\r\nÖnce ZIP'in içindekileri bir klasöre çıkar.\r\nWindows: OYNA-Windows.bat dosyasına çift tıkla.\r\nLinux: oyun.html dosyasına çift tıkla ya da terminalde: sh oyna-linux.sh\r\n\r\nTuşlar\r\nW A S D: yürü ve sür\r\nBoşluk: zıpla, yüzeye çık\r\nFare: etrafına bak\r\nSol tık: vur\r\nE: konuş, arabaya bin\r\nC: dal\r\nNişancı oyunlarında sağ tık: nişan al, R: doldur, B: yapı kur, 1 2 3: silah değiştir\r\nG: tam ekran\r\nEsc: duraklat\r\n\r\nOyunu değiştirmek için bu ZIP'i telefondaki F3D ile aç.\r\n");
            project(z, d, "f3d-proje/");
        }
    }

    private static void write(ZipOutputStream z, String s) throws IOException { z.write(s.getBytes("UTF-8")); }
    /** JSON'u script etiketi içine güvenle koyar. */
    private static String script(String json) { return json.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"); }
    private static String quote(String s) { return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\""; }
    private static String mime(String n) {
        String e = n.substring(n.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        switch (e) {
            case "png": case "webp": case "gif": return "image/" + e;
            case "jpg": case "jpeg": return "image/jpeg";
            case "mp3": return "audio/mpeg";
            case "ogg": case "oga": case "opus": return "audio/ogg";
            case "wav": return "audio/wav";
            case "m4a": case "aac": return "audio/mp4";
            case "glb": return "model/gltf-binary";
            default: return "application/octet-stream";
        }
    }

    /** Zip'in içinden bir dosyayı okur. */
    public static String entry(InputStream in, String name) throws IOException {
        try (ZipInputStream z = new ZipInputStream(new BufferedInputStream(in))) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null) if (e.getName().equals(name)) return new String(read(z, MAX), "UTF-8");
        }
        throw new IOException("Şablon eksik: " + name);
    }

    /**
     * Herhangi bir ZIP'i açar. Dönen: "f3d" (düzenlenebilir proje, klasör içinde de olabilir) ya da "web" (index.html'li web oyunu).
     * Dosyalar önce geçici klasöre çıkar; klasör dışına yazmaya çalışan yollar reddedilir.
     */
    public String open(InputStream in, String id) throws IOException {
        File d = dir(id), t = new File(root, id + ".tmp");
        delete(t);
        try {
            String base = t.getCanonicalPath() + File.separator;
            long total = 0;
            int count = 0;
            byte[] b = new byte[65536];
            try (ZipInputStream z = new ZipInputStream(new BufferedInputStream(in), java.nio.charset.StandardCharsets.ISO_8859_1)) {
                ZipEntry e;
                while ((e = z.getNextEntry()) != null) {
                    if (e.isDirectory()) continue;
                    File f = new File(t, e.getName().replace('\\', '/'));
                    if (!f.getCanonicalPath().startsWith(base)) throw new IOException("ZIP içinde geçersiz dosya yolu var");
                    if (++count > 8000) throw new IOException("ZIP içinde çok fazla dosya var");
                    f.getParentFile().mkdirs();
                    try (FileOutputStream o = new FileOutputStream(f)) {
                        int k;
                        while ((k = z.read(b)) > 0) {
                            if ((total += k) > MAX) throw new IOException("Dosya çok büyük");
                            o.write(b, 0, k);
                        }
                    }
                }
            }
            if (count == 0) throw new IOException("Bu bir ZIP dosyası değil ya da içi boş");
            File p = find(t, "project.json", 4);
            if (p != null && new String(Files.readAllBytes(p.toPath()), "UTF-8").contains("\"scenes\"")) {
                File src = p.getParentFile();
                d.mkdirs();
                for (String n : new String[]{"project.json", "thumb.jpg"}) if (new File(src, n).isFile()) Files.copy(new File(src, n).toPath(), new File(d, n).toPath());
                File[] l = new File(src, "files").listFiles();
                if (l != null) for (File f : l) if (f.isFile() && !f.getName().startsWith(".")) { File o = asset(id, f.getName()); o.getParentFile().mkdirs(); Files.copy(f.toPath(), o.toPath()); }
                return "f3d";
            }
            File h = find(t, "index.html", 4);
            if (h == null) h = onlyHtml(t, 3);
            if (h != null) {
                d.mkdirs();
                if (!h.getName().equals("index.html")) Files.copy(h.toPath(), new File(h.getParentFile(), "index.html").toPath());
                if (!h.getParentFile().renameTo(new File(d, "web"))) throw new IOException("Dosyalar taşınamadı");
                return "web";
            }
            if (find(t, "project.godot", 4) != null) throw new IOException("Bu, Godot projesinin kendisi. Godot'ta Project > Export > Web ile dışa aktarılmış ZIP'i açabilirim");
            throw new IOException("ZIP içinde F3D oyunu ya da index.html'li bir web oyunu bulamadım");
        } catch (IOException | RuntimeException x) {
            delete(d);
            throw x;
        } finally { delete(t); }
    }

    /** En sığ klasördeki dosyayı bulur. */
    private static File find(File d, String name, int depth) {
        File f = new File(d, name);
        if (f.isFile()) return f;
        File[] l = d.listFiles(File::isDirectory);
        if (l != null && depth > 0) for (int k = 0; k < depth; k++) for (File c : l) if ((f = find(c, name, k)) != null) return f;
        return null;
    }

    private static File onlyHtml(File d, int depth) {
        File[] l = d.listFiles((x, n) -> n.toLowerCase(java.util.Locale.ROOT).endsWith(".html"));
        if (l != null && l.length == 1) return l[0];
        File[] c = d.listFiles(File::isDirectory);
        if (c != null && depth > 0) for (File k : c) { File f = onlyHtml(k, depth - 1); if (f != null) return f; }
        return null;
    }

    /** Web oyununun dosyası; klasörün dışına çıkılamaz. */
    public File web(String id, String path) throws IOException {
        File w = new File(dir(id), "web"), f = new File(w, path);
        if (!f.getCanonicalPath().startsWith(w.getCanonicalPath() + File.separator)) throw new IOException("yol");
        return f.isDirectory() ? new File(f, "index.html") : f;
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
