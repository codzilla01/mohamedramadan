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
  var REMEMBER_KEY = 'mr-admin-gate-remember-v1';
  var CUSTOM_HASH_KEY = 'mr-admin-gate-custom-hash-v1'; // set from the dashboard «تغيير كلمة السر» dialog
  var SESSION_HOURS = 12;
  var MAX_FAILS = 5;
  var LOCK_MS = 60 * 1000;

  /* ---------- current password fingerprint ----------
     A password changed from the dashboard overrides the built-in one **in this browser only**.
     The dashboard is a static page, so a change cannot be saved into the hosted files;
     see the note shown in the change-password dialog. */
  function activeHash() {
    try {
      var stored = localStorage.getItem(CUSTOM_HASH_KEY);
      if (stored && /^[a-f0-9]{64}$/.test(stored)) return stored;
    } catch (e) {}
    return GATE_HASH;
  }
  function isCustomPassword() {
    try { return !!localStorage.getItem(CUSTOM_HASH_KEY); } catch (e) { return false; }
  }
  function saveCustomHash(hash) { try { localStorage.setItem(CUSTOM_HASH_KEY, hash); } catch (e) {} }
  function clearCustomHash() { try { localStorage.removeItem(CUSTOM_HASH_KEY); } catch (e) {} }
  function hashOf(password) { return sha256Hex('mr-admin-gate-v1|' + password); }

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
      return data.sig === sha256Hex(activeHash() + '|' + data.exp);
    } catch (e) { return false; }
  }
  function hasSession() { return readSession(sessionStorage) || readSession(localStorage); }
  function createSession(remember) {
    var exp = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
    var data = JSON.stringify({ exp: exp, sig: sha256Hex(activeHash() + '|' + exp) });
    try { (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, data); } catch (e) {}
    try { localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0'); } catch (e) {}
  }
  function preferredRemember() {
    try { return localStorage.getItem(REMEMBER_KEY) === '1'; } catch (e) { return false; }
  }
  function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  var lockTicker = null;
  function tickLock() {
    if (!submitBtn) return;
    var attempts = readAttempts();
    var left = attempts.lockUntil ? attempts.lockUntil - Date.now() : 0;
    if (left <= 0) {
      submitBtn.classList.remove('auth-submit--success');
      submitBtn.disabled = false;
      submitBtn.textContent = 'دخول إلى اللوحة';
      if (lockTicker) { clearInterval(lockTicker); lockTicker = null; }
      if (errorBox && !errorBox.hidden && /مقفل/.test(errorBox.textContent)) clearError();
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'مقفل — ' + Math.ceil(left / 1000) + ' ث';
  }
  function startLockTicker() {
    tickLock();
    if (!lockTicker) lockTicker = setInterval(tickLock, 500);
  }

  /* ---------- wrong-password throttling ---------- */
  function readAttempts() {
    try { return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveAttempts(v) { try { localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(v)); } catch (e) {} }

  /* ---------- UI ---------- */
  var gate, input, errorBox, noteBox, submitBtn, rememberBox, toggleBtn;
  var protectedNodes = [];
  var successTimer = null;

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
  function setInvalid(invalid) {
    if (!input) return;
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  function showError(msg) {
    if (noteBox) noteBox.hidden = true;
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = false;
    setInvalid(true);
    // restart the shake animation when the same message repeats
    errorBox.style.animation = 'none';
    void errorBox.offsetWidth;
    errorBox.style.animation = '';
  }
  function clearError() {
    if (!errorBox) return;
    errorBox.hidden = true;
    errorBox.textContent = '';
    setInvalid(false);
  }
  function resetButton() {
    if (!submitBtn) return;
    clearSuccess();
    var attempts = readAttempts();
    if (attempts.lockUntil && Date.now() < attempts.lockUntil) { startLockTicker(); return; }
    submitBtn.disabled = false;
    submitBtn.textContent = 'دخول إلى اللوحة';
  }
  function successButton() {
    if (!submitBtn) return;
    submitBtn.classList.add('auth-submit--success');
    submitBtn.innerHTML = '<span class="auth-spinner" aria-hidden="true"></span>تم التحقق — جارٍ فتح اللوحة…';
  }
  function clearSuccess() {
    if (!submitBtn) return;
    submitBtn.classList.remove('auth-submit--success');
    submitBtn.innerHTML = 'دخول إلى اللوحة';
  }
  function unlock(announce) {
    setProtectedHidden(false);
    document.body.classList.remove('is-locked');
    var finish = function () {
      if (gate) gate.hidden = true;
      document.body.classList.remove('is-unlocking');
      resetButton();
      var heading = document.querySelector('.admin-intro h1');
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
    };
    if (announce) {
      // brief success state, then hand focus to the dashboard
      document.body.classList.add('is-unlocking');
      if (submitBtn) { submitBtn.disabled = true; successButton(); }
      clearTimeout(successTimer);
      successTimer = setTimeout(finish, 420);
    } else {
      finish();
    }
  }
  function lock() {
    clearSession();
    clearTimeout(successTimer);
    document.body.classList.add('is-locked');
    document.body.classList.remove('is-unlocking');
    setProtectedHidden(true);
    if (gate) gate.hidden = false;
    if (input) input.value = '';
    clearError();
    if (noteBox) noteBox.hidden = true;
    resetButton();
    if (input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
  }

  function attemptsLeft(attempts) {
    return Math.max(0, MAX_FAILS - (Number(attempts.fails) || 0));
  }

  function submit(event) {
    if (event) event.preventDefault();
    if (!input || (submitBtn && submitBtn.disabled)) return;
    var attempts = readAttempts();
    if (attempts.lockUntil && Date.now() < attempts.lockUntil) {
      showError('محاولات كثيرة خاطئة. حاول مجددًا بعد ' + Math.ceil((attempts.lockUntil - Date.now()) / 1000) + ' ثانية.');
      startLockTicker();
      return;
    }
    var value = input.value.trim();
    if (!value) {
      showError('اكتب كلمة السر أولًا.');
      try { input.focus(); } catch (e) {}
      return;
    }
    if (hashOf(value) === activeHash()) {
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
      saveAttempts(attempts);
      startLockTicker();
    } else {
      showError('كلمة السر غير صحيحة. المحاولات المتبقية: ' + attemptsLeft(attempts) + '.');
      saveAttempts(attempts);
    }
    input.select();
  }

  function bindToggle() {
    if (!toggleBtn || !input) return;
    toggleBtn.addEventListener('click', function () {
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggleBtn.setAttribute('aria-pressed', show ? 'true' : 'false');
      toggleBtn.setAttribute('aria-label', show ? 'إخفاء كلمة السر' : 'إظهار كلمة السر');
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      var end = input.value.length;
      try { input.setSelectionRange(end, end); } catch (e) {}
    });
  }

  /* ---------- change-password dialog (opened from the dashboard) ---------- */
  var pwdDialog = null, pwdReturnFocus = null;

  function openPasswordDialog() {
    if (!pwdDialog) return;
    pwdReturnFocus = document.activeElement;
    resetPasswordForm();
    if (typeof pwdDialog.showModal === 'function') { try { pwdDialog.showModal(); } catch (e) { pwdDialog.setAttribute('open', ''); } }
    else pwdDialog.setAttribute('open', '');
    var current = document.getElementById('pwd-current');
    if (current) { try { current.focus({ preventScroll: true }); } catch (e) { current.focus(); } }
  }
  function closePasswordDialog() {
    if (!pwdDialog) return;
    if (typeof pwdDialog.close === 'function') { try { pwdDialog.close(); } catch (e) { pwdDialog.removeAttribute('open'); } }
    else pwdDialog.removeAttribute('open');
    if (pwdReturnFocus && typeof pwdReturnFocus.focus === 'function') {
      try { pwdReturnFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    pwdReturnFocus = null;
  }
  function pwdEl(id) { return document.getElementById(id); }
  function setPwdText(id, text, live) {
    var el = pwdEl(id);
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
    if (live) { el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); }
  }
  function markField(field, invalid) {
    if (!field) return;
    if (invalid) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }
  function resetPasswordForm() {
    ['pwd-current', 'pwd-new', 'pwd-confirm'].forEach(function (id) { var el = pwdEl(id); if (el) el.value = ''; });
    ['pwd-current', 'pwd-new', 'pwd-confirm'].forEach(function (id) { markField(pwdEl(id), false); });
    setPwdText('pwd-error', '');
    setPwdText('pwd-success', '');
    var strength = pwdEl('pwd-strength');
    if (strength) { strength.hidden = true; strength.removeAttribute('data-level'); strength.querySelector('span').textContent = ''; }
    var resetBtn = pwdEl('pwd-reset-default');
    if (resetBtn) resetBtn.hidden = !isCustomPassword();
    var state = pwdEl('pwd-state');
    if (state) state.textContent = isCustomPassword() ? 'كلمة السر الحالية: كلمة خاصة تم تعيينها من هذا المتصفح.' : 'كلمة السر الحالية: الكلمة الافتراضية للموقع.';
    var submit = pwdEl('pwd-save');
    if (submit) { submit.disabled = false; submit.textContent = 'حفظ كلمة السر'; }
  }
  function passwordProblem(newPw) {
    if (newPw.length < 10) return 'كلمة السر الجديدة قصيرة جدًا: استخدم 10 أحرف على الأقل.';
    if (!/[A-Za-z]/.test(newPw) || !/[0-9]/.test(newPw)) return 'اجمع بين الحروف والأرقام في كلمة السر الجديدة.';
    return '';
  }
  function scorePassword(pw) {
    var score = 0;
    if (pw.length >= 10) score++;
    if (pw.length >= 14) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (/(.)\1{2,}/.test(pw)) score--;
    return Math.max(0, Math.min(4, score));
  }
  function updateStrength() {
    var field = pwdEl('pwd-new');
    var box = pwdEl('pwd-strength');
    if (!field || !box) return;
    var pw = field.value;
    if (!pw) { box.hidden = true; box.removeAttribute('data-level'); return; }
    var level = scorePassword(pw);
    box.hidden = false;
    box.setAttribute('data-level', String(level));
    var labels = ['ضعيفة جدًا', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية'];
    box.querySelector('span').textContent = 'قوة كلمة السر: ' + labels[level];
    box.setAttribute('aria-valuenow', String(level));
  }
  function savePassword(event) {
    if (event) event.preventDefault();
    var cur = pwdEl('pwd-current'), next = pwdEl('pwd-new'), conf = pwdEl('pwd-confirm');
    if (!cur || !next || !conf) return;
    setPwdText('pwd-error', '');
    setPwdText('pwd-success', '');
    [cur, next, conf].forEach(function (f) { markField(f, false); });

    if (!cur.value) { markField(cur, true); setPwdText('pwd-error', 'اكتب كلمة السر الحالية أولًا.'); cur.focus(); return; }
    if (hashOf(cur.value.trim()) !== activeHash()) { markField(cur, true); setPwdText('pwd-error', 'كلمة السر الحالية غير صحيحة.'); cur.select(); return; }
    var problem = passwordProblem(next.value);
    if (problem) { markField(next, true); setPwdText('pwd-error', problem); next.focus(); return; }
    if (next.value !== conf.value) { markField(conf, true); setPwdText('pwd-error', 'التأكيد لا يطابق كلمة السر الجديدة.'); conf.focus(); return; }
    if (hashOf(next.value) === activeHash()) { markField(next, true); setPwdText('pwd-error', 'الكلمة الجديدة مطابقة للحالية؛ اختر كلمة مختلفة.'); next.focus(); return; }

    var submit = pwdEl('pwd-save');
    saveCustomHash(hashOf(next.value));
    clearSession();
    createSession(preferredRemember());
    saveAttempts({ fails: 0, lockUntil: 0 });
    [cur, next, conf].forEach(function (f) { f.value = ''; });
    updateStrength();
    setPwdText('pwd-success', 'تم تغيير كلمة السر على هذا المتصفح. سجّل الدخول بها في المرة القادمة.');
    var resetBtn = pwdEl('pwd-reset-default');
    if (resetBtn) resetBtn.hidden = false;
    var state = pwdEl('pwd-state');
    if (state) state.textContent = 'كلمة السر الحالية: كلمة خاصة تم تعيينها من هذا المتصفح.';
    if (submit) { submit.disabled = false; submit.textContent = 'حفظ كلمة السر'; }
    showToast('تم تغيير كلمة السر على هذا المتصفح');
    var success = pwdEl('pwd-success');
    if (success) success.focus && success.focus();
  }
  function restoreDefaultPassword() {
    if (!window.confirm('استعادة كلمة السر الافتراضية؟ ستعود الكلمة القديمة المعتمدة في ملفات الموقع.')) return;
    clearCustomHash();
    clearSession();
    resetPasswordForm();
    setPwdText('pwd-success', 'تمت استعادة كلمة السر الافتراضية. سجّل الدخول بها في المرة القادمة.');
    showToast('تمت استعادة كلمة السر الافتراضية');
  }
  function showToast(msg) {
    var toast = document.getElementById('admin-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(function () { toast.hidden = true; }, 3200);
  }
  function initPasswordDialog() {
    if (!pwdEl('admin-password-dialog')) return;
    pwdDialog = pwdEl('admin-password-dialog');
    var openBtn = document.getElementById('admin-change-password');
    if (openBtn) openBtn.addEventListener('click', openPasswordDialog);
    var form = pwdEl('admin-password-form');
    if (form) form.addEventListener('submit', savePassword);
    ['pwd-current', 'pwd-new', 'pwd-confirm'].forEach(function (id) {
      var el = pwdEl(id);
      if (el) el.addEventListener('input', function () {
        markField(el, false);
        if (id === 'pwd-new') updateStrength();
        var err = pwdEl('pwd-error');
        if (err && !err.hidden) setPwdText('pwd-error', '');
      });
    });
    ['pwd-close', 'pwd-cancel'].forEach(function (id) {
      var el = pwdEl(id);
      if (el) el.addEventListener('click', closePasswordDialog);
    });
    var resetBtn = pwdEl('pwd-reset-default');
    if (resetBtn) resetBtn.addEventListener('click', restoreDefaultPassword);
    // restore focus when the native dialog is dismissed with Esc
    pwdDialog.addEventListener('close', function () {
      if (pwdReturnFocus && typeof pwdReturnFocus.focus === 'function') {
        try { pwdReturnFocus.focus({ preventScroll: true }); } catch (e) {}
      }
    });
  }

  function init() {
    gate = document.getElementById('admin-gate');
    input = document.getElementById('admin-gate-password');
    errorBox = document.getElementById('admin-gate-error');
    noteBox = document.getElementById('admin-gate-note');
    submitBtn = document.getElementById('admin-gate-submit');
    rememberBox = document.getElementById('admin-gate-remember');
    toggleBtn = document.getElementById('admin-gate-toggle');
    collectProtected();

    if (!gate) return; // no gate markup: leave the page as-is
    bindToggle();
    var form = document.getElementById('admin-gate-form');
    if (form) form.addEventListener('submit', submit);
    if (submitBtn && !form) submitBtn.addEventListener('click', submit);
    // typing clears the error styling so the form never looks "stuck" in red
    if (input) input.addEventListener('input', function () { if (errorBox && !errorBox.hidden) clearError(); });

    var logout = document.getElementById('admin-logout');
    if (logout) logout.addEventListener('click', function () { lock(); });

    if (rememberBox) {
      rememberBox.checked = preferredRemember();
      rememberBox.addEventListener('change', function () {
        try { localStorage.setItem(REMEMBER_KEY, rememberBox.checked ? '1' : '0'); } catch (e) {}
      });
    }

    initPasswordDialog();

    if (hasSession()) { unlock(false); }
    else {
      lock();
      var attempts = readAttempts();
      if (attempts.lockUntil && Date.now() < attempts.lockUntil) startLockTicker();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
