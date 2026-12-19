package com.scp.core;

import android.app.ActionBar;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Menu;
import android.view.MenuItem;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.graphics.Bitmap;
import android.widget.Toast;
import org.json.JSONObject;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebResourceRequest;
import android.webkit.WebViewClient;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * Kodu gösterir/çalıştırır. scp içinden açılınca kodu önbellekteki dosyalardan,
 * scp'nin ürettiği APK'larda ise assets/scp/ klasöründen okur.
 */
public class RunActivity extends Activity {
    public static final String EXTRA_CACHE = "cache";
    public static final String BASE = "https://scp.local/";
    private static final int FILE_REQ = 77;

    private WebView web;
    private String lang, code, stdin;
    private boolean fromCache;
    private ValueCallback<Uri[]> fileCb;
    private int runId;
    private Speech speech;
    private volatile boolean ownPage;
    private String shim;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        fromCache = getIntent().getBooleanExtra(EXTRA_CACHE, false);
        try {
            lang = read("lang").trim();
            code = read("code");
            stdin = read("stdin");
        } catch (IOException e) {
            lang = Engine.HTML;
            code = "<h3>Kod okunamadı: " + Engine.esc(e.getMessage()) + "</h3>";
            stdin = "";
        }
        ActionBar ab = getActionBar();
        if (ab != null && fromCache) {
            ab.setTitle(Engine.isLocal(lang) ? "Önizleme" : "Çıktı");
            ab.setSubtitle(Engine.name(lang));
            ab.setDisplayHomeAsUpEnabled(true);
        }
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        // Güvenlik: sayfa telefondaki dosyalara erişemez, şifresiz (http) içerik karışmaz.
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        // Sesli okuma (speechSynthesis) köprüsü: yalnızca kendi sayfamız kullanabilir, yalnızca konuşma yapar.
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void post(String json) {
                if (!ownPage || json == null || json.length() > 1_000_000) return;
                try {
                    JSONObject j = new JSONObject(json);
                    runOnUiThread(() -> { if (!isFinishing()) speech().handle(j); });
                } catch (Exception ignored) { }
            }
        }, "ScpTts");
        if (b != null && Engine.isLocal(lang)) {
            web.restoreState(b);
            if (web.getUrl() != null) return;
        }
        show();
    }

    private String read(String name) throws IOException {
        InputStream in;
        if (fromCache) {
            File f = new File(new File(getCacheDir(), "run"), name);
            if (!f.exists()) return "";
            in = new FileInputStream(f);
        } else {
            try {
                in = getAssets().open("scp/" + name);
            } catch (IOException e) {
                return "";
            }
        }
        return new String(Engine.readAll(in), "UTF-8");
    }

    private void show() {
        if (Engine.MD.equals(lang) && Engine.markedJs == null) {
            try { Engine.markedJs = new String(Engine.readAll(getAssets().open("marked.js")), "UTF-8"); } catch (IOException ignored) {}
        }
        String html = Engine.localHtml(lang, code);
        if (html != null) {
            if (speech != null) speech.stop();
            web.loadDataWithBaseURL(BASE, withSpeech(html), "text/html", "UTF-8", null);
            return;
        }
        final int id = ++runId;
        web.loadDataWithBaseURL(BASE, Engine.loadingPage(lang), "text/html", "UTF-8", null);
        new Thread(() -> {
            final Engine.Result r = Engine.run(lang, code, stdin);
            runOnUiThread(() -> {
                if (id != runId || isFinishing()) return;
                web.loadDataWithBaseURL(BASE, Engine.resultPage(lang, r), "text/html", "UTF-8", null);
            });
        }).start();
    }

    private Speech speech() {
        if (speech == null) speech = new Speech(this,
                json -> runOnUiThread(() -> { if (web != null && !isFinishing())
                    web.evaluateJavascript("window.__scpTtsEv&&__scpTtsEv(" + json + ")", null); }),
                msg -> runOnUiThread(() -> Toast.makeText(this, msg, Toast.LENGTH_LONG).show()));
        return speech;
    }

    /** speechSynthesis desteğini sayfanın en başına ekler (DOCTYPE'tan sonra). */
    private String withSpeech(String html) {
        if (shim == null) {
            try { shim = new String(Engine.readAll(getAssets().open("scp/tts.js")), "UTF-8"); }
            catch (IOException e) {
                try { shim = new String(Engine.readAll(getAssets().open("tts.js")), "UTF-8"); }
                catch (IOException e2) { shim = ""; }
            }
        }
        if (shim.isEmpty()) return html;
        return Engine.injectHead(html, "<script>" + shim.replace("</", "<\\/") + "</script>");
    }

    /** http/https sayfada kalır; mailto/tel/sms/geo dış uygulamada açılır; diğer şemalar (intent: vb.) engellenir. */
    private class Client extends WebViewClient {
        @Override public void onPageStarted(WebView v, String url, Bitmap fav) {
            ownPage = url != null && url.startsWith(BASE);
            if (speech != null) speech.stop();
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            String sc = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
            if (sc.equals("http") || sc.equals("https") || sc.equals("about") || sc.equals("data") || sc.equals("blob")) return false;
            if (sc.equals("mailto") || sc.equals("tel") || sc.equals("sms") || sc.equals("geo")) {
                try {
                    Intent it = new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE);
                    it.setComponent(null);
                    it.setSelector(null);
                    startActivity(it);
                } catch (Exception ignored) {}
            }
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (fileCb != null) fileCb.onReceiveValue(null);
            fileCb = cb;
            try {
                startActivityForResult(p.createIntent(), FILE_REQ);
            } catch (Exception e) {
                fileCb = null;
                return false;
            }
            return true;
        }
    }

    @Override public boolean onCreateOptionsMenu(Menu m) {
        m.add(0, 1, 0, "Yeniden çalıştır");
        return true;
    }

    @Override public boolean onOptionsItemSelected(MenuItem i) {
        if (i.getItemId() == 1) { show(); return true; }
        if (i.getItemId() == android.R.id.home) { finish(); return true; }
        return super.onOptionsItemSelected(i);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == FILE_REQ && fileCb != null) {
            fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
        }
    }

    @Override protected void onSaveInstanceState(Bundle o) {
        super.onSaveInstanceState(o);
        if (Engine.isLocal(lang)) web.saveState(o);
    }

    @Override public void onBackPressed() {
        if (Engine.isLocal(lang) && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        runId++;
        if (speech != null) speech.shutdown();
        web.destroy();
        super.onDestroy();
    }
}
