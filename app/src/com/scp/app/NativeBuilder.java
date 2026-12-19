package com.scp.app;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/**
 * Windows .exe / Linux programı üretir: hazır masaüstü çalıştırıcısının (Go) sonuna
 * kodu JSON olarak ekler. Çalıştırıcı açılınca kendi dosyasının sonundaki kodu okur.
 */
public final class NativeBuilder {
    private NativeBuilder() {}

    /** {asset adı, görünen ad, dosya uzantısı} */
    public static final String[][] TARGETS = {
            {"stub/windows-amd64.exe", "Windows (.exe)", ".exe"},
            {"stub/linux-amd64", "Linux (x64)", ""},
            {"stub/linux-arm64", "Linux (ARM64 / Raspberry Pi)", ""},
    };

    public static void build(InputStream stub, File out, String name, String lang, String langName,
                             String code, String stdin, String html) throws Exception {
        JSONObject p = new JSONObject();
        p.put("name", name);
        p.put("lang", lang);
        p.put("langName", langName);
        p.put("code", html != null ? "" : code);
        p.put("stdin", stdin == null ? "" : stdin);
        p.put("html", html == null ? "" : html);
        byte[] payload = p.toString().getBytes("UTF-8");
        ByteBuffer foot = ByteBuffer.allocate(16).order(ByteOrder.LITTLE_ENDIAN);
        foot.putLong(payload.length);
        foot.put("SCPPAYL1".getBytes("US-ASCII"));
        File tmp = new File(out.getPath() + ".tmp");
        try (InputStream in = stub; OutputStream o = new FileOutputStream(tmp)) {
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            o.write(payload);
            o.write(foot.array());
        }
        if (out.exists()) out.delete();
        if (!tmp.renameTo(out)) throw new java.io.IOException("dosya yazılamadı");
        out.setExecutable(true, false);
    }
}
