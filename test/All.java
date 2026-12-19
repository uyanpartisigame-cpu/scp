import com.scp.core.Engine; import java.util.*; import java.util.concurrent.*;
public class All { public static void main(String[] a) throws Exception {
  ExecutorService ex = Executors.newFixedThreadPool(2);
  List<Future<String>> fs = new ArrayList<>();
  System.out.println("Toplam dil: " + Engine.LANGS.length);
  for (String[] l : Engine.LANGS) {
    final String id = l[0], name = l[1];
    fs.add(ex.submit(() -> {
      String s = Engine.sample(id);
      String det = s.isEmpty() ? "-" : Engine.detect(s);
      String detOk = s.isEmpty() ? "örneksiz" : det.equals(id) ? "algı✓" : "algı→" + det;
      if (Engine.isLocal(id)) return String.format("%-22s yerel            %s", name, detOk);
      if (s.isEmpty()) return String.format("%-22s (örnek yok, atlandı) %s", name, detOk);
      Engine.Result r = Engine.run(id, s, "");
      String out = (r.fail != null ? "FAIL " + r.fail : "st=" + r.status + " " + r.out.trim().replace("\n", " ⏎ ") + (r.err.isEmpty() ? "" : " ERR:" + r.err.trim().replace("\n"," ")));
      return String.format("%-22s %-5s %s | %s", name, r.fail == null && "0".equals(r.status) ? "OK" : "!!", detOk, out.length() > 110 ? out.substring(0, 110) : out);
    }));
  }
  for (Future<String> f : fs) System.out.println(f.get());
  ex.shutdown();
}}
