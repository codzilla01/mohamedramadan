/* Password gate for the admin dashboard.
   The password itself is never stored in the code — only a SHA-256 fingerprint.
   Note: on a static site this is a deterrent, not server-side security: anyone who
   downloads admin.html can still run it offline. The dashboard writes nothing to the
   site, so the gate only protects the editing UI. */
(function () {
  'use strict';

  var GATE_HASH = 'ba767e38b55f7e37d11cd663ac476d610cb74559f41cf52e1d21509175ab0715'; // sha256('mr-admin-gate-v1|' + password)
  var SESSION_KEY = 'mr-admin-session-v1';
  var ATTEMPTS_KEY = 'mr-admin-gate-attempts-v1';
  var SESSION_HOURS = 12;
  var MAX_FAILS = 5;
  var LOCK_MS = 60 * 1000;

  /* ---------- SHA-256 (UTF-8), dependency-free ---------- */
  function rotr(v, n) { return ((v >>> n) | (v << (32 - n))) >>> 0; }
  var K = null, H0 = null;
  function initConstants() {
    var primes = [];
    for (var n = 2; primes.length < 64; n++) {
      var isPrime = true;
      for (var d = 2; d * d <= n; d++) { if (n % d === 0) { isPrime = false; break; } }
      if (isPrime) primes.push(n);
    }
    K = primes.map(function (p) { var r = Math.cbrt(p); return Math.floor((r - Math.floor(r)) * 0x100000000) >>> 0; });
    H0 = primes.slice(0, 8).map(function (p) { var r = Math.sqrt(p); return Math.floor((r - Math.floor(r)) * 0x100000000) >>> 0; });
  }
  function toUtf8Bytes(text) {
    var out = [];
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c >= 0xd800 && c <= 0xdbff) {
        var c2 = text.charCodeAt(++i);
        var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
    }
    return out;
  }
  function sha256Hex(text) {
    if (!K) initConstants();
    var bytes = toUtf8Bytes(String(text));
    var bitLen = bytes.length * 8;
    var padded = bytes.slice();
    padded.push(0x80);
    while (padded.length % 64 !== 56) padded.push(0);
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    padded.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    padded.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

    var h = H0.slice();
    var w = new Array(64);
    for (var off = 0; off < padded.length; off += 64) {
      for (var t = 0; t < 16; t++) {
        var i = off + t * 4;
        w[t] = ((padded[i] << 24) | (padded[i + 1] << 16) | (padded[i + 2] << 8) | padded[i + 3]) >>> 0;
      }
      for (t = 16; t < 64; t++) {
        var x = w[t - 15], y = w[t - 2];
        var s0 = (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
        var s1 = (rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10)) >>> 0;
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (t = 0; t < 64; t++) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        var ch = ((e & f) ^ (~e & g)) >>> 0;
        var t1 = (hh + S1 + ch + K[t] + w[t]) >>> 0;
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    return h.map(function (v) { return ('00000000' + v.toString(16)).slice(-8); }).join('');
  }

  /* ---------- session handling ---------- */
  function readSession(store) {
    try {
      var raw = store.getItem(SESSION_KEY);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (!data || !data.exp || Date.now() > data.exp) return false;
      return data.sig === sha256Hex(GATE_HASH + '|' + data.exp);
    } catch (e) { return false; }
  }
  function hasSession() { return readSession(sessionStorage) || readSession(localStorage); }
  function createSession(remember) {
    var exp = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
    var data = JSON.stringify({ exp: exp, sig: sha256Hex(GATE_HASH + '|' + exp) });
    try { (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, data); } catch (e) {}
  }
  function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  /* ---------- wrong-password throttling ---------- */
  function readAttempts() {
    try { return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveAttempts(v) { try { localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(v)); } catch (e) {} }

  /* ---------- UI ---------- */
  var gate, input, errorBox, submitBtn, rememberBox;
  var protectedNodes = [];

  function collectProtected() {
    protectedNodes = [];
    var topbar = document.querySelector('.admin-topbar');
    var shell = document.querySelector('.admin-shell');
    if (topbar) protectedNodes.push(topbar);
    if (shell) protectedNodes.push(shell);
  }
  function setProtectedHidden(hidden) {
    protectedNodes.forEach(function (el) { el.hidden = hidden; });
  }
  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }
  function clearError() { if (errorBox) { errorBox.hidden = true; errorBox.textContent = ''; } }

  function unlock(focusTarget) {
    setProtectedHidden(false);
    if (gate) gate.hidden = true;
    document.body.classList.remove('is-locked');
    if (focusTarget) {
      var heading = document.querySelector('.admin-intro h1');
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
    }
  }
  function lock() {
    clearSession();
    document.body.classList.add('is-locked');
    setProtectedHidden(true);
    if (gate) {
      gate.hidden = false;
      if (input) { input.value = ''; input.focus(); }
    }
    clearError();
  }

  function submit(event) {
    if (event) event.preventDefault();
    if (!input) return;
    var attempts = readAttempts();
    if (attempts.lockUntil && Date.now() < attempts.lockUntil) {
      showError('محاولات كثيرة خاطئة. حاول مجددًا بعد ' + Math.ceil((attempts.lockUntil - Date.now()) / 1000) + ' ثانية.');
      return;
    }
    var value = input.value.trim();
    if (!value) { showError('اكتب كلمة السر أولًا.'); return; }
    if (sha256Hex('mr-admin-gate-v1|' + value) === GATE_HASH) {
      saveAttempts({ fails: 0, lockUntil: 0 });
      createSession(!!(rememberBox && rememberBox.checked));
      clearError();
      unlock(true);
      return;
    }
    attempts.fails = (Number(attempts.fails) || 0) + 1;
    if (attempts.fails >= MAX_FAILS) {
      attempts.fails = 0;
      attempts.lockUntil = Date.now() + LOCK_MS;
      showError('محاولات كثيرة خاطئة. الدخول مقفل لمدة دقيقة.');
    } else {
      showError('كلمة السر غير صحيحة. المحاولات المتبقية: ' + (MAX_FAILS - attempts.fails) + '.');
    }
    saveAttempts(attempts);
    input.select();
  }

  function init() {
    gate = document.getElementById('admin-gate');
    input = document.getElementById('admin-gate-password');
    errorBox = document.getElementById('admin-gate-error');
    submitBtn = document.getElementById('admin-gate-submit');
    rememberBox = document.getElementById('admin-gate-remember');
    collectProtected();

    if (!gate) return; // no gate markup: leave the page as-is
    var form = document.getElementById('admin-gate-form');
    if (form) form.addEventListener('submit', submit);
    if (submitBtn && !form) submitBtn.addEventListener('click', submit);

    var logout = document.getElementById('admin-logout');
    if (logout) logout.addEventListener('click', function () { lock(); });

    if (hasSession()) { unlock(false); }
    else { lock(); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
