import com.scp.app.ApkBuilder;
import java.io.*; import java.nio.file.*; import java.util.*;
public class T { public static void main(String[] a) throws Exception {
  Map<String,byte[]> as=new HashMap<>();
  as.put("assets/scp/lang", a[1].getBytes("UTF-8"));
  as.put("assets/scp/code", "<h1>Merhaba</h1>".getBytes("UTF-8"));
  as.put("assets/scp/stdin", new byte[0]);
  a[0]="Hesap Makinesi \u00c7ok G\u00fczel \u0130\u015fte \u0131";String pkg=ApkBuilder.packageFor(a[0]);
  ApkBuilder.build(new FileInputStream("build/assets/template.apk"), new File(a[2]), new File("build/tmp"), a[0], pkg, as,
     Files.readAllBytes(Paths.get("keys/key.pk8")), Files.readAllBytes(Paths.get("keys/cert.der")));
  System.out.println("built "+pkg);
}}
