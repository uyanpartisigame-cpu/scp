import com.scp.app.*; import com.scp.core.Engine; import java.io.*; import java.util.*;
public class X { public static void main(String[] a) throws Exception {
  File out=new File("build/e2e"); out.mkdirs();
  Keys k=Keys.load(new File(out,"sign"));
  Map<String,byte[]> as=new HashMap<>();
  as.put("assets/scp/lang","html".getBytes()); as.put("assets/scp/code","<h1>x</h1>".getBytes()); as.put("assets/scp/stdin",new byte[0]);
  String pkg=ApkBuilder.packageFor("Hesap Makinesi", k.shortId());
  ApkBuilder.build(new FileInputStream("build/assets/template.apk"), new File(out,"app.apk"), new File(out,"tmp"), "Hesap Makinesi", pkg, as, k.pk8, k.cert);
  System.out.println("apk "+pkg+" fp="+k.fingerprint());
  String py="ad = input()\nprint('Merhaba', ad, '— Windows/Linux ✓')\n";
  NativeBuilder.build(new FileInputStream("build/assets/stub/windows-amd64.exe"), new File(out,"py.exe"), "Selam", "Python", "Python", py, "Ayşe", null);
  NativeBuilder.build(new FileInputStream("build/assets/stub/windows-amd64.exe"), new File(out,"kt.exe"), "Kt", "kotlin", "Kotlin", "fun main(){ println(\"Kotlin EXE ✓ \" + (1..5).sum()) }", "", null);
  NativeBuilder.build(new FileInputStream("build/assets/stub/linux-amd64"), new File(out,"py-linux"), "Selam", "Python", "Python", py, "Mehmet", null);
  NativeBuilder.build(new FileInputStream("build/assets/stub/windows-amd64.exe"), new File(out,"page.exe"), "Sayfam", "html", "HTML", "", "", "<h1>Merhaba EXE</h1>");
}}
