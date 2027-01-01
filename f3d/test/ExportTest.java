import com.f3d.app.Store;
import com.scp.app.ApkBuilder;
import com.scp.app.Keys;
import java.io.*;
import java.nio.file.*;
import java.util.*;

/** Telefondaki dışa aktarma yolunu masaüstünde dener: yedekle, geri yükle, APK yap. Kullanım: test/run.sh proje.json çıktı.apk */
public class ExportTest {
    static final Map<String, byte[]> REAL = new LinkedHashMap<>();
    public static void main(String[] a) throws Exception {
        if (a.length > 2) for (String n : Files.readAllLines(Paths.get(a[2]))) REAL.put(n, Files.readAllBytes(Paths.get("web/real/" + n)));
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
        for (String[] q : new String[][]{{"bilgisayar paketi", "p4"}}) {
            File pc = new File(a[1] + ".pc.zip");
            String T = "build/a/assets/template.apk";
            s.pcZip("p1", "Ayı & <Macera>", Store.entry(new FileInputStream(T), "assets/app/player.js"), Store.entry(new FileInputStream(T), "assets/app/style.css"), REAL, pc);
            check(s.open(new FileInputStream(pc), q[1]).equals("f3d") && Arrays.equals(Files.readAllBytes(new File(s.dir(q[1]), "project.json").toPath()), Files.readAllBytes(Paths.get(a[0]))) && s.asset(q[1], f.getName()).length() == 3, q[0] + " yeniden açılır");
        }
        check(s.open(new FileInputStream(zip), "p5").equals("f3d"), "eski yedek açılır");
        check(s.open(mk("oyunum/index.html", "<h1>", "oyunum/js/a.js", "1"), "p6").equals("web") && s.web("p6", "js/a.js").isFile() && s.web("p6", "index.html").isFile(), "web oyunu ZIP'i");
        try { s.web("p6", "../../p1/project.json"); check(false, "web yolu reddi"); } catch (IOException ok) { }
        File wz = new File(tmp, "w.zip"); s.zip("p6", wz); check(s.open(new FileInputStream(wz), "p7").equals("web"), "web oyunu yedeği");
        try { s.open(mk("../../kacak.txt", "x"), "p8"); check(false, "zip kaçağı"); } catch (IOException ok) { check(!new File(tmp, "kacak.txt").exists() && !s.dir("p8").exists(), "zip dışına yazma reddi"); }
        for (String[] z : new String[][]{{"project.godot", "x"}, {"a.txt", "x"}}) try { s.open(mk(z), "p9"); check(false, "tanınmayan zip"); } catch (IOException ok) { System.out.println("  geçti: " + z[0] + " → " + ok.getMessage()); }
        try { s.open(new ByteArrayInputStream(new byte[50]), "p9"); check(false, "bozuk zip"); } catch (IOException ok) { System.out.println("  geçti: " + ok.getMessage()); }
        check(!new File(tmp, "projects/p9.tmp").exists() && !new File(tmp, "projects/p9").exists(), "artık dosya kalmaz");
        Map<String, byte[]> m = s.gameAssets("p1");
        for (Map.Entry<String, byte[]> e : REAL.entrySet()) m.put("assets/app/real/" + e.getKey(), e.getValue());
        m.put("res/drawable-xxxhdpi-v4/icon.png", Files.readAllBytes(Paths.get("android/template-res/drawable-xxxhdpi/icon.png")));
        Keys k = Keys.load(new File(tmp, "keys"));
        String pkg = ApkBuilder.packageFor("Ayı Macerası", k.shortId()).replace("com.scp.u", "com.f3d.u");
        ApkBuilder.build(new FileInputStream("build/a/assets/template.apk"), new File(a[1]), new File(tmp, "b"), "Ayı Macerası", pkg, m, k.pk8, k.cert);
        Store.delete(tmp);
        System.out.println("OK " + pkg);
    }
    static InputStream mk(String... kv) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); try (java.util.zip.ZipOutputStream z = new java.util.zip.ZipOutputStream(o)) { for (int i = 0; i < kv.length; i += 2) { z.putNextEntry(new java.util.zip.ZipEntry(kv[i])); z.write(kv[i + 1].getBytes("UTF-8")); z.closeEntry(); } } return new ByteArrayInputStream(o.toByteArray()); }
    static void check(boolean ok, String m) { if (!ok) throw new AssertionError(m); System.out.println("  geçti: " + m); }
}
