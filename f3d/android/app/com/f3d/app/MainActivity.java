package com.f3d.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;

import com.f3d.core.Shell;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;

/** F3D editörü. Arayüz ve oyun motoru web/ klasöründe, telefon işleri Bridge sınıfında. */
public class MainActivity extends Activity {
    Shell shell;
    private Bridge bridge;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        bridge = new Bridge(this);
        shell = new Shell(this, p -> {
            if (!p.startsWith("p/")) return getAssets().open("app/" + p);
            String[] q = p.split("/");
            if (q.length != 3) throw new IOException("yol");
            return new FileInputStream(bridge.store.asset(q[1], q[2]));
        }, bridge);
        if (b == null) opened(getIntent());
    }

    private void opened(Intent i) { if (i != null && Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) bridge.view(i.getData()); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); opened(i); }

    @Override protected void onActivityResult(int req, int res, Intent d) { bridge.onResult(req, res == RESULT_OK && d != null ? d.getData() : null); }
    @Override protected void onPause() { shell.pause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); shell.resume(); }
    @Override protected void onDestroy() { shell.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { shell.back(); }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) shell.immersive(); }

    void install(File f) {
        if (!getPackageManager().canRequestPackageInstalls()) {
            android.widget.Toast.makeText(this, "F3D için kurulum iznini aç, sonra tekrar Kur'a bas", android.widget.Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
            return;
        }
        startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(FilesProvider.uri(f), "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    void share(File f) {
        Uri u = FilesProvider.uri(f);
        Intent i = new Intent(Intent.ACTION_SEND).setType(f.getName().endsWith(".apk") ? "application/vnd.android.package-archive" : "application/zip")
                .putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(android.content.ClipData.newRawUri("", u));
        startActivity(Intent.createChooser(i, f.getName()));
    }
}
