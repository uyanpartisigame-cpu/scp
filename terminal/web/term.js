/* Terminal ekranı: xterm.js çizer, N (Android) kabuğa bağlar. Klavye girdisi TermView.java'dan T.text/T.key ile gelir. */
'use strict';
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var tabs = {}, cur = 0, size = 14, mods = { ctrl: false, alt: false };

  function bytes(b64) {
    var s = atob(b64), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function active() { return tabs[cur]; }

  function fit(id) {
    var t = tabs[id];
    if (!t) return;
    t.fit.fit();
    N.resize(id, t.term.rows, t.term.cols);
  }

  function select(id) {
    cur = id;
    for (var k in tabs) {
      tabs[k].box.classList.toggle('on', +k === id);
      tabs[k].tab.classList.toggle('on', +k === id);
    }
    if (tabs[id]) { tabs[id].tab.scrollIntoView(); fit(id); }
  }

  var T = window.T = {
    add: function (id, old) {
      if (tabs[id]) return;
      var term = new Terminal({
        fontSize: size, fontFamily: 'monospace', scrollback: 5000, cursorBlink: false, cursorInactiveStyle: 'block',
        theme: { background: '#0d1117', foreground: '#e6edf3', cursor: '#3fb950', cursorAccent: '#0d1117', selectionBackground: '#264f78',
          black: '#484f58', red: '#ff7b72', green: '#3fb950', yellow: '#d29922', blue: '#58a6ff', magenta: '#bc8cff', cyan: '#39c5cf', white: '#b1bac4',
          brightBlack: '#6e7681', brightRed: '#ffa198', brightGreen: '#56d364', brightYellow: '#e3b341', brightBlue: '#79c0ff', brightMagenta: '#d2a8ff', brightCyan: '#56d4dd', brightWhite: '#fff' }
      });
      var f = new FitAddon.FitAddon(), box = document.createElement('div'), tab = document.createElement('div');
      box.className = 'term';
      $('terms').appendChild(box);
      term.loadAddon(f);
      term.open(box);
      if (term.textarea) term.textarea.disabled = true; // klavye TermView'de
      tab.className = 'tab';
      var name = document.createElement('span'), x = document.createElement('button');
      name.textContent = 'Terminal ' + id;
      x.textContent = '✕';
      x.setAttribute('aria-label', 'Sekmeyi kapat');
      tab.appendChild(name); tab.appendChild(x);
      tab.onclick = function () { select(id); };
      x.onclick = function (e) { e.stopPropagation(); N.close(id); };
      $('list').appendChild(tab);
      var t = tabs[id] = { term: term, fit: f, box: box, tab: tab, replay: true, ended: false };
      term.onData(function (d) { if (!t.replay) N.input(id, d); }); // terminalin sorgulara verdiği yanıtlar
      term.onTitleChange(function (s) { name.textContent = s || 'Terminal ' + id; });
      select(id);
      // Eski çıktı yeniden oynatılırken içindeki sorgulara yeniden yanıt verme
      term.write(bytes(old), function () { t.replay = false; });
    },
    out: function (id, b64) {
      var t = tabs[id], d = bytes(b64);
      if (!t) { N.ack(id, d.length); return; }
      t.term.write(d, function () { N.ack(id, d.length); });
    },
    exit: function (id, code) {
      var t = tabs[id];
      if (!t) return;
      t.ended = true;
      t.term.write('\r\n\x1b[90m[Oturum bitti' + (code ? ', kod ' + code : '') + '. Kapatmak için Enter]\x1b[0m\r\n');
    },
    remove: function (id) {
      var t = tabs[id];
      if (!t) return;
      t.term.dispose(); t.box.remove(); t.tab.remove();
      delete tabs[id];
      var k = Object.keys(tabs);
      if (cur === id && k.length) select(+k[k.length - 1]);
    },
    font: function (px) {
      size = Math.max(8, Math.min(32, px));
      for (var k in tabs) tabs[k].term.options.fontSize = size;
      if (cur) fit(cur);
    },
    zoom: function (d) { T.font(size + d); N.font(size); },
    /* Kabuğa olduğu gibi gönder */
    type: function (s) {
      var t = active();
      if (!t) return;
      if (t.ended) { if (/[\r\n]/.test(s)) N.close(cur); return; }
      t.term.scrollToBottom();
      N.input(cur, s);
    },
    /* Klavyeden gelen metin (CTRL/ALT tuşları açıksa ilk harfe uygulanır) */
    text: function (s) {
      s = s.replace(/\r?\n/g, '\r');
      if (mods.ctrl || mods.alt) {
        var c = String.fromCodePoint(s.codePointAt(0)), rest = s.slice(c.length);
        s = combo(c, mods.ctrl, mods.alt) + rest;
        clearMods();
      }
      T.type(s);
    },
    key: function (n, ctrl, alt, shift) {
      ctrl = ctrl || mods.ctrl; alt = alt || mods.alt;
      clearMods();
      if (ctrl && shift && /^v$/i.test(n)) { N.paste(); return; }
      if (ctrl && shift && /^c$/i.test(n)) { openSel(); return; }
      var t = active();
      if (!t) return;
      var app = t.term.modes.applicationCursorKeysMode, m = 1 + (shift ? 1 : 0) + (alt ? 2 : 0) + (ctrl ? 4 : 0);
      var arrow = { Up: 'A', Down: 'B', Right: 'C', Left: 'D', Home: 'H', End: 'F' }[n];
      var tilde = { Insert: 2, Delete: 3, PageUp: 5, PageDown: 6, F5: 15, F6: 17, F7: 18, F8: 19, F9: 20, F10: 21, F11: 23, F12: 24 }[n];
      var ss3 = { F1: 'P', F2: 'Q', F3: 'R', F4: 'S' }[n];
      var s;
      if (arrow) s = m > 1 ? '\x1b[1;' + m + arrow : (app ? '\x1bO' : '\x1b[') + arrow;
      else if (tilde) s = '\x1b[' + tilde + (m > 1 ? ';' + m : '') + '~';
      else if (ss3) s = m > 1 ? '\x1b[1;' + m + ss3 : '\x1bO' + ss3;
      else if (n === 'Enter') s = (alt ? '\x1b' : '') + '\r';
      else if (n === 'Backspace') s = (alt ? '\x1b' : '') + (ctrl ? '\x08' : '\x7f');
      else if (n === 'Tab') s = shift ? '\x1b[Z' : '\t';
      else if (n === 'Escape') s = '\x1b';
      else s = combo(n, ctrl, alt);
      T.type(s);
    },
    /* Panodan yapıştır. Sondaki satır sonu atılır: son komut, sen Enter'a basınca çalışır. */
    paste: function (s) {
      var t = active();
      if (!t || t.ended) return;
      s = s.replace(/[\r\n]+$/, '').replace(/\r?\n/g, '\r').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b\ufeff]/g, '').replace(/\u00a0/g, ' ');
      if (t.term.modes.bracketedPasteMode) s = '\x1b[200~' + s + '\x1b[201~';
      T.type(s);
    },
    back: function () {
      if ($('sel').hidden) return false;
      $('sel').hidden = true;
      return true;
    }
  };

  function combo(c, ctrl, alt) {
    if (ctrl) {
      var u = { 'ı': 'I', 'İ': 'I', ' ': '@', '/': '_' }[c] || c.toUpperCase();
      var k = u.charCodeAt(0);
      if (u === '?') c = '\x7f';
      else if (k >= 64 && k <= 95) c = String.fromCharCode(k & 31);
    }
    return (alt ? '\x1b' : '') + c;
  }

  // ---------------------------------------------------------------- tuş satırı
  function clearMods() {
    mods.ctrl = mods.alt = false;
    var b = $('keys').querySelectorAll('.on');
    for (var i = 0; i < b.length; i++) b[i].classList.remove('on');
  }
  [['ESC', 'Escape'], ['TAB', 'Tab'], ['CTRL', 'ctrl'], ['ALT', 'alt'], ['↑', 'Up'], ['↓', 'Down'], ['←', 'Left'], ['→', 'Right'],
    ['^C', '^C'], ['-', 0], ['/', 0], ['|', 0], ['~', 0], ['$', 0], ['&', 0], ['"', 0], ["'", 0], ['HOME', 'Home'], ['END', 'End'], ['PGUP', 'PageUp'], ['PGDN', 'PageDown']
  ].forEach(function (d) {
    var b = document.createElement('button'), k = d[1], rep;
    b.textContent = d[0];
    function go() {
      if (k === 'ctrl' || k === 'alt') { mods[k] = !mods[k]; b.classList.toggle('on', mods[k]); }
      else if (k === '^C') { clearMods(); T.type('\x03'); }
      else if (k) T.key(k);
      else T.text(d[0]);
    }
    b.onclick = go;
    if (/^(Up|Down|Left|Right)$/.test(k)) { // basılı tutunca tekrarla
      b.addEventListener('touchstart', function () { rep = setTimeout(function r() { go(); rep = setTimeout(r, 60); }, 400); }, { passive: true });
      ['touchend', 'touchcancel', 'touchmove'].forEach(function (e) { b.addEventListener(e, function () { clearTimeout(rep); }, { passive: true }); });
    }
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    $('keys').appendChild(b);
  });

  $('add').onclick = function () { N.open(); };
  $('menu').onclick = function () { N.menu(); };
  $('paste').onclick = function () { N.paste(); };
  $('kbd').onclick = function () { N.keyboard(); };

  // ---------------------------------------------------------------- kopyalama
  function screenText() {
    var b = active().term.buffer.active, out = [];
    for (var i = 0; i < b.length; i++) {
      var l = b.getLine(i), s = l.translateToString(!(b.getLine(i + 1) || {}).isWrapped);
      if (l.isWrapped && out.length) out[out.length - 1] += s; else out.push(s);
    }
    return out.join('\n').replace(/\s+$/, '');
  }
  function openSel() {
    if (!active()) return;
    $('seltext').textContent = screenText();
    $('sel').hidden = false;
    $('seltext').scrollTop = 1e9;
  }
  $('copy').onclick = openSel;
  $('selx').onclick = T.back;
  $('selall').onclick = function () { N.copy($('seltext').textContent); T.back(); };
  $('selcopy').onclick = function () {
    var s = String(getSelection());
    if (s) { N.copy(s); T.back(); }
  };

  // ---------------------------------------------------------------- dokunma: kaydır, iki parmakla yazı boyutu, dokununca klavye
  var y0 = 0, acc = 0, moved = false, pinch = 0, base = 0, box = $('terms');
  function dist(e) { return Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
  box.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) { pinch = dist(e); base = size; moved = true; }
    else { y0 = e.touches[0].clientY; acc = 0; moved = false; pinch = 0; }
  }, { passive: true });
  box.addEventListener('touchmove', function (e) {
    var t = active();
    if (!t) return;
    if (pinch && e.touches.length === 2) {
      var s = Math.max(8, Math.min(32, Math.round(base * dist(e) / pinch)));
      if (s !== size) T.font(s);
      return;
    }
    if (pinch) return;
    var y = e.touches[0].clientY;
    acc += y0 - y; y0 = y;
    var h = t.box.clientHeight / t.term.rows, n = Math.trunc(acc / h);
    if (Math.abs(acc) > 8) moved = true;
    if (!n) return;
    acc -= n * h;
    if (t.term.buffer.active.type === 'alternate') { // less, nano, vim: ok tuşu gönder
      for (var i = 0; i < Math.abs(n); i++) T.key(n > 0 ? 'Down' : 'Up');
    } else t.term.scrollLines(n);
  }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (pinch && !e.touches.length) N.font(size);
    if (!moved && !e.touches.length) N.keyboard();
  }, { passive: true });

  var rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (cur) fit(cur); }, 50); });
  N.ready();
})();
