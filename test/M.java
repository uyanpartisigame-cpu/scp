import com.scp.core.Engine; import java.nio.file.*;
public class M { public static void main(String[] a) throws Exception {
 Engine.markedJs = new String(Files.readAllBytes(Paths.get("app/assets-src/marked.js")), "UTF-8");
 String md = Engine.sample("markdown") + "\n</script><script>alert(1)</script>\n";
 Files.write(Paths.get("build/test/md.html"), Engine.localHtml("markdown", md).getBytes("UTF-8"));
 Files.write(Paths.get("build/test/json.html"), Engine.localHtml("json", "{\"a\":\"x\\\"y\",\"b\":[1,-2.5e3,true,null],\"c</script>\":{}}").getBytes("UTF-8"));
 Files.write(Paths.get("build/test/bad.html"), Engine.localHtml("json", "{bozuk").getBytes("UTF-8"));
 for (String c : new String[]{Engine.sample("markdown"), "{\"a\":1}", "[\"x\"]", "<b>x</b>", "fun main(){}"}) System.out.println(Engine.detect(c));
}}
