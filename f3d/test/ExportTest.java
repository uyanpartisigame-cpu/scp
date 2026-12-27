import com.f3d.app.Store;
import com.scp.app.ApkBuilder;
import com.scp.app.Keys;
import java.io.*;
import java.nio.file.*;
import java.util.*;

/** Telefondaki dışa aktarma yolunu masaüstünde dener: yedekle, geri yükle, APK yap. Kullanım: test/run.sh proje.json çıktı.apk */
public class ExportTest {
    public static void main(String[] a) throws Exception {
        File tmp = Files.createTempDirectory("f3d").toFile();
        Store s = new Store(new File(tmp, "projects"));
        Store.write(new File(s.dir("p1"), "project.json"), Files.readAllBytes(Paths.get(a[0])));
        File f = s.free("p1", "../kötü/ad ı.glb");
        check(f.getParentFile().getName().equals("files") && f.getName().equals("_kötü_ad ı.glb"), "dosya adı temizleme: " + f.getName());
        Store.write(f, new byte[]{1, 2, 3});
        check(!s.free("p1", "../kötü/ad ı.glb").equals(f), "aynı ad çakışmaz");
        for (String bad : new String[]{"../x", "a/b", ".x", ""}) try { s.asset("p1", bad); check(false, "yol reddi " + bad); } catch (IOException ok) { }
        try { s.dir("../../etc"); check(false, "proje yolu reddi"); } catch (IOException ok) { }
        File zip = new File(tmp, "y.zip");
        s.zip("p1", zip);
        s.unzip(new FileInputStream(zip), "p2");
        check(Arrays.equals(Files.readAllBytes(new File(s.dir("p2"), "project.json").toPath()), Files.readAllBytes(Paths.get(a[0]))) && s.asset("p2", f.getName()).length() == 3, "yedek geri yükleme");
        try { s.unzip(new ByteArrayInputStream(new byte[50]), "p3"); check(false, "bozuk yedek"); } catch (IOException ok) { check(!s.dir("p3").exists(), "bozuk yedek temizlenir"); }
        Map<String, byte[]> m = s.gameAssets("p1");
        m.put("res/drawable-xxxhdpi-v4/icon.png", Files.readAllBytes(Paths.get("android/template-res/drawable-xxxhdpi/icon.png")));
        Keys k = Keys.load(new File(tmp, "keys"));
        String pkg = ApkBuilder.packageFor("Ayı Macerası", k.shortId()).replace("com.scp.u", "com.f3d.u");
        ApkBuilder.build(new FileInputStream("build/a/assets/template.apk"), new File(a[1]), new File(tmp, "b"), "Ayı Macerası", pkg, m, k.pk8, k.cert);
        Store.delete(tmp);
        System.out.println("OK " + pkg);
    }
    static void check(boolean ok, String m) { if (!ok) throw new AssertionError(m); System.out.println("  geçti: " + m); }
}
