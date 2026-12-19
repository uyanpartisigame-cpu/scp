package com.scp.app;

import com.android.apksig.ApkSigner;
import com.scp.core.Axml;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.security.spec.PKCS8EncodedKeySpec;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** Şablon APK'ya kodu koyup, paket adını ve uygulama adını değiştirip imzalar. Saf Java. */
public final class ApkBuilder {
    private ApkBuilder() {}

    public static final String PH_PACKAGE = "com.scp.template";
    public static final String PH_LABEL = "SCPTEMPLATELABEL";

    public static void build(InputStream template, File out, File tmpDir, String label, String pkg,
                             Map<String, byte[]> assets, byte[] pk8, byte[] certDer) throws Exception {
        tmpDir.mkdirs();
        File unsigned = new File(tmpDir, "unsigned.apk");
        Map<String, String> rep = new HashMap<>();
        rep.put(PH_PACKAGE, pkg);
        rep.put(PH_LABEL, label);
        try (ZipInputStream zin = new ZipInputStream(template);
             ZipOutputStream zout = new ZipOutputStream(new FileOutputStream(unsigned))) {
            ZipEntry e;
            while ((e = zin.getNextEntry()) != null) {
                String n = e.getName();
                if (n.startsWith("META-INF/") || assets.containsKey(n) || e.isDirectory()) continue;
                byte[] d = readAll(zin);
                if (n.equals("AndroidManifest.xml")) d = Axml.replaceStrings(d, rep);
                put(zout, n, d, n.equals("resources.arsc") || n.endsWith(".png"));
            }
            for (Map.Entry<String, byte[]> a : assets.entrySet()) put(zout, a.getKey(), a.getValue(), false);
        }
        PrivateKey key = KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(pk8));
        X509Certificate cert = (X509Certificate) CertificateFactory.getInstance("X.509")
                .generateCertificate(new java.io.ByteArrayInputStream(certDer));
        List<X509Certificate> certs = Collections.singletonList(cert);
        ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("scp", key, certs).build();
        List<ApkSigner.SignerConfig> scs = new ArrayList<>();
        scs.add(sc);
        if (out.exists()) out.delete();
        new ApkSigner.Builder(scs)
                .setInputApk(unsigned)
                .setOutputApk(out)
                .setV1SigningEnabled(true)
                .setV2SigningEnabled(true)
                .setV3SigningEnabled(true)
                .build()
                .sign();
        unsigned.delete();
    }

    private static void put(ZipOutputStream z, String name, byte[] d, boolean stored) throws IOException {
        ZipEntry e = new ZipEntry(name);
        if (stored) {
            CRC32 crc = new CRC32();
            crc.update(d);
            e.setMethod(ZipEntry.STORED);
            e.setSize(d.length);
            e.setCompressedSize(d.length);
            e.setCrc(crc.getValue());
        }
        z.putNextEntry(e);
        z.write(d);
        z.closeEntry();
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        int n;
        while ((n = in.read(b)) > 0) o.write(b, 0, n);
        return o.toByteArray();
    }

    private static final Set<String> KEYWORDS = new HashSet<>(Arrays.asList(
            "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue",
            "default", "do", "double", "else", "enum", "extends", "final", "finally", "float", "for", "goto", "if",
            "implements", "import", "instanceof", "int", "interface", "long", "native", "new", "package", "private",
            "protected", "public", "return", "short", "static", "strictfp", "super", "switch", "synchronized", "this",
            "throw", "throws", "transient", "try", "void", "volatile", "while", "true", "false", "null"));

    /**
     * Uygulama adından geçerli bir paket adı üret: "Hesap Makinesi" -> com.scp.u1a2b3c.hesapmakinesi
     * (ownerId: imza anahtarından gelen kısa kimlik; başka kişilerin uygulamalarıyla çakışmaz).
     */
    public static String packageFor(String label, String ownerId) {
        String s = label.toLowerCase(new Locale("tr")).replace('ı', 'i');
        s = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("[^a-z0-9]", "");
        if (s.isEmpty() || !Character.isLetter(s.charAt(0))) s = "app" + s;
        if (s.length() > 40) s = s.substring(0, 40);
        if (KEYWORDS.contains(s)) s = s + "app";
        return "com.scp.u" + ownerId + "." + s;
    }
}
