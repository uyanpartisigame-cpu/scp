import com.scp.core.Engine; import org.json.*;
public class Dump { public static void main(String[] a) throws Exception {
  JSONArray arr = new JSONArray();
  for (String[] l : Engine.LANGS) arr.put(new JSONArray().put(l[0]).put(l[1]).put(l[2]).put(Engine.sample(l[0])));
  System.out.print(arr.toString());
}}
