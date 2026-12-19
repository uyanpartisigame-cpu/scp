package com.scp.core;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Derlenmiş (ikili) AndroidManifest.xml içindeki metinleri değiştirir. */
public final class Axml {
    private Axml() {}

    private static final Charset UTF8 = Charset.forName("UTF-8");

    public static byte[] replaceStrings(byte[] axml, Map<String, String> rep) {
        ByteBuffer b = ByteBuffer.wrap(axml).order(ByteOrder.LITTLE_ENDIAN);
        if (b.getShort(0) != 0x0003) throw new IllegalArgumentException("AXML değil");
        final int p = 8;
        if (b.getShort(p) != 0x0001) throw new IllegalArgumentException("string pool yok");
        int hdr = b.getShort(p + 2) & 0xffff;
        int size = b.getInt(p + 4);
        int count = b.getInt(p + 8);
        int styles = b.getInt(p + 12);
        int flags = b.getInt(p + 16);
        int stringsStart = b.getInt(p + 20);
        if (styles != 0) throw new IllegalArgumentException("stilli string pool desteklenmiyor");
        boolean utf8 = (flags & 0x100) != 0;

        List<String> strs = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            int off = p + stringsStart + b.getInt(p + hdr + i * 4);
            String s;
            if (utf8) {
                int[] o = {off};
                len8(b, o); // UTF-16 uzunluğu
                int bl = len8(b, o);
                s = new String(axml, o[0], bl, UTF8);
            } else {
                int n = b.getShort(off) & 0xffff;
                off += 2;
                if ((n & 0x8000) != 0) { n = ((n & 0x7fff) << 16) | (b.getShort(off) & 0xffff); off += 2; }
                char[] c = new char[n];
                for (int k = 0; k < n; k++) c[k] = b.getChar(off + k * 2);
                s = new String(c);
            }
            String r = rep.get(s);
            strs.add(r != null ? r : s);
        }

        ByteArrayOutputStream data = new ByteArrayOutputStream();
        int[] offs = new int[count];
        for (int i = 0; i < count; i++) {
            offs[i] = data.size();
            String s = strs.get(i);
            if (utf8) {
                byte[] by = s.getBytes(UTF8);
                w8(data, s.length());
                w8(data, by.length);
                data.write(by, 0, by.length);
                data.write(0);
            } else {
                int n = s.length();
                if (n > 0x7fff) { w16(data, (n >> 16) | 0x8000); w16(data, n & 0xffff); } else w16(data, n);
                for (int k = 0; k < n; k++) w16(data, s.charAt(k));
                w16(data, 0);
            }
        }
        while (data.size() % 4 != 0) data.write(0);

        int newStringsStart = hdr + count * 4;
        int newSize = newStringsStart + data.size();
        ByteBuffer pool = ByteBuffer.allocate(newSize).order(ByteOrder.LITTLE_ENDIAN);
        pool.put(axml, p, hdr);
        pool.putInt(4, newSize);
        pool.putInt(16, flags & ~1); // SORTED bayrağını kaldır
        pool.putInt(20, newStringsStart);
        pool.putInt(24, 0);
        pool.position(hdr);
        for (int o : offs) pool.putInt(o);
        pool.put(data.toByteArray());

        int restStart = p + size;
        int total = 8 + newSize + (axml.length - restStart);
        ByteBuffer out = ByteBuffer.allocate(total).order(ByteOrder.LITTLE_ENDIAN);
        out.put(axml, 0, 8);
        out.putInt(4, total);
        out.position(8);
        out.put(pool.array());
        out.put(axml, restStart, axml.length - restStart);
        return out.array();
    }

    private static int len8(ByteBuffer b, int[] o) {
        int v = b.get(o[0]++) & 0xff;
        if ((v & 0x80) != 0) v = ((v & 0x7f) << 8) | (b.get(o[0]++) & 0xff);
        return v;
    }

    private static void w8(ByteArrayOutputStream o, int n) {
        if (n > 0x7fff) throw new IllegalArgumentException("metin çok uzun");
        if (n > 0x7f) { o.write((n >> 8) | 0x80); o.write(n & 0xff); } else o.write(n);
    }

    private static void w16(ByteArrayOutputStream o, int v) {
        o.write(v & 0xff);
        o.write((v >> 8) & 0xff);
    }
}
