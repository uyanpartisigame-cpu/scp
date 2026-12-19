import com.scp.core.Engine;
public class Some { public static void main(String[] a) throws Exception {
  for (String[] l : Engine.LANGS) {
    boolean want=false; for (String x : a) if (x.equals(l[0])) want=true; if (!want) continue;
    Engine.Result r = Engine.run(l[0], Engine.sample(l[0]), "");
    String out = r.fail != null ? "FAIL " + r.fail : "st=" + r.status + " " + r.out.trim().replace("\n", " ⏎ ") + (r.err.isEmpty() ? "" : " ERR:" + r.err.trim().replace("\n"," ⏎ ")) + (r.compile.contains("\n") ? " COMP:" + r.compile.trim().replace("\n"," ⏎ ") : "");
    System.out.println(String.format("%-14s %-3s %s", l[1], r.fail == null && "0".equals(r.status) ? "OK" : "!!", out.length() > 260 ? out.substring(0, 260) : out));
    Thread.sleep(4000);
  }
}}
