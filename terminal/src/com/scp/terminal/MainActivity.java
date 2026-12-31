package com.scp.terminal;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.InputType;
import android.util.Base64;
import android.view.Gravity;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.Toast;

import com.scp.core.RunActivity;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/** Açılır açılmaz terminal. Ekran assets/term/index.html (xterm.js), kabuk ise gerçek bir PTY'de çalışır. */
public class MainActivity extends Activity implements Session.Listener, Ops.Ui {
    private static final String HOST = "term.scp.local";
    private static final int REQ_STORAGE = 1;

    private TermView web;
    private boolean pageReady;
    private SharedPreferences sp;
    private CompletableFuture<Boolean> storage;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("term", 0);
        Ops.start(this);
        createWeb();
    }

    private void createWeb() {
        web = new TermView(this);
        web.setBackgroundColor(0xFF0D1117);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Bridge(), "N");
        web.keys = new TermView.Keys() {
            @Override public void text(String t) { js("T.text(" + JSONObject.quote(t) + ")"); }
            @Override public void key(String n, boolean ctrl, boolean alt, boolean shift) {
                js("T.key(" + JSONObject.quote(n) + "," + ctrl + "," + alt + "," + shift + ")");
            }
        };
        setContentView(web);
        web.requestFocus();
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private void js(String s) {
        if (web != null && pageReady) web.evaluateJavascript(s, null);
    }

    private class Client extends WebViewClient {
        /** Sayfa yalnızca uygulamanın içindeki dosyaları yükleyebilir; internete hiç çıkmaz. */
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String p = String.valueOf(r.getUrl().getPath());
            if (HOST.equals(r.getUrl().getHost()) && p.matches("/[a-z.-]+") && !p.contains("..")) try {
                String mime = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : "text/css";
                return new WebResourceResponse(mime, "utf-8", getAssets().open("term" + p));
            } catch (IOException ignored) {}
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // Bellek azalınca Android ekran sürecini kapatabilir; kabuklar yaşıyor, ekranı yeniden kur.
            pageReady = false;
            for (Session s : TermService.SESSIONS) s.detach(MainActivity.this);
            v.destroy();
            web = null;
            if (!isFinishing()) createWeb();
            return true;
        }
    }

    /** Sayfanın çağırabildiği işlevler. */
    private class Bridge {
        @JavascriptInterface public void ready() {
            runOnUiThread(() -> {
                pageReady = true;
                js("T.font(" + sp.getInt("font", 14) + ")");
                if (TermService.SESSIONS.isEmpty()) newTab(false);
                else for (Session s : TermService.SESSIONS) attach(s);
            });
        }
        @JavascriptInterface public void input(int id, String d) {
            Session s = TermService.find(id);
            if (s != null) s.write(d.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }
        @JavascriptInterface public void resize(int id, int rows, int cols) {
            Session s = TermService.find(id);
            if (s != null) s.resize(rows, cols);
        }
        @JavascriptInterface public void ack(int id, int n) {
            Session s = TermService.find(id);
            if (s != null) s.ack(n);
        }
        @JavascriptInterface public void open() { runOnUiThread(() -> newTab(false)); }
        @JavascriptInterface public void close(int id) { runOnUiThread(() -> askClose(id)); }
        @JavascriptInterface public void font(int px) { sp.edit().putInt("font", px).apply(); }
        @JavascriptInterface public void keyboard() { runOnUiThread(MainActivity.this::showKeyboard); }
        @JavascriptInterface public void paste() { runOnUiThread(MainActivity.this::paste); }
        @JavascriptInterface public void menu() { runOnUiThread(MainActivity.this::menu); }
        @JavascriptInterface public void copy(String t) {
            runOnUiThread(() -> {
                getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("terminal", t));
                toast("Kopyalandı");
            });
        }
    }

    // ------------------------------------------------------------ sekmeler

    private void newTab(boolean android) {
        try {
            attach(TermService.open(this, android ? Env.androidShell() : Env.shell(this)));
        } catch (Exception e) {
            new AlertDialog.Builder(this).setTitle("Terminal açılamadı").setMessage(String.valueOf(e)).setPositiveButton("Tamam", null).show();
        }
    }

    private void attach(Session s) {
        synchronized (s) { // geçmiş ile yeni çıktı arasına bir şey kaçmasın
            synchronized (pending) { pending.remove(s); } // geçmişte zaten var
            byte[] old = s.attach(this);
            js("T.add(" + s.id + ",'" + b64(old) + "')");
            Integer x = s.exitCode();
            if (x != null) js("T.exit(" + s.id + "," + x + ")");
        }
    }

    private void askClose(int id) {
        Session s = TermService.find(id);
        if (s != null && s.exitCode() == null) {
            new AlertDialog.Builder(this).setMessage("Sekme kapatılsın mı? İçinde çalışan programlar durur.")
                    .setPositiveButton("Kapat", (d, w) -> closeTab(id)).setNegativeButton("Vazgeç", null).show();
        } else closeTab(id);
    }

    private void closeTab(int id) {
        Session s = TermService.find(id);
        if (s != null) TermService.close(this, s);
        js("T.remove(" + id + ")");
        if (TermService.SESSIONS.isEmpty()) finish();
    }

    private static String b64(byte[] d) { return Base64.encodeToString(d, Base64.NO_WRAP); }

    /** PTY çıktıyı satır satır verir; ekrana kare başına bir kez toplu gönderilir. */
    private final Map<Session, ByteArrayOutputStream> pending = new HashMap<>();
    private final Handler ui = new Handler(Looper.getMainLooper());

    @Override public void output(Session s, byte[] d) {
        synchronized (pending) {
            ByteArrayOutputStream o = pending.get(s);
            if (o == null) {
                pending.put(s, o = new ByteArrayOutputStream());
                ui.postDelayed(() -> flush(s), 8);
            }
            o.write(d, 0, d.length);
        }
    }

    private void flush(Session s) {
        ByteArrayOutputStream o;
        synchronized (pending) { o = pending.remove(s); }
        if (o != null) js("T.out(" + s.id + ",'" + b64(o.toByteArray()) + "')");
    }

    @Override public void exited(Session s, int code) {
        ui.post(() -> {
            flush(s);
            js("T.exit(" + s.id + "," + code + ")");
        });
    }

    // ------------------------------------------------------------ pano, klavye, menü

    private void showKeyboard() {
        web.requestFocus();
        getSystemService(InputMethodManager.class).showSoftInput(web, 0);
    }

    private void paste() {
        ClipData c = getSystemService(ClipboardManager.class).getPrimaryClip();
        CharSequence t = c == null || c.getItemCount() == 0 ? null : c.getItemAt(0).coerceToText(this);
        if (t == null || t.length() == 0) { toast("Pano boş. Önce bir komut kopyala."); return; }
        js("T.paste(" + JSONObject.quote(t.toString()) + ")");
    }

    private void menu() {
        boolean u = Rootfs.installed(this);
        String[] it = {"Yeni sekme", "Yeni Android kabuğu sekmesi", "Yazıyı büyüt", "Yazıyı küçült",
                u ? "Ubuntu kurulu ✓" : "Ubuntu kur (apt, python, gcc…)", "Komut listesi (yardim)"};
        new AlertDialog.Builder(this).setItems(it, (d, i) -> {
            if (i == 0) newTab(false);
            else if (i == 1) newTab(true);
            else if (i == 2 || i == 3) js("T.zoom(" + (i == 2 ? 1 : -1) + ")");
            else if (i == 4) { if (!u) js("T.type('linux-kur\\r')"); }
            else js("T.type('yardim\\r')");
        }).show();
    }

    // ------------------------------------------------------------ komutların istediği ekran işleri (Ops)

    @Override public void view(String lang, String code) throws IOException {
        File d = new File(getCacheDir(), "run");
        d.mkdirs();
        String[][] f = {{"lang", lang}, {"code", code}, {"stdin", ""}};
        for (String[] x : f) try (FileOutputStream o = new FileOutputStream(new File(d, x[0]))) { o.write(x[1].getBytes("UTF-8")); }
        runOnUiThread(() -> startActivity(new Intent(this, RunActivity.class).putExtra(RunActivity.EXTRA_CACHE, true)));
    }

    @Override public void share(File f) {
        runOnUiThread(() -> {
            Uri u = ShareProvider.uri(f);
            String m = getContentResolver().getType(u);
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType(m == null ? "application/octet-stream" : m)
                    .putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Paylaş"));
        });
    }

    @Override public void install(File apk) {
        runOnUiThread(() -> {
            if (!getPackageManager().canRequestPackageInstalls()) {
                // İzin verilince Android uygulamayı yeniden başlatabilir; bekleyen kurulum diske yazılır
                sp.edit().putString("install", apk.getPath()).putLong("installAt", System.currentTimeMillis()).commit();
                toast("Terminal scp'ye 'bilinmeyen uygulamaları yükleme' izni ver, sonra geri dön");
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                return;
            }
            startActivity(new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(ShareProvider.uri(apk), "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        });
    }

    @Override public boolean storage() throws Exception {
        if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED) return true;
        CompletableFuture<Boolean> f = new CompletableFuture<>();
        runOnUiThread(() -> {
            if (storage != null) storage.complete(false);
            storage = f;
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE, Manifest.permission.READ_EXTERNAL_STORAGE}, REQ_STORAGE);
        });
        return f.get();
    }

    @Override public void onRequestPermissionsResult(int req, String[] p, int[] g) {
        if (req != REQ_STORAGE || storage == null) return;
        storage.complete(g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED);
        storage = null;
    }

    @Override public String edit(String name, String text) throws Exception {
        CompletableFuture<String> f = new CompletableFuture<>();
        runOnUiThread(() -> {
            EditText e = new EditText(this);
            e.setTypeface(Typeface.MONOSPACE);
            e.setTextSize(13);
            e.setGravity(Gravity.TOP);
            e.setHint("Kodu buraya yapıştır…");
            e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
            e.setMinLines(12);
            int pad = (int) (16 * getResources().getDisplayMetrics().density);
            e.setPadding(pad, pad / 2, pad, pad / 2);
            e.setText(text);
            AlertDialog d = new AlertDialog.Builder(this).setTitle(name).setView(e).setCancelable(false)
                    .setPositiveButton("Kaydet", (x, w) -> f.complete(e.getText().toString()))
                    .setNegativeButton("Vazgeç", (x, w) -> f.complete(null)).create();
            d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
            d.show();
            d.getWindow().setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT);
        });
        return f.get();
    }

    // ------------------------------------------------------------ yaşam döngüsü

    @Override protected void onStart() {
        super.onStart();
        Ops.ui = this;
    }

    @Override protected void onResume() {
        super.onResume();
        String p = sp.getString("install", null);
        if (p == null || !getPackageManager().canRequestPackageInstalls()) return;
        boolean fresh = System.currentTimeMillis() - sp.getLong("installAt", 0) < 10 * 60_000;
        sp.edit().remove("install").apply();
        if (fresh && new File(p).exists()) install(new File(p));
    }

    @Override public void onBackPressed() {
        if (!pageReady) { moveTaskToBack(true); return; }
        web.evaluateJavascript("T.back()", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override protected void onDestroy() {
        for (Session s : TermService.SESSIONS) s.detach(this);
        if (Ops.ui == this) Ops.ui = null;
        if (storage != null) storage.complete(false);
        if (web != null) web.destroy();
        web = null;
        super.onDestroy();
    }

    private void toast(String s) { Toast.makeText((Context) this, s, Toast.LENGTH_LONG).show(); }
}
