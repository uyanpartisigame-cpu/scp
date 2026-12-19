package com.scp.core;

import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Sayfalardaki speechSynthesis (sesli okuma) isteklerini Android'in TextToSpeech motoruna iletir.
 * Mesajlar JSON: {op:"speak"|"stop"|"voices", ...}; olaylar {ev:"start"|"boundary"|"end"|"error"|"voices", ...}.
 */
public class Speech {
    public interface Sink { void event(String json); }
    public interface Notice { void show(String msg); }

    private static final int MAX_TEXT = 200_000;
    private final Sink sink;
    private final Notice notice;
    private TextToSpeech tts;
    private boolean ready, failed;
    private final List<JSONObject> waiting = new ArrayList<>();
    private int curId = -1, chunks;
    private int[] offsets = new int[0];
    private String warnedLang = "";

    public Speech(Context c, Sink sink, Notice notice) {
        this.sink = sink;
        this.notice = notice;
        tts = new TextToSpeech(c.getApplicationContext(), status -> {
            synchronized (Speech.this) {
                if (status == TextToSpeech.SUCCESS) ready = true; else failed = true;
            }
            if (failed && notice != null) notice.show("Telefonda metin okuma motoru bulunamadı. Ayarlar → Erişilebilirlik → Metin okuma çıkışı'ndan bir motor (ör. Google Konuşma Hizmetleri) seçin.");
            List<JSONObject> w;
            synchronized (Speech.this) { w = new ArrayList<>(waiting); waiting.clear(); }
            for (JSONObject j : w) handle(j);
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String uid) {
                int[] p = parse(uid);
                if (p != null && p[1] == 0) emit("start", p[0], null);
            }
            @Override public void onDone(String uid) {
                int[] p = parse(uid);
                if (p != null && p[1] == p[2] - 1) emit("end", p[0], null);
            }
            @Override public void onError(String uid) { onError(uid, -1); }
            @Override public void onError(String uid, int code) {
                int[] p = parse(uid);
                if (p != null) emit("error", p[0], code == TextToSpeech.ERROR_NETWORK || code == TextToSpeech.ERROR_NETWORK_TIMEOUT ? "network" : "synthesis-failed");
            }
            @Override public void onStop(String uid, boolean interrupted) { }
            @Override public void onRangeStart(String uid, int start, int end, int frame) {
                int[] p = parse(uid);
                if (p == null) return;
                int off;
                synchronized (Speech.this) {
                    if (p[0] != curId || p[1] >= offsets.length) return;
                    off = offsets[p[1]];
                }
                try {
                    sink.event(new JSONObject().put("ev", "boundary").put("id", p[0])
                            .put("start", off + start).put("end", off + end).toString());
                } catch (Exception ignored) { }
            }
        });
    }

    /** uid = "id:parça:parçaSayısı" */
    private int[] parse(String uid) {
        try {
            String[] s = uid.split(":");
            return new int[]{Integer.parseInt(s[0]), Integer.parseInt(s[1]), Integer.parseInt(s[2])};
        } catch (Exception e) { return null; }
    }

    private void emit(String ev, int id, String error) {
        try {
            JSONObject j = new JSONObject().put("ev", ev).put("id", id);
            if (error != null) j.put("error", error);
            sink.event(j.toString());
        } catch (Exception ignored) { }
    }

    public void handle(JSONObject j) {
        synchronized (this) {
            if (tts == null) return;
            if (!ready && !failed) { if (waiting.size() < 100) waiting.add(j); return; }
        }
        String op = j.optString("op");
        if (failed) {
            if ("speak".equals(op)) emit("error", j.optInt("id"), "synthesis-unavailable");
            else if ("voices".equals(op)) sendVoices();
            return;
        }
        try {
            if ("voices".equals(op)) sendVoices();
            else if ("stop".equals(op)) { synchronized (this) { curId = -1; } tts.stop(); }
            else if ("speak".equals(op)) speak(j);
        } catch (Throwable t) {
            emit("error", j.optInt("id"), "synthesis-failed");
        }
    }

    private void speak(JSONObject j) {
        int id = j.optInt("id");
        String text = j.optString("text");
        if (text.length() > MAX_TEXT) text = text.substring(0, MAX_TEXT);
        tts.stop();
        Voice voice = null;
        String vn = j.optString("voice");
        if (!vn.isEmpty()) {
            Set<Voice> vs = tts.getVoices();
            if (vs != null) for (Voice v : vs) if (v.getName().equals(vn)) { voice = v; break; }
        }
        if (voice != null) tts.setVoice(voice);
        else {
            String lang = j.optString("lang");
            Locale loc = lang.isEmpty() ? Locale.getDefault() : Locale.forLanguageTag(lang.replace('_', '-'));
            int r = tts.setLanguage(loc);
            if (r < 0) {
                if (notice != null && !lang.equals(warnedLang)) {
                    warnedLang = lang;
                    notice.show("Bu dil için ses paketi yok (" + loc.getDisplayName() + "). Ayarlar → Erişilebilirlik → Metin okuma çıkışı'ndan indirebilirsin.");
                }
                tts.setLanguage(Locale.getDefault());
            }
        }
        tts.setSpeechRate(clamp((float) j.optDouble("rate", 1), 0.1f, 10f));
        tts.setPitch(clamp((float) j.optDouble("pitch", 1), 0.1f, 2f));
        Bundle p = new Bundle();
        p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, clamp((float) j.optDouble("volume", 1), 0f, 1f));

        // Uzun metinler motorun sınırına göre cümle sınırlarından bölünür.
        int max = Math.max(200, Math.min(TextToSpeech.getMaxSpeechInputLength() - 10, 3900));
        List<Integer> starts = new ArrayList<>();
        List<String> parts = new ArrayList<>();
        int i = 0;
        while (i < text.length()) {
            int end = Math.min(text.length(), i + max);
            if (end < text.length()) {
                int cut = -1;
                for (int k = end - 1; k > i + max / 2; k--) {
                    char ch = text.charAt(k);
                    if (ch == '.' || ch == '!' || ch == '?' || ch == '\n' || ch == '…') { cut = k + 1; break; }
                }
                if (cut < 0) for (int k = end - 1; k > i + max / 2; k--) if (Character.isWhitespace(text.charAt(k))) { cut = k + 1; break; }
                if (cut > 0) end = cut;
            }
            starts.add(i);
            parts.add(text.substring(i, end));
            i = end;
        }
        if (parts.isEmpty()) { starts.add(0); parts.add(" "); }
        synchronized (this) {
            curId = id;
            chunks = parts.size();
            offsets = new int[chunks];
            for (int k = 0; k < chunks; k++) offsets[k] = starts.get(k);
        }
        for (int k = 0; k < parts.size(); k++) {
            int r = tts.speak(parts.get(k), k == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, p, id + ":" + k + ":" + parts.size());
            if (r != TextToSpeech.SUCCESS) { emit("error", id, "synthesis-failed"); tts.stop(); return; }
        }
    }

    private void sendVoices() {
        JSONArray a = new JSONArray();
        try {
            Set<Voice> vs = failed ? null : tts.getVoices();
            Voice def = failed ? null : tts.getDefaultVoice();
            if (vs != null) {
                List<Voice> list = new ArrayList<>(vs);
                list.sort((x, y) -> x.getName().compareTo(y.getName()));
                for (Voice v : list) {
                    Set<String> f = v.getFeatures();
                    if (f != null && f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    a.put(new JSONObject().put("name", v.getName()).put("lang", v.getLocale().toLanguageTag())
                            .put("local", !v.isNetworkConnectionRequired())
                            .put("def", def != null && def.getName().equals(v.getName())));
                }
            }
            sink.event(new JSONObject().put("ev", "voices").put("voices", a).toString());
        } catch (Exception ignored) { }
    }

    private static float clamp(float v, float lo, float hi) {
        if (Float.isNaN(v)) return 1f;
        return Math.max(lo, Math.min(hi, v));
    }

    public void stop() {
        synchronized (this) { curId = -1; }
        if (tts != null && ready) tts.stop();
    }

    public void shutdown() {
        synchronized (this) { if (tts == null) return; }
        tts.stop();
        tts.shutdown();
        synchronized (this) { tts = null; }
    }
}
