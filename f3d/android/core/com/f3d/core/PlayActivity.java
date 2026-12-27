package com.f3d.core;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.JavascriptInterface;

/** F3D ile yapılıp dışa aktarılan oyunların tek ekranı. */
public class PlayActivity extends Activity {
    private Shell shell;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        shell = new Shell(this, p -> getAssets().open(p.startsWith("game/") ? p : "app/" + p), new Object() {
            @JavascriptInterface public void vibrate(int ms) { Shell.vibrate(PlayActivity.this, ms); }
            @JavascriptInterface public void exit() { runOnUiThread(PlayActivity.this::finish); }
        });
    }
    @Override protected void onPause() { shell.pause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); shell.resume(); }
    @Override protected void onDestroy() { shell.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { shell.back(); }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) shell.immersive(); }
}
