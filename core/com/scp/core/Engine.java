package com.scp.core;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Diller, dil algılama, kodu çalıştırma ve çıktıyı HTML olarak gösterme. */
public final class Engine {
    private Engine() {}

    public static final String HTML = "html", JS = "js", KOTLIN = "kotlin", MD = "markdown", JSON = "json";

    /** Markdown için marked.js içeriği (RunActivity assets'ten yükler). */
    public static volatile String markedJs;

    /** {id, görünen ad, dosya uzantısı}. id: html/js/kotlin özel, diğerleri Wandbox dil adı. */
    public static final String[][] LANGS = {
            {HTML, "HTML / CSS / JS sayfa", "html"},
            {JS, "JavaScript (tarayıcı)", "js"},
            {MD, "Markdown", "md"},
            {JSON, "JSON (biçimlendir)", "json"},
            {KOTLIN, "Kotlin", "kt"},
            {"Java", "Java", "java"},
            {"Python", "Python", "py"},
            {"C", "C", "c"},
            {"C++", "C++", "cpp"},
            {"C#", "C#", "cs"},
            {"Go", "Go", "go"},
            {"Rust", "Rust", "rs"},
            {"PHP", "PHP", "php"},
            {"Ruby", "Ruby", "rb"},
            {"Swift", "Swift", "swift"},
            {"TypeScript", "TypeScript", "ts"},
            {"JavaScript", "Node.js", "mjs"},
            {"Bash script", "Bash", "sh"},
            {"Lua", "Lua", "lua"},
            {"Perl", "Perl", "pl"},
            {"R", "R", "r"},
            {"Scala", "Scala", "scala"},
            {"Haskell", "Haskell", "hs"},
            {"SQL", "SQL (SQLite)", "sql"},
            {"Julia", "Julia", "jl"},
            {"Zig", "Zig", "zig"},
            {"Nim", "Nim", "nim"},
            {"Pascal", "Pascal", "pas"},
            {"OCaml", "OCaml", "ml"},
            {"D", "D", "d"},
            {"Groovy", "Groovy", "groovy"},
            {"Crystal", "Crystal", "cr"},
            {"Lisp", "Common Lisp", "lisp"},
            // Compiler Explorer (godbolt.org)
            {"gb:dart", "Dart", "dart"},
            {"gb:fortran", "Fortran", "f90"},
            {"gb:cobol", "COBOL", "cob"},
            {"gb:ada", "Ada", "adb"},
            {"gb:fsharp", "F#", "fs"},
            {"gb:vb", "Visual Basic .NET", "vb"},
            {"gb:objc", "Objective-C", "m"},
            {"gb:objc++", "Objective-C++", "mm"},
            {"gb:raku", "Raku", "raku"},
            {"gb:odin", "Odin", "odin"},
            {"gb:mojo", "Mojo", "mojo"},
            {"gb:modula2", "Modula-2", "mod"},
            {"gb:vala", "Vala", "vala"},
            {"gb:carbon", "Carbon", "carbon"},
    };

    private static final Map<String, String> FALLBACK = new HashMap<>();
    static {
        String[] f = {"C", "gcc-head-c", "C++", "gcc-head", "C#", "mono-6.12.0.199", "Java", "openjdk-jdk-22+36",
                "Rust", "rust-1.82.0", "Python", "cpython-3.12.16", "Ruby", "ruby-3.4.1", "Go", "go-1.23.2",
                "PHP", "php-8.3.12", "Swift", "swift-6.0.1", "TypeScript", "typescript-5.6.2",
                "JavaScript", "nodejs-20.17.0", "Bash script", "bash", "Lua", "lua-5.4.7", "Perl", "perl-5.40.0",
                "R", "r-4.4.1", "Scala", "scala-3.5.1", "Haskell", "ghc-9.10.1", "SQL", "sqlite-3.46.1",
                "Julia", "julia-1.10.5", "Zig", "zig-head", "Nim", "nim-2.2.0", "Pascal", "fpc-3.2.2",
                "OCaml", "ocaml-5.2.0", "D", "dmd-2.109.1",
                "Groovy", "groovy-4.0.23", "Crystal", "crystal-1.13.3", "Lisp", "clisp-2.49"};
        for (int i = 0; i < f.length; i += 2) FALLBACK.put(f[i], f[i + 1]);
    }

    public static String name(String id) {
        for (String[] l : LANGS) if (l[0].equals(id)) return l[1];
        return id;
    }

    public static String ext(String id) {
        for (String[] l : LANGS) if (l[0].equals(id)) return l[2];
        return "txt";
    }

    public static String fromExt(String fileName) {
        if (fileName == null) return null;
        String n = fileName.toLowerCase();
        int d = n.lastIndexOf('.');
        if (d < 0) return null;
        String e = n.substring(d + 1);
        if (e.equals("htm") || e.equals("xhtml") || e.equals("svg")) return HTML;
        if (e.equals("kts")) return KOTLIN;
        if (e.equals("cc") || e.equals("cxx") || e.equals("hpp") || e.equals("h")) return "C++";
        if (e.equals("bash")) return "Bash script";
        if (e.equals("f") || e.equals("f95") || e.equals("f03") || e.equals("for")) return "gb:fortran";
        if (e.equals("cbl") || e.equals("cobol")) return "gb:cobol";
        if (e.equals("ads") || e.equals("ada")) return "gb:ada";
        if (e.equals("fsx")) return "gb:fsharp";
        if (e.equals("markdown")) return MD;
        for (String[] l : LANGS) if (l[2].equals(e)) return l[0];
        return null;
    }

    /** Kodun dilini tahmin et. */
    public static String detect(String c) {
        String t = c.trim();
        String l = t.toLowerCase();
        if (l.startsWith("<?php")) return "PHP";
        if ((t.startsWith("{") && t.endsWith("}")) || (t.startsWith("[") && t.endsWith("]") && t.contains("\""))) {
            try { if (t.startsWith("{")) new JSONObject(t); else new JSONArray(t); return JSON; } catch (Exception ignored) {}
        }
        if (l.startsWith("<!doctype") || l.startsWith("<html") || l.startsWith("<")) return HTML;
        if (Pattern.compile("^#{1,6} \\S", Pattern.MULTILINE).matcher(t).lookingAt()
                && Pattern.compile("```|\\*\\*|\\]\\(|^[-*] |^\\|", Pattern.MULTILINE).matcher(c).find()) return MD;
        if (c.contains("fun main") || Pattern.compile("^\\s*fun\\s+\\w+\\(", Pattern.MULTILINE).matcher(c).find()) return KOTLIN;
        if (c.contains("static void main") || c.contains("System.out.print")) return "Java";
        if (c.contains("use strict") || c.contains("my $")) return "Perl";
        if (c.contains("main :: IO") || c.contains("putStrLn")) return "Haskell";
        if (Pattern.compile("object\\s+\\w+\\s+extends\\s+App|def\\s+main\\(args:\\s*Array").matcher(c).find()) return "Scala";
        if (c.contains("@import(\"std\")")) return "Zig";
        if (Pattern.compile("(?i)^\\s*program\\s+\\w+\\s*;").matcher(t).lookingAt() && l.contains("begin")) return "Pascal";
        if (c.contains("let () =") || c.contains("print_endline")) return "OCaml";
        if (c.contains("import std.stdio")) return "D";
        if (t.startsWith("(") && (c.contains("(defun") || c.contains("(format t"))) return "Lisp";
        if (c.contains("import Core library")) return "gb:carbon";
        if (Pattern.compile("^\\s*MODULE\\s+\\w+;", Pattern.MULTILINE).matcher(c).find()) return "gb:modula2";
        if (Pattern.compile("void\\s+main\\s+\\(").matcher(c).find() && c.contains("print (")) return "gb:vala";
        if (c.contains("import Foundation") || c.contains("import SwiftUI") || Pattern.compile("print\\(\".*\\\\\\(").matcher(c).find()) return "Swift";
        if (Pattern.compile(":\\s*(string|number|boolean)\\b|^\\s*interface\\s+\\w+", Pattern.MULTILINE).matcher(c).find() && !c.contains("#include")) return "TypeScript";
        if (Pattern.compile("^\\s*local\\s|\\bfor\\s+\\w+\\s*=[^\\n]*\\bdo\\b|\\bthen\\b[\\s\\S]*\\bend\\b", Pattern.MULTILINE).matcher(c).find()
                && !l.contains("end do") && !l.contains("end program") && !c.contains("fi\n") && !c.contains("|")) return "Lua";
        if (c.contains("<- ") || c.startsWith("cat(")) return "R";
        if (Pattern.compile("^\\s*say\\s", Pattern.MULTILINE).matcher(c).find()) return "gb:raku";
        if (Pattern.compile("(?i)^\\s*identification\\s+division", Pattern.MULTILINE).matcher(c).find()) return "gb:cobol";
        if (Pattern.compile("(?i)^\\s*end\\s+program\\b", Pattern.MULTILINE).matcher(c).find()) return "gb:fortran";
        if (Pattern.compile("^\\s*with\\s+Ada\\.", Pattern.MULTILINE).matcher(c).find()) return "gb:ada";
        if (c.contains("printfn ")) return "gb:fsharp";
        if (Pattern.compile("(?i)^\\s*(module|sub main)\\b", Pattern.MULTILINE).matcher(c).find() && c.contains("End ")) return "gb:vb";
        if (c.contains("#import") || c.contains("@interface") || c.contains("NSLog")) return "gb:objc";
        if (!c.contains("#include") && Pattern.compile("^\\s*void\\s+main\\s*\\(\\s*\\)", Pattern.MULTILINE).matcher(c).find()
                && !c.contains("System.")) return "gb:dart";
        if (c.contains(":: proc")) return "gb:odin";
        if (c.contains("#include")) {
            return (c.contains("iostream") || c.contains("std::") || c.contains("namespace") || c.contains("<vector>")) ? "C++" : "C";
        }
        if (c.contains("package main")) return "Go";
        if (c.contains("fn main")) return "Rust";
        if (c.contains("Console.Write") || c.contains("using System")) return "C#";
        if (t.startsWith("#!") && (t.contains("bash") || t.startsWith("#!/bin/sh"))) return "Bash script";
        if (c.contains("console.log") || c.contains("document.") || c.contains("=>")
                || Pattern.compile("\\b(let|const|var|function)\\s").matcher(c).find()) return JS;
        if (Pattern.compile("^\\s*(def |import |from \\w+ import|print\\()", Pattern.MULTILINE).matcher(c).find()) return "Python";
        if (Pattern.compile("^\\s*puts ", Pattern.MULTILINE).matcher(c).find()) return "Ruby";
        if (l.startsWith("select ") || l.startsWith("create table")) return "SQL";
        if (Pattern.compile("^(#{1,6} |[-*] |\\d+\\. |> |```)", Pattern.MULTILINE).matcher(c).find()) return MD;
        return HTML;
    }

    public static boolean isLocal(String id) { return HTML.equals(id) || JS.equals(id) || MD.equals(id) || JSON.equals(id); }

    public static String sample(String id) {
        switch (id) {
            case HTML: return "<!DOCTYPE html>\n<html>\n<head>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<style>\n  body { font-family: sans-serif; text-align: center; padding: 40px; background: #0d1117; color: #fff; }\n  button { font-size: 20px; padding: 12px 24px; border-radius: 12px; border: 0; background: #238636; color: #fff; }\n</style>\n</head>\n<body>\n  <h1>Merhaba scp!</h1>\n  <p id=\"s\">0</p>\n  <button onclick=\"s.textContent = +s.textContent + 1\">Tıkla</button>\n</body>\n</html>\n";
            case MD: return "# Merhaba scp\n\nBu bir **Markdown** belgesi.\n\n- Liste öğesi\n- [Bağlantı](https://example.com)\n\n```kotlin\nfun main() = println(\"kod\")\n```\n\n| Ad | Yaş |\n|----|-----|\n| Ali | 30 |\n";
            case JSON: return "{\"ad\":\"Ali\",\"yas\":30,\"diller\":[\"Kotlin\",\"Java\"],\"aktif\":true}";
            case JS: return "const isimler = ['Ali', 'Ayşe', 'Mehmet'];\nisimler.forEach((x, i) => console.log(i + 1, 'Merhaba', x));\nconsole.log({ toplam: isimler.length });\n";
            case KOTLIN: return "fun main() {\n    val sayilar = listOf(1, 2, 3, 4, 5)\n    println(\"Merhaba Kotlin!\")\n    println(\"Kareler: \" + sayilar.map { it * it })\n}\n";
            case "Java": return "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Merhaba Java!\");\n        for (int i = 1; i <= 5; i++) System.out.println(i + \" x 2 = \" + (i * 2));\n    }\n}\n";
            case "Python": return "isim = 'Dünya'\nprint(f'Merhaba {isim}!')\nprint([x * x for x in range(1, 6)])\n";
            case "C": return "#include <stdio.h>\n\nint main(void) {\n    printf(\"Merhaba C!\\n\");\n    return 0;\n}\n";
            case "C++": return "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v{1, 2, 3};\n    for (int x : v) std::cout << \"Merhaba C++ \" << x << \"\\n\";\n}\n";
            case "C#": return "using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine(\"Merhaba C#!\");\n    }\n}\n";
            case "Go": return "package main\n\nimport \"fmt\"\n\nfunc main() {\n    fmt.Println(\"Merhaba Go!\")\n}\n";
            case "Rust": return "fn main() {\n    let v: Vec<i32> = (1..=5).map(|x| x * x).collect();\n    println!(\"Merhaba Rust! {:?}\", v);\n}\n";
            case "PHP": return "<?php\necho \"Merhaba PHP!\\n\";\nforeach ([1, 2, 3] as $x) echo $x * 10, \"\\n\";\n";
            case "Ruby": return "puts 'Merhaba Ruby!'\n[1, 2, 3].each { |x| puts x * 2 }\n";
            case "Swift": return "print(\"Merhaba Swift!\")\n";
            case "TypeScript": return "const selam = (ad: string): string => `Merhaba ${ad}!`;\nconsole.log(selam('TypeScript'));\n";
            case "JavaScript": return "console.log('Merhaba Node.js!', process.version);\n";
            case "Bash script": return "#!/bin/bash\necho \"Merhaba Bash!\"\nfor i in 1 2 3; do echo \"Satır $i\"; done\n";
            case "SQL": return "CREATE TABLE t(ad TEXT, yas INT);\nINSERT INTO t VALUES ('Ali', 30), ('Ayşe', 25);\nSELECT * FROM t ORDER BY yas;\n";
            case "gb:dart": return "void main() {\n  final isimler = ['Ali', 'Ayşe'];\n  for (final ad in isimler) {\n    print('Merhaba $ad!');\n  }\n}\n";
            case "gb:fortran": return "program merhaba\n  integer :: i\n  print *, 'Merhaba Fortran!'\n  do i = 1, 3\n    print *, i, i * i\n  end do\nend program merhaba\n";
            case "gb:cobol": return "       IDENTIFICATION DIVISION.\n       PROGRAM-ID. MERHABA.\n       PROCEDURE DIVISION.\n           DISPLAY \"Merhaba COBOL!\".\n           STOP RUN.\n";
            case "gb:ada": return "with Ada.Text_IO; use Ada.Text_IO;\n\nprocedure Main is\nbegin\n   Put_Line (\"Merhaba Ada!\");\nend Main;\n";
            case "gb:fsharp": return "let kareler = [1..5] |> List.map (fun x -> x * x)\nprintfn \"Merhaba F#! %A\" kareler\n";
            case "gb:vb": return "Module Program\n    Sub Main()\n        Console.WriteLine(\"Merhaba Visual Basic!\")\n    End Sub\nEnd Module\n";
            case "gb:objc": return "#import <stdio.h>\n\nint main(void) {\n    printf(\"Merhaba Objective-C!\\n\");\n    return 0;\n}\n";
            case "gb:raku": return "say 'Merhaba Raku!';\nsay (1..5).map(* ** 2);\n";
            case "gb:odin": return "package main\n\nimport \"core:fmt\"\n\nmain :: proc() {\n    fmt.println(\"Merhaba Odin!\")\n}\n";
            case "gb:mojo": return "def main():\n    print(\"Merhaba Mojo!\")\n";
            case "gb:modula2": return "MODULE Merhaba;\nFROM StrIO IMPORT WriteString, WriteLn;\nBEGIN\n  WriteString(\"Merhaba Modula-2!\"); WriteLn\nEND Merhaba.\n";
            case "gb:vala": return "void main () {\n    print (\"Merhaba Vala!\\n\");\n}\n";
            case "Lua": return "print(\"Merhaba Lua!\")\nfor i = 1, 3 do print(i * i) end\n";
            case "Perl": return "use strict;\nprint \"Merhaba Perl!\\n\";\nprint join(\", \", map { $_ * $_ } 1..5), \"\\n\";\n";
            case "R": return "cat(\"Merhaba R!\\n\")\nprint(summary(c(3, 1, 4, 1, 5, 9)))\n";
            case "Scala": return "object Main extends App {\n  println(\"Merhaba Scala! \" + (1 to 5).map(x => x * x))\n}\n";
            case "Haskell": return "main :: IO ()\nmain = do\n  putStrLn \"Merhaba Haskell!\"\n  print (map (^2) [1..5])\n";
            case "Julia": return "println(\"Merhaba Julia!\")\nprintln([x^2 for x in 1:5])\n";
            case "Zig": return "const std = @import(\"std\");\n\npub fn main() void {\n    std.debug.print(\"Merhaba Zig!\\n\", .{});\n}\n";
            case "Nim": return "echo \"Merhaba Nim!\"\nfor i in 1..3: echo i * i\n";
            case "Pascal": return "program Merhaba;\nbegin\n  writeln('Merhaba Pascal!');\nend.\n";
            case "OCaml": return "let () = print_endline \"Merhaba OCaml!\"\n";
            case "D": return "import std.stdio;\n\nvoid main() {\n    writeln(\"Merhaba D!\");\n}\n";
            case "Groovy": return "println \"Merhaba Groovy!\"\nprintln((1..5).collect { it * it })\n";
            case "Crystal": return "puts \"Merhaba Crystal!\"\nputs (1..5).map { |x| x * x }\n";
            case "Lisp": return "(format t \"Merhaba Lisp!~%\")\n(print (mapcar (lambda (x) (* x x)) '(1 2 3)))\n";
            case "gb:objc++": return "#include <iostream>\n\nint main() {\n    std::cout << \"Merhaba Objective-C++!\" << std::endl;\n}\n";
            case "gb:carbon": return "import Core library \"io\";\n\nfn Run() {\n  Core.Print(42);\n}\n";
            default: return "";
        }
    }

    // ---------------------------------------------------------------- çalıştırma

    public static final class Result {
        public String compile = "", out = "", err = "", status = "", fail;
        public long ms;
    }

    private static String kotlinVersion;

    public static Result run(String lang, String code, String stdin) {
        Result r = new Result();
        long t0 = System.currentTimeMillis();
        try {
            if (KOTLIN.equals(lang)) runKotlin(code, stdin, r);
            else if (lang.startsWith("gb:")) Godbolt.run(lang.substring(3), code, stdin, r);
            else runWandbox(lang, code, stdin, r);
        } catch (Exception e) {
            r.fail = e.getClass().getSimpleName() + ": " + e.getMessage();
        }
        r.ms = System.currentTimeMillis() - t0;
        return r;
    }

    private static Map<String, List<String>> compilers;

    /** Dilin derleyicileri: kararlı sürümler önce, "head" (geliştirme) sürümleri sonra. */
    private static synchronized List<String> compilersFor(String lang) {
        if (compilers == null) {
            try {
                JSONArray a = new JSONArray(http("https://wandbox.org/api/list.json", null));
                Map<String, List<String>> m = new HashMap<>();
                Map<String, List<String>> heads = new HashMap<>();
                for (int i = 0; i < a.length(); i++) {
                    JSONObject o = a.getJSONObject(i);
                    String lg = o.optString("language"), n = o.optString("name");
                    Map<String, List<String>> t = n.contains("head") ? heads : m;
                    if (!t.containsKey(lg)) t.put(lg, new ArrayList<String>());
                    t.get(lg).add(n);
                }
                for (Map.Entry<String, List<String>> e : heads.entrySet()) {
                    if (!m.containsKey(e.getKey())) m.put(e.getKey(), new ArrayList<String>());
                    m.get(e.getKey()).addAll(e.getValue());
                }
                compilers = m;
            } catch (Exception e) {
                List<String> f = new ArrayList<>();
                if (FALLBACK.containsKey(lang)) f.add(FALLBACK.get(lang));
                return f;
            }
        }
        List<String> c = compilers.get(lang);
        if (c == null || c.isEmpty()) {
            c = new ArrayList<>();
            if (FALLBACK.containsKey(lang)) c.add(FALLBACK.get(lang));
        }
        return c;
    }

    /** Wandbox dili -> aynı dilin Compiler Explorer karşılığı (Wandbox sunucu hatası verirse yedek). */
    private static final Map<String, String> GB_FALLBACK = new HashMap<>();
    static {
        String[] f = {"Swift", "swift", "Crystal", "crystal", "D", "d", "Pascal", "pascal", "OCaml", "ocaml", "Zig", "zig",
                "Haskell", "haskell", "Nim", "nim", "Julia", "julia", "Scala", "scala", "Python", "python", "Ruby", "ruby",
                "Rust", "rust", "Go", "go", "C", "c", "C++", "c++", "Java", "java", "C#", "csharp", "TypeScript", "typescript",
                "Lua", "lua", "Perl", "perl"};
        for (int i = 0; i < f.length; i += 2) GB_FALLBACK.put(f[i], f[i + 1]);
    }

    /** Sunucunun kendi arızası mı (kodun hatası değil)? */
    static boolean infraFailure(Result r) {
        if (r.fail != null) return r.fail.contains("HTTP 5") || r.fail.contains("HTTP 429") || r.fail.contains("timeout") || r.fail.contains("Timeout");
        String all = r.err + r.compile;
        return all.contains("OCI runtime error") || all.contains("catatonit") || all.contains("Resource temporarily unavailable")
                || all.contains("error while loading shared libraries") || all.contains("File size limit")
                || ("127".equals(r.status) && r.out.isEmpty());
    }

    private static void runWandbox(String lang, String code, String stdin, Result r) throws Exception {
        try {
            runWandbox0(lang, code, stdin, r);
        } catch (Exception e) {
            r.fail = e.getClass().getSimpleName() + ": " + e.getMessage();
        }
        String gb = GB_FALLBACK.get(lang);
        if (gb != null && infraFailure(r)) {
            Result g = new Result();
            try {
                Godbolt.run(gb, code, stdin, g);
                r.fail = null;
                r.out = g.out;
                r.err = g.err;
                r.status = g.status;
                r.compile = "(wandbox.org yanıt vermedi, godbolt.org kullanıldı)\n" + g.compile;
                return;
            } catch (Exception ignored) {}
        }
        if (r.fail != null) throw new IOException(r.fail);
    }

    private static void runWandbox0(String lang, String code, String stdin, Result r) throws Exception {
        List<String> cs = compilersFor(lang);
        if (cs.isEmpty()) throw new IOException(lang + " için derleyici bulunamadı");
        if ("Java".equals(lang)) {
            // Wandbox dosyayı prog.java diye kaydeder; üst seviye "public class" derlenmez.
            code = Pattern.compile("^(\\s*)public\\s+((?:final\\s+|abstract\\s+|sealed\\s+)?(?:class|interface|enum|record)\\b)", Pattern.MULTILINE)
                    .matcher(code).replaceAll("$1$2");
        }
        Exception last = null;
        // Sunucu tarafı bir derleyici bozuksa sıradakini dene (en fazla 3).
        for (int i = 0; i < Math.min(3, cs.size()); i++) {
            JSONObject req = new JSONObject();
            req.put("compiler", cs.get(i));
            req.put("code", code);
            req.put("stdin", stdin == null ? "" : stdin);
            req.put("save", false);
            JSONObject j;
            try {
                j = new JSONObject(http("https://wandbox.org/api/compile.json", req.toString()));
            } catch (IOException e) {
                last = e;
                if (String.valueOf(e.getMessage()).startsWith("HTTP 5")) continue;
                throw e;
            }
            r.compile = cs.get(i) + "\n" + j.optString("compiler_message");
            r.out = j.optString("program_output");
            r.err = j.optString("program_error");
            String sig = j.optString("signal");
            r.status = j.optString("status") + (sig.isEmpty() ? "" : " (" + sig + ")");
            String all = r.err + r.compile;
            if (all.contains("failed to exec pid1") || all.contains("OCI runtime error")
                    || ("126".equals(j.optString("status")) && r.out.isEmpty())) continue;
            return;
        }
        if (last != null) throw last;
    }

    private static synchronized String kotlinVersion() {
        if (kotlinVersion == null) {
            try {
                JSONArray a = new JSONArray(http("https://api.kotlinlang.org/versions", null));
                for (int i = 0; i < a.length(); i++)
                    if (a.getJSONObject(i).optBoolean("latestStable")) kotlinVersion = a.getJSONObject(i).getString("version");
            } catch (Exception ignored) {}
            if (kotlinVersion == null) kotlinVersion = "2.1.21";
        }
        return kotlinVersion;
    }

    private static void runKotlin(String code, String stdin, Result r) throws Exception {
        JSONObject f = new JSONObject();
        f.put("name", "File.kt");
        f.put("text", code);
        f.put("publicId", "");
        JSONObject req = new JSONObject();
        req.put("args", "");
        req.put("files", new JSONArray().put(f));
        req.put("confType", "java");
        String ver = kotlinVersion();
        JSONObject j = new JSONObject(http("https://api.kotlinlang.org/api/" + ver + "/compiler/run", req.toString()));
        StringBuilder comp = new StringBuilder();
        boolean hasError = false;
        JSONObject errs = j.optJSONObject("errors");
        if (errs != null) {
            Iterator<String> it = errs.keys();
            while (it.hasNext()) {
                String file = it.next();
                JSONArray a = errs.optJSONArray(file);
                if (a == null) continue;
                for (int i = 0; i < a.length(); i++) {
                    JSONObject e = a.getJSONObject(i);
                    String sev = e.optString("severity");
                    if ("ERROR".equals(sev)) hasError = true;
                    JSONObject st = e.optJSONObject("interval") != null ? e.getJSONObject("interval").optJSONObject("start") : null;
                    String pos = st == null ? "" : ":" + (st.optInt("line") + 1) + ":" + (st.optInt("ch") + 1);
                    comp.append(file).append(pos).append(": ").append(sev).append(": ").append(e.optString("message")).append('\n');
                }
            }
        }
        r.compile = "Kotlin " + ver + "\n" + comp;
        StringBuilder out = new StringBuilder(), err = new StringBuilder();
        Matcher m = Pattern.compile("<(outStream|errStream)>(.*?)</\\1>", Pattern.DOTALL).matcher(j.optString("text"));
        while (m.find()) (m.group(1).equals("outStream") ? out : err).append(unescape(m.group(2)));
        JSONObject ex = j.optJSONObject("exception");
        if (ex != null) {
            err.append("Exception: ").append(ex.optString("fullName")).append(": ").append(ex.optString("message")).append('\n');
            JSONArray st = ex.optJSONArray("stackTrace");
            if (st != null) for (int i = 0; i < st.length(); i++) {
                JSONObject s = st.getJSONObject(i);
                String cls = s.optString("className");
                if (cls.startsWith("jdk.") || cls.startsWith("java.lang.reflect") || cls.startsWith("sun.")) continue;
                err.append("    at ").append(cls).append('.').append(s.optString("methodName"))
                        .append('(').append(s.optString("fileName")).append(':').append(s.optInt("lineNumber")).append(")\n");
            }
        }
        r.out = out.toString();
        r.err = err.toString();
        r.status = hasError ? "derleme hatası" : ex != null ? "1" : "0";
        if (stdin != null && !stdin.isEmpty()) r.compile += "Not: Kotlin sunucusu girdi (stdin) desteklemiyor.\n";
    }

    private static String unescape(String s) {
        return s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&#39;", "'").replace("&amp;", "&");
    }

    public static String http(String url, String jsonBody) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(120000);
        c.setRequestProperty("User-Agent", "scp-android");
        c.setRequestProperty("Accept", "application/json");
        if (jsonBody != null) {
            c.setDoOutput(true);
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            try (OutputStream o = c.getOutputStream()) { o.write(jsonBody.getBytes("UTF-8")); }
        }
        int code = c.getResponseCode();
        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
        String body = in == null ? "" : new String(readAll(in, 32 << 20), "UTF-8");
        if (code >= 400) throw new IOException("HTTP " + code + " " + body);
        return body;
    }

    public static byte[] readAll(InputStream in) throws IOException {
        return readAll(in, 64 << 20);
    }

    /** En fazla max bayt oku; daha büyükse hata ver (çok büyük dosyalar uygulamayı çökertmesin). */
    public static byte[] readAll(InputStream in, int max) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) {
                o.write(b, 0, n);
                if (o.size() > max) throw new IOException("dosya çok büyük (en fazla " + (max >> 20) + " MB)");
            }
            return o.toByteArray();
        } finally {
            in.close();
        }
    }

    // ---------------------------------------------------------------- HTML

    public static String esc(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private static final String CSS = "<meta name='viewport' content='width=device-width,initial-scale=1'><style>"
            + "body{background:#0d1117;color:#e6edf3;font:14px/1.45 monospace;margin:0;padding:12px}"
            + ".h{color:#8b949e;font-size:12px;margin-bottom:10px;font-family:sans-serif}"
            + "pre{white-space:pre-wrap;word-wrap:break-word;margin:0 0 10px;padding:10px;border-radius:8px;background:#161b22}"
            + ".c{color:#d29922;font-size:12px}.e{color:#ff7b72}.ok{color:#3fb950}.bad{color:#ff7b72}"
            + ".sp{width:36px;height:36px;border:4px solid #30363d;border-top-color:#2f81f7;border-radius:50%;animation:r 1s linear infinite;margin:40px auto 16px}"
            + "@keyframes r{to{transform:rotate(360deg)}}.ctr{text-align:center;font-family:sans-serif;color:#8b949e}"
            + "</style>";

    public static String loadingPage(String lang) {
        return "<!doctype html><html><head>" + CSS + "</head><body><div class='sp'></div><div class='ctr'>"
                + esc(name(lang)) + " kodu çalıştırılıyor…<br><small>(çevrimiçi derleyici, internet gerekir)</small></div></body></html>";
    }

    public static String resultPage(String lang, Result r) {
        StringBuilder b = new StringBuilder("<!doctype html><html><head>").append(CSS).append("</head><body>");
        if (r.fail != null) {
            String hint = r.fail.contains("HTTP 429") ? "Derleme sunucusu çok yoğun (çok fazla istek). Bir dakika bekleyip tekrar dene."
                    : "İnternet bağlantını kontrol et ve tekrar dene.";
            b.append("<pre class='e'>Çalıştırılamadı.\n\n").append(esc(r.fail))
                    .append("\n\n").append(hint).append("</pre>");
        } else {
            boolean ok = "0".equals(r.status);
            b.append("<div class='h'>").append(esc(name(lang))).append(" · ").append(String.format("%.1f", r.ms / 1000.0))
                    .append(" sn · <span class='").append(ok ? "ok" : "bad").append("'>")
                    .append(ok ? "başarılı" : "çıkış: " + esc(r.status)).append("</span></div>");
            if (r.compile != null && !r.compile.trim().isEmpty()) b.append("<pre class='c'>").append(esc(r.compile.trim())).append("</pre>");
            if (!r.out.isEmpty()) b.append("<pre>").append(esc(r.out)).append("</pre>");
            if (!r.err.isEmpty()) b.append("<pre class='e'>").append(esc(r.err)).append("</pre>");
            if (r.out.isEmpty() && r.err.isEmpty()) b.append("<pre class='c'>(çıktı yok)</pre>");
        }
        return b.append("</body></html>").toString();
    }

    /** Tarayıcı JavaScript'ini console çıktısı gösteren bir sayfaya sar. */
    public static String wrapJs(String code) {
        return "<!doctype html><html><head>" + CSS + "<style>.l{white-space:pre-wrap;border-bottom:1px solid #21262d;padding:4px 0}.w{color:#d29922}</style></head><body><div id='__o'></div><script>"
                + "(function(){var o=document.getElementById('__o');function f(c,a){var d=document.createElement('div');d.className='l '+c;"
                + "d.textContent=Array.prototype.map.call(a,function(x){try{return (x&&typeof x==='object')?JSON.stringify(x,null,2):String(x)}catch(e){return String(x)}}).join(' ');o.appendChild(d)}"
                + "console.log=console.info=console.debug=function(){f('',arguments)};console.warn=function(){f('w',arguments)};console.error=function(){f('e',arguments)};"
                + "window.onerror=function(m,s,l){f('e',['Hata: '+m+' (satır '+l+')'])}})();</script><script>\n"
                + code.replaceAll("(?i)</script", "<\\\\/script") + "\n</script></body></html>";
    }

    private static String jsString(String s) {
        return JSONObject.quote(s).replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
    }

    public static String markdownPage(String md) {
        String lib = markedJs == null ? "" : markedJs.replaceAll("(?i)</script", "<\\\\/script");
        return "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><style>"
                + "body{font:16px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;max-width:820px;margin:0 auto;padding:16px;color:#1f2328;background:#fff}"
                + "pre{background:#f6f8fa;padding:12px;border-radius:8px;overflow:auto}code{background:#f6f8fa;padding:2px 4px;border-radius:4px;font-size:90%}"
                + "pre code{padding:0;background:none}table{border-collapse:collapse}td,th{border:1px solid #d0d7de;padding:6px 12px}"
                + "blockquote{border-left:4px solid #d0d7de;margin:0;padding:0 12px;color:#59636e}img{max-width:100%}"
                + "@media(prefers-color-scheme:dark){body{background:#0d1117;color:#e6edf3}pre,code{background:#161b22}td,th{border-color:#30363d}a{color:#58a6ff}}"
                + "</style></head><body><div id='c'></div><script>" + lib + "</script><script>"
                + "var md=" + jsString(md) + ";var c=document.getElementById('c');"
                + "if(window.marked){c.innerHTML=marked.parse(md);}else{var p=document.createElement('pre');p.textContent=md;c.appendChild(p);}"
                + "</script></body></html>";
    }

    public static String jsonPage(String json) {
        return "<!doctype html><html><head>" + CSS + "<style>.k{color:#79c0ff}.s{color:#a5d6ff}.n{color:#ffa657}.b{color:#ff7b72}.z{color:#8b949e}</style></head><body><div class='h' id='h'></div><pre id='o'></pre><script>"
                + "var src=" + jsString(json) + ";var o=document.getElementById('o'),h=document.getElementById('h');"
                + "function e(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;')}"
                + "try{var v=JSON.parse(src);var t=JSON.stringify(v,null,2);h.innerHTML=\"<span class='ok'>Geçerli JSON</span> · \"+t.split('\\n').length+' satır';"
                + "o.innerHTML=e(t).replace(/(\"(?:\\\\.|[^\"\\\\])*\")(\\s*:)?|\\b(true|false)\\b|\\bnull\\b|-?\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?/g,function(m,s,c,b){"
                + "if(s)return c?\"<span class='k'>\"+s+'</span>'+c:\"<span class='s'>\"+s+'</span>';if(b)return \"<span class='b'>\"+m+'</span>';if(m==='null')return \"<span class='z'>null</span>\";return \"<span class='n'>\"+m+'</span>';});}"
                + "catch(x){h.innerHTML=\"<span class='bad'>Geçersiz JSON</span>\";o.className='e';o.textContent=x.message;}"
                + "</script></body></html>";
    }

    /** Yerel diller için WebView'a verilecek HTML; uzaktakiler için null. */
    public static String localHtml(String lang, String code) {
        if (HTML.equals(lang)) return code;
        if (JS.equals(lang)) return wrapJs(code);
        if (MD.equals(lang)) return markdownPage(code);
        if (JSON.equals(lang)) return jsonPage(code);
        return null;
    }

    /** Bir parçayı HTML'nin en başına (varsa DOCTYPE'tan sonra) ekler; DOCTYPE'ın önüne koymak sayfayı "quirks" moduna sokar. */
    public static String injectHead(String html, String piece) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("^\\s*(<!--[\\s\\S]*?-->\\s*)*<!doctype[^>]*>", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(html);
        if (m.find()) return html.substring(0, m.end()) + piece + html.substring(m.end());
        return piece + html;
    }
}
