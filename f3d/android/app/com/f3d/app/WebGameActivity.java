package com.f3d.app;

import android.app.Activity;
import android.os.Bundle;

import com.f3d.core.Shell;

import java.io.File;
import java.io.FileInputStream;

/** ZIP'ten açılan web oyunları (HTML5, Godot Web). Kendi adresinde, F3D köprüsü olmadan çalışır: projelere ulaşamaz. */
public class WebGameActivity extends Activity {
    private Shell shell;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        final String id = String.valueOf(getIntent().getStringExtra("id"));
        final Store store = new Store(new File(getFilesDir(), "projects"));
        if (!id.matches("[a-zA-Z0-9]{1,40}")) { finish(); return; }
        shell = new Shell(this, p -> new FileInputStream(store.web(id, p)), null, id.toLowerCase(java.util.Locale.ROOT) + ".web.f3d.local");
    }
    @Override protected void onPause() { if (shell != null) shell.pause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (shell != null) shell.resume(); }
    @Override protected void onDestroy() { if (shell != null) shell.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { new android.app.AlertDialog.Builder(this).setMessage("Oyundan çıkılsın mı?").setPositiveButton("Çık", (d, w) -> finish()).setNegativeButton("Devam", null).show(); }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f && shell != null) shell.immersive(); }
}
