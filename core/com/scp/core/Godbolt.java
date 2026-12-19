package com.scp.core;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Compiler Explorer (godbolt.org) ile çalıştırma: Ada, COBOL, Fortran, F#, Dart ... */
final class Godbolt {
    private Godbolt() {}

    private static final String API = "https://godbolt.org/api/";
    /** Deneme, geliştirme ve ARM sürümlerini eliyoruz; en yeni kararlı x86 sürümünü seçiyoruz. */
    private static final Pattern BAD = Pattern.compile("assert|trunk|snapshot|nightly|dev$|ildasm|ilspy|crossgen2|arm|rc\\d|b\\d$|mono|static-analysis");
    private static final Pattern NUM = Pattern.compile("\\d+");
    private static Map<String, List<String>> cache;

    private static List<Integer> ver(String s) {
        List<Integer> v = new ArrayList<>();
        Matcher m = NUM.matcher(s);
        while (m.find()) {
            try { v.add(Integer.parseInt(m.group())); } catch (NumberFormatException e) { v.add(Integer.MAX_VALUE); }
        }
        return v;
    }

    private static int cmp(List<Integer> a, List<Integer> b) {
        for (int i = 0; i < Math.min(a.size(), b.size()); i++) {
            int c = Integer.compare(a.get(i), b.get(i));
            if (c != 0) return c;
        }
        return Integer.compare(a.size(), b.size());
    }

    static synchronized List<String> compilers(String lang) throws Exception {
        if (cache == null) {
            JSONArray a = new JSONArray(Engine.http(API + "compilers?fields=id,lang,supportsExecute,semver", null));
            Map<String, List<String[]>> good = new HashMap<>(), rest = new HashMap<>();
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                if (!o.optBoolean("supportsExecute")) continue;
                String id = o.optString("id"), lg = o.optString("lang"), sv = o.optString("semver");
                Map<String, List<String[]>> t = BAD.matcher(id).find() ? rest : good;
                if (!t.containsKey(lg)) t.put(lg, new ArrayList<String[]>());
                t.get(lg).add(new String[]{id, sv.isEmpty() ? id : sv});
            }
            Map<String, List<String>> m = new HashMap<>();
            for (String lg : good.keySet()) m.put(lg, sorted(good.get(lg)));
            for (String lg : rest.keySet()) {
                if (!m.containsKey(lg)) m.put(lg, new ArrayList<String>());
                m.get(lg).addAll(sorted(rest.get(lg)));
            }
            cache = m;
        }
        List<String> c = cache.get(lang);
        return c == null ? Collections.<String>emptyList() : c;
    }

    private static List<String> sorted(List<String[]> l) {
        Collections.sort(l, (x, y) -> cmp(ver(y[1]), ver(x[1])));
        List<String> ids = new ArrayList<>();
        for (String[] s : l) ids.add(s[0]);
        return ids;
    }

    private static String lines(JSONObject o, String key) {
        JSONArray a = o == null ? null : o.optJSONArray(key);
        if (a == null) return "";
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i);
            if (x != null) b.append(x.optString("text")).append('\n');
        }
        return b.toString();
    }

    static void run(String lang, String code, String stdin, Engine.Result r) throws Exception {
        List<String> ids = compilers(lang);
        if (ids.isEmpty()) throw new IOException(lang + " için derleyici bulunamadı");
        IOException last = null;
        for (int i = 0; i < Math.min(2, ids.size()); i++) {
            JSONObject exec = new JSONObject().put("args", new JSONArray()).put("stdin", stdin == null ? "" : stdin);
            JSONObject opts = new JSONObject()
                    .put("userArguments", "")
                    .put("executeParameters", exec)
                    .put("compilerOptions", new JSONObject().put("executorRequest", true).put("skipAsm", true))
                    .put("filters", new JSONObject().put("execute", true))
                    .put("tools", new JSONArray())
                    .put("libraries", new JSONArray());
            JSONObject req = new JSONObject().put("source", code).put("options", opts).put("lang", lang)
                    .put("allowStoreCodeDebug", false);
            JSONObject j;
            try {
                j = new JSONObject(Engine.http(API + "compiler/" + ids.get(i) + "/compile", req.toString()));
            } catch (IOException e) {
                last = e;
                if (String.valueOf(e.getMessage()).startsWith("HTTP 5")) continue;
                throw e;
            }
            JSONObject build = j.optJSONObject("buildResult");
            boolean ran = j.optBoolean("didExecute");
            String buildMsg = (lines(build, "stdout") + lines(build, "stderr")).trim();
            r.out = lines(j, "stdout");
            r.err = lines(j, "stderr");
            if (!ran) {
                r.status = "derleme hatası";
                r.compile = ids.get(i) + "\n" + buildMsg;
                if (r.err.trim().equals(buildMsg)) r.err = "";
            } else {
                r.status = String.valueOf(j.optInt("code"));
                r.compile = ids.get(i) + ("0".equals(r.status) || buildMsg.isEmpty() ? "" : "\n" + buildMsg);
            }
            return;
        }
        if (last != null) throw last;
    }
}
