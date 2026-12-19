import com.scp.app.*; import com.scp.core.Engine; import java.io.*; import java.util.*;
public class X2 { public static void main(String[] a) throws Exception {
  File out=new File("build/e2e"); out.mkdirs();
  Keys k=Keys.load(new File(out,"sign"));
  Map<String,byte[]> as=new HashMap<>();
  as.put("assets/scp/lang","gb:fortran".getBytes()); as.put("assets/scp/code",Engine.sample("gb:fortran").getBytes()); as.put("assets/scp/stdin",new byte[0]);
  ApkBuilder.build(new FileInputStream("build/assets/template.apk"), new File(out,"fortran.apk"), new File(out,"tmp"), "Fortran Örnek", ApkBuilder.packageFor("Fortran Örnek", k.shortId()), as, k.pk8, k.cert);
  String f="program g\n  character(len=20) :: ad\n  read(*,*) ad\n  print *, 'Merhaba ', trim(ad)\nend program g\n";
  NativeBuilder.build(new FileInputStream("build/assets/stub/linux-amd64"), new File(out,"fortran-linux"), "Fortran", "gb:fortran", "Fortran", f, "", null);
  NativeBuilder.build(new FileInputStream("build/assets/stub/linux-amd64"), new File(out,"cobol-linux"), "COBOL", "gb:cobol", "COBOL", Engine.sample("gb:cobol"), "", null);
  NativeBuilder.build(new FileInputStream("build/assets/stub/linux-amd64"), new File(out,"fs-linux"), "FSharp", "gb:fsharp", "F#", Engine.sample("gb:fsharp"), "", null);
  NativeBuilder.build(new FileInputStream("build/assets/stub/linux-amd64"), new File(out,"swift-linux"), "Swift", "Swift", "Swift", Engine.sample("Swift"), "", null);
}}
