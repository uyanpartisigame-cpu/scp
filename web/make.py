# scp.template.html + langs.json + tts-shim.js -> scp.html
import json, pathlib
w = pathlib.Path(__file__).parent
t = (w / "scp.template.html").read_text(encoding="utf-8")
langs = (w / "langs.json").read_text(encoding="utf-8").replace("</", "<\\/")
shim = json.dumps((w / "tts-shim.js").read_text(encoding="utf-8")).replace("</", "<\\/")
t = t.replace("/*@LANGS@*/", langs, 1)
t = t.replace("/*@TTS@*/", "window.SCP_TTS_SHIM = " + shim + ";", 1)
(w / "scp.html").write_text(t, encoding="utf-8")
print("scp.html", len(t))
