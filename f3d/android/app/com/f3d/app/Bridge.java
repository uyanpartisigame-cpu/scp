package com.f3d.app;

import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import com.f3d.core.Shell;
import com.scp.app.ApkBuilder;
import com.scp.app.Keys;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Editör sayfasının telefonla konuştuğu yer. */
public final class Bridge {
    private static final int PICK = 1, IMPORT = 2, KEEP = 3;
    private final MainActivity a;
    final Store store;
    private final ExecutorService bg = Executors.newSingleThreadExecutor();
    private String cb, pid, kind;
    private volatile String opened;

    Bridge(MainActivity a) { this.a = a; store = new Store(new File(a.getFilesDir(), "projects")); }

    private interface Job { String run() throws Exception; }

    private void reply(String id, String ok, String v) {
        a.runOnUiThread(() -> a.shell.js("__f3d(" + JSONObject.quote(id) + "," + ok + "," + JSONObject.quote(v == null ? "" : v) + ")"));
    }

    private void run(String id, Job j) {
        bg.execute(() -> {
            try { reply(id, "true", j.run()); }
            catch (OutOfMemoryError e) { reply(id, "false", "Bellek yetmedi, dosyalar çok büyük"); }
            catch (Exception e) { reply(id, "false", e.getMessage() == null ? e.toString() : e.getMessage()); }
        });
    }

    @JavascriptInterface public String list() {
        JSONArray out = new JSONArray();
        File[] l = store.root.listFiles(f -> new File(f, "project.json").exists());
        if (l == null) return "[]";
        Arrays.sort(l, (x, y) -> Long.compare(new File(y, "project.json").lastModified(), new File(x, "project.json").lastModified()));
        for (File d : l) try {
            File n = new File(d, "name.txt"), t = new File(d, "thumb.jpg"), p = new File(d, "project.json");
            String name = n.exists() ? new String(Files.readAllBytes(n.toPath()), "UTF-8") : new JSONObject(new String(Files.readAllBytes(p.toPath()), "UTF-8")).optString("name", "Oyun");
            out.put(new JSONObject().put("id", d.getName()).put("name", name).put("time", p.lastModified()).put("web", new File(d, "web").isDirectory())
                    .put("thumb", t.exists() ? "data:image/jpeg;base64," + Base64.encodeToString(Files.readAllBytes(t.toPath()), Base64.NO_WRAP) : ""));
        } catch (Exception ignored) { }
        return out.toString();
    }

    @JavascriptInterface public String load(String id) {
        try { return new String(Files.readAllBytes(new File(store.dir(id), "project.json").toPath()), "UTF-8"); } catch (IOException e) { return "null"; }
    }

    @JavascriptInterface public boolean save(String id, String name, String json) {
        try {
            Store.write(new File(store.dir(id), "name.txt"), name.getBytes("UTF-8"));
            Store.write(new File(store.dir(id), "project.json"), json.getBytes("UTF-8"));
            return true;
        } catch (IOException e) { return false; }
    }

    @JavascriptInterface public void thumb(String id, String b64) { try { Store.write(new File(store.dir(id), "thumb.jpg"), Base64.decode(b64, 0)); } catch (Exception ignored) { } }
    @JavascriptInterface public void remove(String id) { try { Store.delete(store.dir(id)); } catch (IOException ignored) { } }
    @JavascriptInterface public void removeFile(String id, String f) { try { store.asset(id, f).delete(); } catch (IOException ignored) { } }
    @JavascriptInterface public void vibrate(int ms) { Shell.vibrate(a, ms); }

    // ---- dosya seçme
    private void open(int req, String type) {
        a.runOnUiThread(() -> {
            try { a.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type), req); }
            catch (Exception e) { reply(cb, "false", "Dosya seçici açılamadı"); }
        });
    }

    @JavascriptInterface public void pick(String id, String project, String k) { cb = id; pid = project; kind = k; open(PICK, k.equals("image") ? "image/*" : k.equals("audio") ? "audio/*" : "*/*"); }
    @JavascriptInterface public void importZip(String id) { cb = id; open(IMPORT, "*/*"); }

    void onResult(int req, Uri u) {
        final String id = cb, project = pid, k = kind;
        if (id == null) return;
        cb = null;
        if (u == null) { reply(id, "false", "Dosya seçilmedi"); return; }
        if (req == KEEP) {
            run(id, () -> {
                try (InputStream in = new java.io.FileInputStream(shared(project)); java.io.OutputStream o = a.getContentResolver().openOutputStream(u)) {
                    if (o == null) throw new IOException("Kaydedilemedi");
                    byte[] b = new byte[65536];
                    int n;
                    while ((n = in.read(b)) > 0) o.write(b, 0, n);
                }
                return "";
            });
            return;
        }
        run(id, () -> {
            try (InputStream in = a.getContentResolver().openInputStream(u)) {
                if (in == null) throw new IOException("Dosya açılamadı");
                if (req == IMPORT) {
                    return importFrom(in, name(u));
                }
                return new JSONObject().put("name", add(project, k, name(u), in)).toString();
            }
        });
    }

    private String importFrom(InputStream in, String file) throws IOException {
        String n = "p" + Long.toString(System.currentTimeMillis(), 36), kind = store.open(in, n);
        try {
            if (kind.equals("web")) { // adı dosya adından gelir; proje kaydı yalnızca listede görünmesi içindir
                String nm = file.replaceAll("(?i)\\.zip$", "").trim();
                save(n, nm.isEmpty() ? "Web oyunu" : nm, new JSONObject().put("id", n).put("name", nm).put("web", true).toString());
                return n;
            }
            JSONObject j = new JSONObject(new String(Files.readAllBytes(new File(store.dir(n), "project.json").toPath()), "UTF-8"));
            if (j.getJSONArray("scenes").length() == 0) throw new IOException("boş");
            save(n, j.optString("name", "Oyun"), j.put("id", n).toString());
            return n;
        } catch (Exception e) { remove(n); throw new IOException("Yedek bozuk"); }
    }

    /** Dosya yöneticisinden "F3D ile aç" denen ZIP. Sayfa hazır olunca opened() ile alır. */
    void view(Uri u) {
        bg.execute(() -> {
            JSONObject r = new JSONObject();
            try {
                try (InputStream in = a.getContentResolver().openInputStream(u)) {
                    if (in == null) throw new IOException("Dosya açılamadı");
                    r.put("id", importFrom(in, name(u)));
                } catch (Exception | OutOfMemoryError e) { r.put("error", e.getMessage() == null ? "Dosya açılamadı" : e.getMessage()); }
            } catch (org.json.JSONException ignored) { }
            opened = r.toString();
            a.runOnUiThread(() -> { if (a.shell != null) a.shell.js("window.__f3dOpened&&__f3dOpened()"); });
        });
    }

    @JavascriptInterface public String opened() { String s = opened; opened = null; return s == null ? "null" : s; }

    @JavascriptInterface public void playWeb(String id) {
        a.runOnUiThread(() -> a.startActivity(new Intent(a, WebGameActivity.class).putExtra("id", id)));
    }

    /** Hazır dosyayı telefonda seçilen klasöre kaydeder. */
    @JavascriptInterface public void keep(String id, String f) {
        cb = id;
        pid = f;
        a.runOnUiThread(() -> {
            try { a.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/zip").putExtra(Intent.EXTRA_TITLE, f), KEEP); }
            catch (Exception e) { reply(id, "false", "Klasör seçici açılamadı"); }
        });
    }

    /** Oyunun kullandığı gerçekçi model ve dokular; liste satır satır gelir. */
    private Map<String, byte[]> real(String files) throws IOException {
        Map<String, byte[]> m = new java.util.LinkedHashMap<>();
        for (String n : files.split("\n")) {
            if (!n.matches("[a-z]+/[A-Za-z0-9_-]+\\.[a-z]+")) continue;
            try (InputStream in = a.getAssets().open("app/real/" + n)) { m.put(n, Store.read(in, 20L << 20)); }
        }
        return m;
    }

    @JavascriptInterface public void exportPc(String id, String project, String files) {
        run(id, () -> {
            String name = new JSONObject(load(project)).optString("name", "Oyun"), js, css;
            try (InputStream t = a.getAssets().open("template.apk")) { js = Store.entry(t, "assets/app/player.js"); }
            try (InputStream t = a.getAssets().open("template.apk")) { css = Store.entry(t, "assets/app/style.css"); }
            File f = out(name + " PC", ".zip");
            store.pcZip(project, name, js, css, real(files), f);
            return new JSONObject().put("file", f.getName()).put("size", f.length()).toString();
        });
    }

    private String add(String project, String k, String n, InputStream in) throws IOException {
        byte[] d = Store.read(in, 80L << 20);
        if (k.equals("model")) {
            if (d.length < 12 || d[0] != 'g' || d[1] != 'l' || d[2] != 'T' || d[3] != 'F') throw new IOException("Yalnızca .glb modeller açılır");
            if (!n.toLowerCase(Locale.ROOT).endsWith(".glb")) n += ".glb";
        } else if (k.equals("image")) { // telefonu yormasın diye en fazla 1024 piksel
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(d, 0, d.length, o);
            if (o.outWidth <= 0) throw new IOException("Resim açılamadı");
            int max = Math.max(o.outWidth, o.outHeight);
            o.inJustDecodeBounds = false;
            o.inSampleSize = Math.max(1, Integer.highestOneBit(max / 1024));
            Bitmap b = BitmapFactory.decodeByteArray(d, 0, d.length, o);
            if (b == null) throw new IOException("Resim açılamadı");
            float s = 1024f / Math.max(b.getWidth(), b.getHeight());
            if (s < 1) b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * s)), Math.max(1, Math.round(b.getHeight() * s)), true);
            ByteArrayOutputStream q = new ByteArrayOutputStream();
            b.compress(b.hasAlpha() ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 88, q);
            d = q.toByteArray();
            n = n.replaceAll("\\.[^.]*$", "") + (b.hasAlpha() ? ".png" : ".jpg");
        } else if (n.lastIndexOf('.') < 0) n += ".mp3";
        File f = store.free(project, n);
        Store.write(f, d);
        return f.getName();
    }

    private String name(Uri u) {
        try (Cursor c = a.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception ignored) { }
        return "dosya";
    }

    // ---- dışa aktarma
    private File out(String name, String ext) {
        File d = FilesProvider.dir(a);
        File[] old = d.listFiles();
        if (old != null) for (File f : old) if (f.lastModified() < System.currentTimeMillis() - 86400000L) f.delete();
        String s = name.replaceAll("[^\\p{L}\\p{N} _-]", "").trim();
        return new File(d, (s.isEmpty() ? "oyun" : s) + ext);
    }

    @JavascriptInterface public void exportZip(String id, String project) {
        run(id, () -> {
            File f = out(new JSONObject(load(project)).optString("name"), ".f3d.zip");
            store.zip(project, f);
            a.runOnUiThread(() -> a.share(f));
            return "";
        });
    }

    @JavascriptInterface public void buildApk(String id, String project, String name, String icon, String files) {
        run(id, () -> {
            File kd = new File(a.getFilesDir(), "keys");
            if (!Keys.exists(kd)) reply(id, "'p'", "İmza anahtarın oluşturuluyor (yalnızca ilk sefer)");
            Keys k = Keys.load(kd);
            reply(id, "'p'", "Oyun paketleniyor");
            Map<String, byte[]> m = store.gameAssets(project);
            for (Map.Entry<String, byte[]> e : real(files).entrySet()) m.put("assets/app/real/" + e.getKey(), e.getValue());
            if (!icon.isEmpty()) m.put("res/drawable-xxxhdpi-v4/icon.png", Base64.decode(icon, 0));
            File f = out(name, ".apk");
            try (InputStream t = a.getAssets().open("template.apk")) {
                ApkBuilder.build(t, f, new File(a.getCacheDir(), "build"), name, ApkBuilder.packageFor(name, k.shortId()).replace("com.scp.u", "com.f3d.u"), m, k.pk8, k.cert);
            }
            return new JSONObject().put("file", f.getName()).put("size", f.length()).toString();
        });
    }

    private File shared(String n) throws IOException {
        File f = new File(FilesProvider.dir(a), n);
        if (n.contains("/") || n.startsWith(".") || !f.isFile()) throw new IOException("yok");
        return f;
    }

    @JavascriptInterface public void install(String f) { a.runOnUiThread(() -> { try { a.install(shared(f)); } catch (Exception e) { toast("Kurulum açılamadı"); } }); }
    @JavascriptInterface public void share(String f) { a.runOnUiThread(() -> { try { a.share(shared(f)); } catch (Exception e) { toast("Paylaşılamadı"); } }); }
    @JavascriptInterface public void exit() { a.runOnUiThread(() -> a.moveTaskToBack(true)); }
    private void toast(String s) { android.widget.Toast.makeText(a, s, android.widget.Toast.LENGTH_LONG).show(); }
}
