package com.scp.app;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigInteger;
import java.nio.file.Files;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.security.spec.PKCS8EncodedKeySpec;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Bu cihaza özel imza anahtarı. İlk APK'da üretilir, uygulamanın özel klasöründe durur
 * (başka uygulamalar okuyamaz) ve hiçbir yere gönderilmez. Saf Java (Android'e bağımlı değil).
 */
public final class Keys {
    public final byte[] pk8, cert;

    private Keys(byte[] pk8, byte[] cert) {
        this.pk8 = pk8;
        this.cert = cert;
    }

    public static synchronized Keys load(File dir) throws Exception {
        File k = new File(dir, "key.pk8"), c = new File(dir, "cert.der");
        if (k.exists() && c.exists()) return new Keys(Files.readAllBytes(k.toPath()), Files.readAllBytes(c.toPath()));
        Keys n = generate();
        n.save(dir);
        return n;
    }

    public static boolean exists(File dir) {
        return new File(dir, "key.pk8").exists();
    }

    private void save(File dir) throws IOException {
        dir.mkdirs();
        write(new File(dir, "key.pk8"), pk8);
        write(new File(dir, "cert.der"), cert);
    }

    private static void write(File f, byte[] d) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(d); o.getFD().sync(); }
        if (!tmp.renameTo(f)) throw new IOException("yazılamadı: " + f);
    }

    /** Sertifikanın SHA-256 parmak izi (AA:BB:...). */
    public String fingerprint() throws GeneralSecurityException {
        byte[] h = MessageDigest.getInstance("SHA-256").digest(cert);
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < h.length; i++) b.append(i == 0 ? "" : ":").append(String.format("%02X", h[i]));
        return b.toString();
    }

    /** Paket adlarında kullanılacak kısa kimlik: farklı kişilerin uygulamaları çakışmaz. */
    public String shortId() throws GeneralSecurityException {
        byte[] h = MessageDigest.getInstance("SHA-256").digest(cert);
        return String.format("%02x%02x%02x", h[0], h[1], h[2]);
    }

    // ------------------------------------------------------------ üretim

    public static Keys generate() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(3072, new SecureRandom());
        KeyPair kp = g.generateKeyPair();
        byte[] rnd = new byte[4];
        new SecureRandom().nextBytes(rnd);
        String cn = "scp " + String.format("%02x%02x%02x%02x", rnd[0], rnd[1], rnd[2], rnd[3]);
        byte[] cert = selfSignedCert(kp, cn, 30);
        // Java'nın kendisi okuyabiliyor mu? (bozuk sertifikayla APK imzalanmasın)
        CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(cert));
        return new Keys(kp.getPrivate().getEncoded(), cert);
    }

    private static final byte[] SHA256_RSA = {0x06, 0x09, 0x2A, (byte) 0x86, 0x48, (byte) 0x86, (byte) 0xF7, 0x0D, 0x01, 0x01, 0x0B};
    private static final byte[] OID_CN = {0x06, 0x03, 0x55, 0x04, 0x03};

    static byte[] selfSignedCert(KeyPair kp, String cn, int years) throws Exception {
        byte[] serialBytes = new byte[16];
        new SecureRandom().nextBytes(serialBytes);
        serialBytes[0] &= 0x7f;
        serialBytes[0] |= 0x01;
        byte[] alg = tlv(0x30, cat(SHA256_RSA, new byte[]{0x05, 0x00}));
        byte[] name = tlv(0x30, tlv(0x31, tlv(0x30, cat(OID_CN, tlv(0x0C, cn.getBytes("UTF-8"))))));
        long now = System.currentTimeMillis() - 24L * 3600 * 1000;
        Date from = new Date(now), to = new Date(now + years * 365L * 24 * 3600 * 1000);
        byte[] validity = tlv(0x30, cat(time(from), time(to)));
        byte[] tbs = tlv(0x30, cat(
                tlv(0xA0, tlv(0x02, new byte[]{0x02})),            // v3
                tlv(0x02, new BigInteger(serialBytes).toByteArray()),
                alg, name, validity, name,
                kp.getPublic().getEncoded()));
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initSign(kp.getPrivate());
        s.update(tbs);
        byte[] sig = s.sign();
        return tlv(0x30, cat(tbs, alg, tlv(0x03, cat(new byte[]{0}, sig))));
    }

    private static byte[] time(Date d) throws IOException {
        SimpleDateFormat f;
        int tag;
        TimeZone utc = TimeZone.getTimeZone("UTC");
        java.util.Calendar c = java.util.Calendar.getInstance(utc);
        c.setTime(d);
        if (c.get(java.util.Calendar.YEAR) < 2050) { f = new SimpleDateFormat("yyMMddHHmmss'Z'", Locale.US); tag = 0x17; }
        else { f = new SimpleDateFormat("yyyyMMddHHmmss'Z'", Locale.US); tag = 0x18; }
        f.setTimeZone(utc);
        return tlv(tag, f.format(d).getBytes("US-ASCII"));
    }

    private static byte[] tlv(int tag, byte[] v) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        o.write(tag);
        int n = v.length;
        if (n < 0x80) o.write(n);
        else if (n < 0x100) { o.write(0x81); o.write(n); }
        else if (n < 0x10000) { o.write(0x82); o.write(n >> 8); o.write(n); }
        else { o.write(0x83); o.write(n >> 16); o.write(n >> 8); o.write(n); }
        o.write(v, 0, n);
        return o.toByteArray();
    }

    private static byte[] cat(byte[]... parts) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (byte[] p : parts) o.write(p, 0, p.length);
        return o.toByteArray();
    }

    // ------------------------------------------------------------ şifreli yedek

    private static final byte[] MAGIC = "SCPKEY2".getBytes();
    private static final int ITER = 210000;

    private static SecretKeySpec derive(char[] pw, byte[] salt) throws GeneralSecurityException {
        PBEKeySpec spec = new PBEKeySpec(pw, salt, ITER, 256);
        byte[] k = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        spec.clearPassword();
        return new SecretKeySpec(k, "AES");
    }

    /** Anahtarı parolayla şifreler (PBKDF2-SHA256 + AES-256-GCM). */
    public byte[] exportEncrypted(char[] password) throws Exception {
        ByteArrayOutputStream plain = new ByteArrayOutputStream();
        DataOutputStream d = new DataOutputStream(plain);
        d.writeInt(pk8.length); d.write(pk8);
        d.writeInt(cert.length); d.write(cert);
        SecureRandom r = new SecureRandom();
        byte[] salt = new byte[16], iv = new byte[12];
        r.nextBytes(salt);
        r.nextBytes(iv);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, derive(password, salt), new GCMParameterSpec(128, iv));
        c.updateAAD(MAGIC);
        return cat(MAGIC, salt, iv, c.doFinal(plain.toByteArray()));
    }

    /** Yedeği çözer, geçerli olduğunu kontrol eder ve bu cihazın anahtarı olarak kaydeder. */
    public static Keys importEncrypted(File dir, InputStream in, char[] password) throws Exception {
        byte[] all = com.scp.core.Engine.readAll(in, 1 << 20);
        if (all.length < MAGIC.length + 28 || !Arrays.equals(Arrays.copyOf(all, MAGIC.length), MAGIC))
            throw new IOException("Bu bir scp anahtar yedeği değil");
        int p = MAGIC.length;
        byte[] salt = Arrays.copyOfRange(all, p, p + 16);
        byte[] iv = Arrays.copyOfRange(all, p + 16, p + 28);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, derive(password, salt), new GCMParameterSpec(128, iv));
        c.updateAAD(MAGIC);
        byte[] plain;
        try {
            plain = c.doFinal(all, p + 28, all.length - p - 28);
        } catch (GeneralSecurityException e) {
            throw new IOException("Parola yanlış ya da dosya bozuk");
        }
        DataInputStream d = new DataInputStream(new ByteArrayInputStream(plain));
        byte[] k = new byte[d.readInt()]; d.readFully(k);
        byte[] ce = new byte[d.readInt()]; d.readFully(ce);
        PrivateKey pk = KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(k));
        X509Certificate x = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(ce));
        // Anahtar ile sertifika birbirine ait mi?
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initSign(pk);
        s.update(MAGIC);
        byte[] sig = s.sign();
        s.initVerify(x.getPublicKey());
        s.update(MAGIC);
        if (!s.verify(sig)) throw new IOException("Yedek bozuk");
        Keys keys = new Keys(k, ce);
        keys.save(dir);
        return keys;
    }
}
