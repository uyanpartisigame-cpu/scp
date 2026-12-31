package com.f3d.core;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Tam ekran WebView: dosyaları yalnızca uygulamanın içinden verir, internete hiç çıkmaz. */
public class Shell {
    public static final String HOST = "f3d.local";

    public interface Files { InputStream open(String path) throws IOException; }

    public final WebView web;
    private final Activity act;
    private final Runnable stop;
    private boolean dead;
    private static long lastCrash;

    public Shell(Activity a, final Files files, Object bridge) { this(a, files, bridge, HOST); }

    /** host: her web oyunu kendi adresinde açılır, kayıtları birbirine ve F3D'ye karışmaz. bridge null ise telefon köprüsü yoktur. */
    @SuppressLint("SetJavaScriptEnabled")
    public Shell(Activity a, final Files files, Object bridge, final String host) {
        final String origin = "https://" + host + "/";
        act = a;
        Window w = a.getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = w.getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(p);
        }
        web = new WebView(a);
        stop = web::onPause;
        web.setBackgroundColor(Color.rgb(20, 26, 38));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(files, r, host); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { String u = r.getUrl().toString(); return bridge != null ? !u.equals(origin) : !u.startsWith(origin); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { crashed(); return true; }
        });
        if (bridge != null) web.addJavascriptInterface(bridge, "F3DHost");
        FrameLayout root = new FrameLayout(a);
        root.setBackgroundColor(Color.rgb(20, 26, 38));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, in) -> { // klavye açılınca içerik yukarıda kalsın
                v.setPadding(0, 0, 0, in.getInsets(WindowInsets.Type.ime()).bottom);
                return in;
            });
        }
        a.setContentView(root);
        immersive();
        web.loadUrl(origin);
    }

    public void immersive() {
        Window w = act.getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    public void js(String code) { if (!dead) web.evaluateJavascript(code, null); }

    /** Çizim süreci çökerse bir kez yeniden açar; hemen yine çökerse döngüye girmeden ne yapılacağını söyler. */
    private void crashed() {
        dead = true;
        long now = android.os.SystemClock.elapsedRealtime();
        boolean again = lastCrash != 0 && now - lastCrash < 120000;
        lastCrash = now;
        if (!again) { act.recreate(); return; }
        android.widget.TextView t = new android.widget.TextView(act);
        t.setText("Görüntü motoru açılamadı.\n\nPlay Store'dan \"Android System WebView\" ve \"Chrome\" uygulamalarını güncelle, sonra yeniden aç. Oyunun çok büyükse grafik kalitesini düşür.");
        t.setTextColor(Color.WHITE);
        t.setTextSize(17);
        t.setGravity(android.view.Gravity.CENTER);
        t.setPadding(60, 40, 60, 40);
        FrameLayout root = (FrameLayout) web.getParent();
        root.removeView(web);
        root.addView(t, new FrameLayout.LayoutParams(-1, -1));
    }

    public void pause() { js("window.f3dPause&&f3dPause()"); web.postDelayed(stop, 60); }
    public void resume() { web.removeCallbacks(stop); if (dead) return; web.onResume(); js("window.f3dResume&&f3dResume()"); immersive(); }

    public void back() {
        if (dead) { act.finish(); return; }
        web.evaluateJavascript("!!(window.f3dBack&&f3dBack())", r -> { if (!"true".equals(r)) act.moveTaskToBack(true); });
    }

    public void destroy() {
        web.removeCallbacks(stop);
        dead = true;
        if (web.getParent() != null) ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
    }

    private static WebResourceResponse serve(Files files, WebResourceRequest r, String host) {
        String path = r.getUrl().getPath();
        Map<String, String> h = new HashMap<>();
        if (host.equals(r.getUrl().getHost()) && path != null && !path.contains("..")) {
            if (path.endsWith("/")) path += "index.html";
            try (InputStream in = files.open(path.substring(1))) {
                byte[] d = readAll(in);
                h.put("Cache-Control", "no-store");
                if (!host.equals(HOST)) { // Godot gibi motorların çok çekirdekli web oyunları bunu ister
                    h.put("Cross-Origin-Opener-Policy", "same-origin");
                    h.put("Cross-Origin-Embedder-Policy", "require-corp");
                }
                h.put("Accept-Ranges", "bytes");
                String range = null;
                for (Map.Entry<String, String> e : r.getRequestHeaders().entrySet()) if (e.getKey().equalsIgnoreCase("Range")) range = e.getValue();
                if (range != null && range.startsWith("bytes=")) { // ses dosyaları parça parça istenir
                    String[] q = range.substring(6).split("-", 2);
                    int from = q[0].isEmpty() ? Math.max(0, d.length - Integer.parseInt(q[1])) : Integer.parseInt(q[0]);
                    int to = q.length < 2 || q[1].isEmpty() || q[0].isEmpty() ? d.length - 1 : Math.min(d.length - 1, Integer.parseInt(q[1]));
                    if (from <= to) {
                        h.put("Content-Range", "bytes " + from + "-" + to + "/" + d.length);
                        h.put("Content-Length", String.valueOf(to - from + 1));
                        return new WebResourceResponse(mime(path), null, 206, "Partial Content", h, new ByteArrayInputStream(d, from, to - from + 1));
                    }
                }
                h.put("Content-Length", String.valueOf(d.length));
                String m = mime(path);
                return new WebResourceResponse(m, m.startsWith("text") || m.contains("json") ? "utf-8" : null, 200, "OK", h, new ByteArrayInputStream(d));
            } catch (IOException | NumberFormatException ignored) { }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }

    public static String mime(String p) {
        switch (p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "html": case "htm": return "text/html";
            case "wasm": return "application/wasm";
            case "svg": return "image/svg+xml";
            case "gif": return "image/gif";
            case "mp4": return "video/mp4";
            case "webm": return "video/webm";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "mp3": return "audio/mpeg";
            case "ogg": case "oga": case "opus": return "audio/ogg";
            case "wav": return "audio/wav";
            case "m4a": case "aac": return "audio/mp4";
            case "glb": return "model/gltf-binary";
            default: return "application/octet-stream";
        }
    }

    public static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(Math.max(1024, in.available()));
        byte[] b = new byte[65536];
        int n;
        while ((n = in.read(b)) > 0) o.write(b, 0, n);
        return o.toByteArray();
    }

    @SuppressWarnings("deprecation")
    public static void vibrate(Context c, int ms) {
        android.os.Vibrator v = (android.os.Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || ms <= 0) return;
        ms = Math.min(ms, 1000);
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(android.os.VibrationEffect.createOneShot(ms, android.os.VibrationEffect.DEFAULT_AMPLITUDE));
        else v.vibrate(ms);
    }
}
