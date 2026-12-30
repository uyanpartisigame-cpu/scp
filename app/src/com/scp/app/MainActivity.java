package com.scp.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Toast;

import com.scp.core.Engine;
import com.scp.core.Speech;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

/**
 * scp: arayüz assets/scp.html (https://scp.local/ adresinden uygulamanın içinden sunulur).
 * Paketleme (APK / EXE / Linux), kurulum ve imza anahtarı burada, Android tarafında yapılır.
 * Sayfa ile uygulama yalnızca özel bir mesaj kanalıyla konuşur; önizlemedeki kod bu kanala erişemez.
 */
public class MainActivity extends Activity {
    private static final String HOST = "scp.local";
    private static final String HOME = "https://" + HOST + "/scp.html";
    private static final int REQ_FILE = 1, REQ_SAVE_TEXT = 2, REQ_SAVE_OUT = 3, REQ_KEY_SAVE = 4, REQ_KEY_OPEN = 5;
    private static final int MAX_TEXT = 5 << 20;

    private WebView web;
    private WebMessagePort port; // tutulmazsa kanal kapanabilir
    private ValueCallback<Uri[]> fileCb;
    private String pendingText;
    private byte[] pendingKeyBackup;
    private String incomingText;
    private File lastOut;
    private Speech speech;
    private String lastOutMime;
    private SharedPreferences sp;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("scp", 0);
        web = new WebView(this);
        web.setBackgroundColor(0xFF0D1117);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        incomingText = incoming(getIntent());
        if (b != null) web.restoreState(b);
        if (web.getUrl() == null) web.loadUrl(HOME);
    }

    // ------------------------------------------------------------ sayfayı uygulamanın içinden sun

    private class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!HOST.equals(u.getHost())) return null; // diğer adresler normal internetten
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-store");
            h.put("X-Content-Type-Options", "nosniff");
            String path = u.getPath();
            if ("/".equals(path) || "/scp.html".equals(path) || "/motor.html".equals(path)) {
                try {
                    return new WebResourceResponse("text/html", "utf-8", 200, "OK", h,
                            getAssets().open("/motor.html".equals(path) ? "motor.html" : "scp.html")); // motor: oyun motoru
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 500, "Error", h, null);
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, null);
        }

        /** scp.local içinde kal; diğer http(s) bağlantıları tarayıcıda aç; tehlikeli şemaları engelle. */
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            String sc = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
            if (HOST.equals(u.getHost()) || sc.equals("blob") || sc.equals("about") || sc.equals("data")) return false;
            if (sc.equals("http") || sc.equals("https") || sc.equals("mailto") || sc.equals("tel")) {
                try {
                    Intent it = new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE);
                    it.setComponent(null);
                    it.setSelector(null);
                    startActivity(it);
                } catch (Exception ignored) {}
            }
            return true;
        }

        @Override public void onPageFinished(WebView v, String url) {
            if (url == null || !url.startsWith("https://" + HOST + "/")) return;
            openBridge();
            if (incomingText != null && !url.contains("/motor.html")) {
                setCode(incomingText);
                incomingText = null;
            }
        }
    }

    private void openBridge() {
        if (port != null) try { port.close(); } catch (Exception ignored) {} // önceki sayfanın kanalı
        WebMessagePort[] ch = web.createWebMessageChannel();
        port = ch[0];
        port.setWebMessageCallback(new Callback());
        web.postWebMessage(new WebMessage("scp-init", new WebMessagePort[]{ch[1]}), Uri.parse("https://" + HOST));
        try {
            JSONObject info = new JSONObject().put("type", "info").put("fingerprint", selfFingerprint())
                    .put("version", getPackageManager().getPackageInfo(getPackageName(), 0).versionName);
            port.postMessage(new WebMessage(info.toString()));
        } catch (Exception ignored) {}
    }

    private class Callback extends WebMessagePort.WebMessageCallback {
        @Override public void onMessage(WebMessagePort p, WebMessage m) {
            try {
                handle(new JSONObject(m.getData()));
            } catch (Exception e) {
                toast("Hata: " + e.getMessage());
            }
        }
    }

    private void handle(JSONObject j) throws Exception {
        switch (j.optString("type")) {
            case "save": {
                String content = j.optString("content");
                if (content.length() > 20 * 1024 * 1024) { toast("Dosya çok büyük"); return; }
                pendingText = content;
                createDocument(cleanName(j.optString("name", "dosya.txt")), cleanMime(j.optString("mime")), REQ_SAVE_TEXT);
                break;
            }
            case "build":
                build(j);
                break;
            case "keys":
                keyDialog();
                break;
            case "tts": {
                JSONObject m = j.optJSONObject("m");
                if (m != null) speech().handle(m);
                break;
            }
        }
    }

    /** Sesli okuma: önizlemedeki speechSynthesis isteklerini Android TTS'e iletir. */
    private Speech speech() {
        if (speech == null) speech = new Speech(this,
                json -> runOnUiThread(() -> { if (web != null && !isFinishing())
                    web.evaluateJavascript("window.scpTtsTo&&scpTtsTo(" + json + ")", null); }),
                msg -> runOnUiThread(() -> toast(msg)));
        return speech;
    }

    private void setCode(String t) {
        web.evaluateJavascript("window.scpSetCode&&scpSetCode(" + JSONObject.quote(t) + ")", null);
    }

    // ------------------------------------------------------------ paketleme (APK / EXE / Linux)

    private void build(JSONObject j) {
        final String target = j.optString("target");
        final String name = cleanLabel(j.optString("name"));
        final String lang = j.optString("lang"), langName = j.optString("langName");
        final String code = j.optString("code"), stdin = j.optString("stdin");
        final String html = j.optString("html").isEmpty() ? null : j.optString("html");
        if (code.length() > MAX_TEXT) { toast("Kod çok büyük"); return; }
        final boolean apk = "apk".equals(target);
        final int t;
        if (apk) t = -1;
        else {
            try { t = Integer.parseInt(target); } catch (NumberFormatException e) { return; }
            if (t < 0 || t >= NativeBuilder.TARGETS.length) return;
        }
        final AlertDialog wait = new AlertDialog.Builder(this).setTitle("Oluşturuluyor…")
                .setMessage(name + " paketleniyor" + (apk ? " ve imzalanıyor" : "")).setCancelable(false).show();
        new Thread(() -> {
            try {
                String base = name.replaceAll("[^\\p{L}\\p{N}._-]+", "_");
                File out;
                String info;
                if (apk) {
                    Keys keys = Keys.load(new File(getFilesDir(), "sign"));
                    Map<String, byte[]> assets = new HashMap<>();
                    // Yerel diller tam HTML olarak gömülür; uygulama internetsiz çalışır.
                    assets.put("assets/scp/lang", (html != null ? Engine.HTML : lang).getBytes("UTF-8"));
                    assets.put("assets/scp/code", (html != null ? html : code).getBytes("UTF-8"));
                    assets.put("assets/scp/stdin", stdin.getBytes("UTF-8"));
                    out = new File(FilesProvider.dir(this), base + ".apk");
                    String pkg = ApkBuilder.packageFor(name, keys.shortId());
                    try (InputStream tpl = getAssets().open("template.apk")) {
                        ApkBuilder.build(tpl, out, new File(getCacheDir(), "apktmp"), name, pkg, assets, keys.pk8, keys.cert);
                    }
                    info = "Paket: " + pkg;
                    lastOutMime = "application/vnd.android.package-archive";
                } else {
                    String[] tg = NativeBuilder.TARGETS[t];
                    out = new File(FilesProvider.dir(this), base + (tg[2].isEmpty() ? "-" + tg[0].substring(tg[0].indexOf('-') + 1) : tg[2]));
                    try (InputStream stub = getAssets().open(tg[0])) {
                        NativeBuilder.build(stub, out, name, lang, langName, code, stdin, html);
                    }
                    info = tg[1] + (html != null ? "\nAçılınca Edge/Chrome'da uygulama penceresi olarak açılır."
                            : "\nAçılınca kodu çevrimiçi çalıştırıp çıktıyı konsolda gösterir (internet gerekir).")
                            + (t == 0 ? "\n\nWindows ilk açılışta \"Windows kişisel bilgisayarınızı korudu\" diyebilir: Ek bilgi → Yine de çalıştır."
                            : "\n\nLinux'ta çalıştırmadan önce: chmod +x " + out.getName());
                    lastOutMime = "application/octet-stream";
                }
                final File f = out;
                final String inf = info;
                runOnUiThread(() -> { wait.dismiss(); ready(f, apk, inf); });
            } catch (Throwable ex) {
                runOnUiThread(() -> {
                    wait.dismiss();
                    new AlertDialog.Builder(this).setTitle("Oluşturulamadı")
                            .setMessage(String.valueOf(ex)).setPositiveButton("Tamam", null).show();
                });
            }
        }).start();
    }

    private void ready(File f, boolean apk, String info) {
        lastOut = f;
        AlertDialog.Builder b = new AlertDialog.Builder(this).setTitle("✅ Hazır")
                .setMessage(f.getName() + "  (" + (f.length() / 1024) + " KB)\n" + info)
                .setNeutralButton("Kaydet", (d, w) -> createDocument(f.getName(), lastOutMime, REQ_SAVE_OUT))
                .setNegativeButton("Paylaş", (d, w) -> {
                    Intent it = new Intent(Intent.ACTION_SEND).setType(lastOutMime)
                            .putExtra(Intent.EXTRA_STREAM, FilesProvider.uri(f))
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(it, "Paylaş"));
                });
        if (apk) b.setPositiveButton("Kur", (d, w) -> install(f));
        else b.setPositiveButton("Tamam", null);
        b.show();
    }

    private void install(File apk) {
        if (!getPackageManager().canRequestPackageInstalls()) {
            toast("scp'ye 'bilinmeyen uygulamaları yükleme' izni ver, sonra geri dön");
            sp.edit().putBoolean("pendingInstall", true).apply();
            startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
            return;
        }
        startActivity(new Intent(Intent.ACTION_VIEW)
                .setDataAndType(FilesProvider.uri(apk), "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    @Override protected void onResume() {
        super.onResume();
        // İzin ayarından dönünce kurulumu sürdür
        if (lastOut != null && lastOut.getName().endsWith(".apk") && lastOut.exists()
                && sp.getBoolean("pendingInstall", false) && getPackageManager().canRequestPackageInstalls()) {
            sp.edit().putBoolean("pendingInstall", false).apply();
            install(lastOut);
        }
    }

    // ------------------------------------------------------------ imza anahtarı

    private File keyDir() { return new File(getFilesDir(), "sign"); }

    private void keyDialog() {
        String msg;
        boolean has = Keys.exists(keyDir());
        try {
            msg = has ? "Bu telefonun APK imza anahtarı (parmak izi):\n" + Keys.load(keyDir()).fingerprint()
                    : "Henüz anahtar yok. İlk APK'yı yaptığında otomatik oluşturulur.";
        } catch (Exception e) {
            msg = "Anahtar okunamadı: " + e.getMessage();
        }
        msg += "\n\nAnahtar sadece bu telefonda durur, hiçbir yere gönderilmez. scp'yi silersen ya da telefonu "
                + "değiştirirsen yaptığın uygulamaları güncelleyebilmek için anahtarı parolalı yedekle.";
        AlertDialog.Builder b = new AlertDialog.Builder(this).setTitle("🔑 İmza anahtarım").setMessage(msg)
                .setNegativeButton("Geri yükle", (d, w) -> {
                    Intent it = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    it.addCategory(Intent.CATEGORY_OPENABLE);
                    it.setType("*/*");
                    startActivityForResult(it, REQ_KEY_OPEN);
                })
                .setNeutralButton("Kapat", null);
        if (has) b.setPositiveButton("Yedekle", (d, w) -> askPassword(true, pw -> {
            try {
                pendingKeyBackup = Keys.load(keyDir()).exportEncrypted(pw);
                Arrays.fill(pw, '\0');
                createDocument("scp-anahtar.scpkey", "application/octet-stream", REQ_KEY_SAVE);
            } catch (Exception e) {
                toast("Yedeklenemedi: " + e.getMessage());
            }
        }));
        b.show();
    }

    private interface PwCb { void got(char[] pw); }

    private void askPassword(boolean confirm, PwCb cb) {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        int p = (int) (20 * getResources().getDisplayMetrics().density);
        l.setPadding(p, p / 2, p, 0);
        EditText a = new EditText(this), c = new EditText(this);
        int t = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD;
        a.setInputType(t);
        c.setInputType(t);
        a.setHint("Parola (en az 8 karakter)");
        c.setHint("Parola (tekrar)");
        l.addView(a);
        if (confirm) l.addView(c);
        new AlertDialog.Builder(this).setTitle(confirm ? "Yedek parolası" : "Yedeğin parolası").setView(l)
                .setPositiveButton("Tamam", (d, w) -> {
                    String s = a.getText().toString();
                    if (confirm && s.length() < 8) { toast("Parola en az 8 karakter olmalı"); return; }
                    if (confirm && !s.equals(c.getText().toString())) { toast("Parolalar aynı değil"); return; }
                    cb.got(s.toCharArray());
                })
                .setNegativeButton("İptal", null).show();
    }

    private void restoreKey(Uri u) {
        askPassword(false, pw -> {
            final AlertDialog wait = new AlertDialog.Builder(this).setMessage("Çözülüyor…").setCancelable(false).show();
            new Thread(() -> {
                String m;
                try (InputStream in = getContentResolver().openInputStream(u)) {
                    m = "Anahtar geri yüklendi:\n" + Keys.importEncrypted(keyDir(), in, pw).fingerprint();
                } catch (Exception e) {
                    m = "Geri yüklenemedi: " + e.getMessage();
                } finally {
                    Arrays.fill(pw, '\0');
                }
                final String msg = m;
                runOnUiThread(() -> {
                    wait.dismiss();
                    new AlertDialog.Builder(this).setMessage(msg).setPositiveButton("Tamam", null).show();
                });
            }).start();
        });
    }

    @SuppressWarnings("deprecation")
    private String selfFingerprint() {
        try {
            Signature[] sigs;
            if (Build.VERSION.SDK_INT >= 28) {
                PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                sigs = pi.signingInfo.getApkContentsSigners();
            } else {
                sigs = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES).signatures;
            }
            byte[] h = MessageDigest.getInstance("SHA-256").digest(sigs[0].toByteArray());
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < h.length; i++) b.append(i == 0 ? "" : ":").append(String.format("%02X", h[i]));
            return b.toString();
        } catch (Exception e) {
            return "?";
        }
    }

    // ------------------------------------------------------------ dosyalar

    private class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (fileCb != null) fileCb.onReceiveValue(null);
            fileCb = cb;
            try {
                startActivityForResult(p.createIntent(), REQ_FILE);
            } catch (Exception e) {
                fileCb = null;
                return false;
            }
            return true;
        }
    }

    private void createDocument(String name, String mime, int req) {
        Intent it = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        it.addCategory(Intent.CATEGORY_OPENABLE);
        it.setType(mime);
        it.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(it, req);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILE) {
            if (fileCb != null) fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
            return;
        }
        Uri u = res == RESULT_OK && data != null ? data.getData() : null;
        if (u == null) {
            if (req == REQ_SAVE_TEXT) pendingText = null;
            if (req == REQ_KEY_SAVE) pendingKeyBackup = null;
            return;
        }
        try {
            if (req == REQ_KEY_OPEN) {
                restoreKey(u);
            } else if (req == REQ_SAVE_TEXT && pendingText != null) {
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(pendingText.getBytes("UTF-8")); }
                pendingText = null;
                toast("Kaydedildi");
            } else if (req == REQ_KEY_SAVE && pendingKeyBackup != null) {
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(pendingKeyBackup); }
                pendingKeyBackup = null;
                toast("Anahtar yedeklendi. Parolayı unutma!");
            } else if (req == REQ_SAVE_OUT && lastOut != null) {
                try (OutputStream o = getContentResolver().openOutputStream(u); InputStream in = new FileInputStream(lastOut)) {
                    byte[] b = new byte[65536];
                    int n;
                    while ((n = in.read(b)) > 0) o.write(b, 0, n);
                }
                toast("Kaydedildi");
            }
        } catch (Exception e) {
            toast("Hata: " + e.getMessage());
        }
    }

    /** Paylaş → scp (metin) ya da bir metin dosyasını scp ile aç. */
    private String incoming(Intent i) {
        if (i == null) return null;
        try {
            if (Intent.ACTION_SEND.equals(i.getAction())) {
                String t = i.getStringExtra(Intent.EXTRA_TEXT);
                if (t != null) return t.length() > MAX_TEXT ? t.substring(0, MAX_TEXT) : t;
                Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) return new String(Engine.readAll(getContentResolver().openInputStream(u), MAX_TEXT), "UTF-8");
            } else if (Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) {
                return new String(Engine.readAll(getContentResolver().openInputStream(i.getData()), MAX_TEXT), "UTF-8");
            }
        } catch (Exception e) {
            toast("Dosya okunamadı: " + e.getMessage());
        }
        return null;
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String t = incoming(i);
        if (t == null) return;
        if (web.getUrl() != null && web.getUrl().contains("/motor.html")) { // motor açıkken gelen kod: ana ekranda göster
            incomingText = t;
            web.loadUrl(HOME);
        } else setCode(t);
    }

    // ------------------------------------------------------------ yardımcılar

    private static String cleanName(String n) {
        n = n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_");
        return n.isEmpty() ? "dosya.txt" : n.length() > 100 ? n.substring(0, 100) : n;
    }

    private static String cleanLabel(String n) {
        n = n.replaceAll("\\p{Cntrl}", "").trim();
        if (n.isEmpty()) n = "Uygulamam";
        return n.length() > 50 ? n.substring(0, 50) : n;
    }

    private static String cleanMime(String m) {
        return m != null && m.matches("[a-z]+/[a-z0-9.+-]+") ? m : "text/plain";
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); // önizleme/çıktı ekranını kapatır
        else super.onBackPressed();
    }

    @Override protected void onSaveInstanceState(Bundle o) {
        super.onSaveInstanceState(o);
        web.saveState(o);
    }

    @Override protected void onDestroy() {
        if (port != null) port.close();
        if (speech != null) speech.shutdown();
        web.destroy();
        super.onDestroy();
    }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }
}
