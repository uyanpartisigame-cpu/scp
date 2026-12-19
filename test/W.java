import com.scp.core.Engine; import java.nio.file.*;
public class W { public static void main(String[] a) throws Exception {
 Files.write(Paths.get("build/test/js.html"), Engine.wrapJs("console.log('Merhaba', {a:1}); console.warn('uyari'); document.title='x</script>'; undefinedFn();").getBytes("UTF-8"));
 Engine.Result r=new Engine.Result(); r.status="0"; r.out="Merhaba <dünya>\n"; r.compile="gcc-13.2.0"; r.ms=1234;
 Files.write(Paths.get("build/test/res.html"), Engine.resultPage("C++", r).getBytes("UTF-8"));
}}
