import com.scp.core.Engine;
public class Det { public static void main(String[] a) {
  int ok=0, n=0;
  for (String[] l : Engine.LANGS) { String s=Engine.sample(l[0]); if (s.isEmpty()) { System.out.println("ÖRNEK YOK: "+l[1]); continue; } n++; String d=Engine.detect(s); if (d.equals(l[0])) ok++; else System.out.println(String.format("%-20s -> %s", l[1], Engine.name(d))); }
  System.out.println("Algılama: "+ok+"/"+n+" doğru");
  String[][] extra = {{"#!/bin/bash\nif [ -f x ]; then echo var; fi\n","Bash script"},{"import sys\nfor l in sys.stdin: print(l)","Python"},{"<div>hi</div>","html"},{"function f(){ return 1 }\nconsole.log(f())","js"},{"package main\nimport \"fmt\"\nfunc main(){ var s string = \"x\"; fmt.Println(s) }","Go"}};
  for (String[] e : extra) System.out.println((Engine.detect(e[0]).equals(e[1])?"✓ ":"✗ ")+e[1]+" -> "+Engine.detect(e[0]));
}}
