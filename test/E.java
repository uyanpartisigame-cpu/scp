import com.scp.core.Engine;
public class E { public static void main(String[] a) {
  String[][] t = {
    {"fun main() {\n println(\"Merhaba Kotlin \" + listOf(1,2,3).sum())\n}", ""},
    {"public class Main { public static void main(String[] x){ System.out.println(\"Java: \" + new java.util.Scanner(System.in).nextLine()); } }", "girdi"},
    {"print('Python', sum(range(10)))", ""},
    {"#include <iostream>\nint main(){ std::cout << \"C++ ok\\n\"; }", ""},
    {"fun main() { val x: Int = \"a\" }", ""},
    {"package main\nimport \"fmt\"\nfunc main(){ fmt.Println(\"Go ok\") }", ""},
    {"fn main(){ println!(\"Rust ok\"); }", ""},
    {"console.log('js')", ""},
    {"<div>hi</div>", ""},
  };
  for (String[] c : t) {
    String l = Engine.detect(c[0]);
    if (Engine.isLocal(l)) { System.out.println("[" + l + "] yerel"); continue; }
    Engine.Result r = Engine.run(l, c[0], c[1]);
    System.out.println("[" + l + "] status=" + r.status + " fail=" + r.fail + " out=" + r.out.trim() + " err=" + r.err.trim() + " comp=" + r.compile.trim().replace("\n"," | "));
  }
}}
