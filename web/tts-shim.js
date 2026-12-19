/* scp: Sesli okuma (Web Speech API: speechSynthesis) desteği.
   Android WebView'da speechSynthesis yoktur; bu dosya onu Android'in kendi
   metin okuma (TextToSpeech) motoruyla sağlar. Tarayıcıda zaten varsa hiçbir şey yapmaz. */
(function () {
  "use strict";
  if (window.speechSynthesis && window.SpeechSynthesisUtterance) return;
  var W = window, voices = [], queue = [], cur = null, seq = 0, pausedAt = -1;
  var send;
  if (typeof W.ScpTts !== "undefined" && W.ScpTts.post) {
    send = function (m) { W.ScpTts.post(JSON.stringify(m)); };
  } else if (W.parent !== W) {
    send = function (m) { W.parent.postMessage({ scpTts: m }, "*"); };
  } else return;

  function Voice(v) {
    this.voiceURI = v.name; this.name = v.name; this.lang = v.lang;
    this.localService = !!v.local; this["default"] = !!v.def;
  }
  function setVoices(list) {
    voices = (list || []).map(function (v) { return new Voice(v); });
  }
  if (W.__scpTtsVoices) setVoices(W.__scpTtsVoices);

  function ev(type, target, extra) {
    var e = new Event(type);
    Object.defineProperty(e, "target", { value: target });
    Object.defineProperty(e, "currentTarget", { value: target });
    for (var k in extra || {}) Object.defineProperty(e, k, { value: extra[k] });
    return e;
  }
  function fire(t, type, extra) {
    var e = ev(type, t, extra);
    try { if (typeof t["on" + type] === "function") t["on" + type](e); } catch (x) { setTimeout(function () { throw x; }); }
    t.dispatchEvent(e);
  }

  function Utterance(text) {
    var t = new EventTarget();
    Object.setPrototypeOf(t, Utterance.prototype);
    t.text = text == null ? "" : String(text);
    t.lang = ""; t.voice = null; t.volume = 1; t.rate = 1; t.pitch = 1;
    t.onstart = t.onend = t.onerror = t.onpause = t.onresume = t.onboundary = t.onmark = null;
    return t;
  }
  Utterance.prototype = Object.create(EventTarget.prototype);
  Utterance.prototype.constructor = Utterance;

  var synth = new EventTarget();
  synth.onvoiceschanged = null;
  var state = { speaking: false, paused: false };

  function base(u) { return { charIndex: 0, charLength: 0, elapsedTime: 0, name: "", utterance: u }; }

  function next() {
    if (cur || state.paused) return;
    var u = queue.shift();
    if (!u) { state.speaking = false; return; }
    start(u, 0);
  }
  function start(u, from) {
    cur = { u: u, id: ++seq, from: from, t0: Date.now(), started: from > 0 };
    state.speaking = true;
    var lang = u.lang || (u.voice && u.voice.lang) || document.documentElement.lang || navigator.language || "";
    var text = u.text.slice(from);
    if (!text.trim()) { cur = null; fire(u, "start", base(u)); fire(u, "end", base(u)); next(); return; }
    send({ op: "speak", id: cur.id, text: text, lang: lang, voice: u.voice ? u.voice.name : "",
           rate: +u.rate || 1, pitch: +u.pitch || 1, volume: u.volume == null ? 1 : +u.volume });
  }

  function onEvent(m) {
    if (!m || typeof m !== "object") return;
    if (m.ev === "voices") {
      setVoices(m.voices);
      fire(synth, "voiceschanged", {});
      return;
    }
    if (!cur || m.id !== cur.id) return;
    var u = cur.u, b = base(u);
    b.elapsedTime = Date.now() - cur.t0;
    if (m.ev === "start") {
      if (!cur.started) { cur.started = true; fire(u, "start", b); }
    } else if (m.ev === "boundary") {
      b.charIndex = cur.from + (m.start | 0);
      b.charLength = Math.max(0, (m.end | 0) - (m.start | 0));
      b.name = "word";
      cur.last = b.charIndex;
      fire(u, "boundary", b);
    } else if (m.ev === "end") {
      cur = null;
      b.charIndex = u.text.length;
      fire(u, "end", b);
      next();
    } else if (m.ev === "error") {
      cur = null;
      b.error = m.error || "synthesis-failed";
      fire(u, "error", b);
      next();
    }
  }
  W.__scpTtsEv = onEvent;
  W.addEventListener("message", function (e) {
    if (e.source === W.parent && e.data && e.data.scpTtsEv) onEvent(e.data.scpTtsEv);
  });

  synth.speak = function (u) {
    if (!(u instanceof Utterance)) throw new TypeError("speechSynthesis.speak: SpeechSynthesisUtterance gerekli");
    queue.push(u);
    state.speaking = true;
    next();
  };
  synth.cancel = function () {
    var q = queue; queue = [];
    var c = cur; cur = null;
    state.paused = false; pausedAt = -1;
    state.speaking = false;
    send({ op: "stop" });
    if (c) { var b = base(c.u); b.error = "interrupted"; fire(c.u, "error", b); }
    q.forEach(function (u) { var b = base(u); b.error = "canceled"; fire(u, "error", b); });
  };
  synth.pause = function () {
    if (state.paused || !cur) { state.paused = true; return; }
    state.paused = true;
    var c = cur; cur = null;
    pausedAt = c.last != null ? c.last : c.from;
    queue.unshift(c.u);
    c.u.__scpResume = pausedAt;
    send({ op: "stop" });
    fire(c.u, "pause", base(c.u));
  };
  synth.resume = function () {
    if (!state.paused) return;
    state.paused = false;
    var u = queue[0];
    if (u && u.__scpResume != null) {
      queue.shift();
      var from = u.__scpResume; delete u.__scpResume;
      fire(u, "resume", base(u));
      start(u, from);
    } else next();
  };
  synth.getVoices = function () { return voices.slice(); };
  Object.defineProperty(synth, "speaking", { get: function () { return state.speaking; } });
  Object.defineProperty(synth, "pending", { get: function () { return queue.length > 0; } });
  Object.defineProperty(synth, "paused", { get: function () { return state.paused; } });

  function def(n, v) {
    try { Object.defineProperty(W, n, { value: v, configurable: true, writable: true }); } catch (x) { W[n] = v; }
  }
  def("speechSynthesis", synth);
  def("SpeechSynthesisUtterance", Utterance);
  if (!W.SpeechSynthesisEvent) def("SpeechSynthesisEvent", Event);
  if (!W.SpeechSynthesisErrorEvent) def("SpeechSynthesisErrorEvent", Event);
  if (!W.SpeechSynthesisVoice) def("SpeechSynthesisVoice", Voice);
  if (!voices.length) send({ op: "voices" });
})();
