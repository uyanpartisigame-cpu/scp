/* xterm.js'in kullandığı, güncellenmemiş eski WebView'lerde bulunmayan işlevler. */
(function () {
  if (typeof globalThis === 'undefined') window.globalThis = window;
  if (!window.queueMicrotask) window.queueMicrotask = function (f) { Promise.resolve().then(f); };
  if (!Object.fromEntries) Object.fromEntries = function (it) { var o = {}; Array.from(it).forEach(function (e) { o[e[0]] = e[1]; }); return o; };
  if (!window.WeakRef) window.WeakRef = function (o) { this.deref = function () { return o; }; };
  function def(o, n, f) { if (!o[n]) Object.defineProperty(o, n, { value: f, writable: true, configurable: true }); }
  [Element.prototype, Document.prototype, DocumentFragment.prototype].forEach(function (p) {
    def(p, 'replaceChildren', function () {
      while (this.firstChild) this.removeChild(this.firstChild);
      this.append.apply(this, arguments);
    });
  });
  def(String.prototype, 'replaceAll', function (a, b) {
    return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(b);
  });
  function at(n) { n = Math.trunc(n) || 0; return this[n < 0 ? this.length + n : n]; }
  [Array.prototype, String.prototype, Object.getPrototypeOf(Uint8Array.prototype)].forEach(function (p) { def(p, 'at', at); });
  def(Array.prototype, 'flat', function (d) {
    d = d === undefined ? 1 : d;
    return this.reduce(function (a, x) { return a.concat(Array.isArray(x) && d > 1 ? x.flat(d - 1) : x); }, []);
  });
  def(Array.prototype, 'flatMap', function (f, t) { return this.map(f, t).flat(); });
  def(Array.prototype, 'findLastIndex', function (f, t) { for (var i = this.length; i--;) if (f.call(t, this[i], i, this)) return i; return -1; });
  def(Array.prototype, 'findLast', function (f, t) { return this[this.findLastIndex(f, t)]; });
})();
