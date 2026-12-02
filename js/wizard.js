/* ==========================================================================
   Consultation wizard — 6 steps, no backend.
   1 Country → 2 Specialty → 3 Urgency → 4 Summary → 5 Review → 6 Open WhatsApp.
   Nothing is stored or transmitted by this site: the answers only live in memory
   and are turned into a wa.me link that the visitor chooses to open.
   ========================================================================== */
(function () {
  'use strict';

  var MR = (window.MR = window.MR || {});
  var cfg = window.SITE_CONFIG || {};
  var wcfg = cfg.wizard || {};
  var MIN = wcfg.minSummary || 20;
  var MAX = wcfg.maxSummary || 450;

  // ISO region codes shown in the country step (names are localised with Intl.DisplayNames).
  var COUNTRIES = ['EG', 'SA', 'AE', 'KW', 'QA', 'BH', 'OM', 'JO', 'LB', 'IQ', 'LY', 'SD', 'MA', 'DZ', 'TN', 'PS', 'SY', 'YE'];

  var form, steps, state, idx, maxReached;
  var els = {};
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function t(k, v) { return MR.i18n.t(k, v); }
  function tl(l, k, v) { return MR.i18n.tl(l, k, v); }

  /* ---- Helpers ------------------------------------------------------------------ */
  function countryName(code, lang) {
    if (code === 'other') return tl(lang, 'wizard.s1.other');
    try {
      return new Intl.DisplayNames([MR.i18n.LANGS[lang].intl], { type: 'region' }).of(code) || code;
    } catch (e) { return code; }
  }
  function specialtyName(v, lang) {
    return v === 'unsure' ? tl(lang, 'wizard.s2.unsure.t') : tl(lang, 'practice.' + v + '.t');
  }
  function urgencyName(v, lang) {
    var d = tl(lang, 'urgency.' + v + '.d');
    if (lang !== 'ar') d = d.charAt(0).toLowerCase() + d.slice(1);   // "Urgent — a deadline…"
    return tl(lang, 'urgency.' + v + '.t') + ' — ' + d;
  }

  function populateCountries() {
    var lang = MR.i18n.lang();
    var sel = els.country;
    var keep = state.country || sel.value;
    var coll;
    try { coll = new Intl.Collator(MR.i18n.LANGS[lang].intl); } catch (e) { coll = { compare: function (a, b) { return a < b ? -1 : 1; } }; }
    var list = COUNTRIES.map(function (c) { return { code: c, name: countryName(c, lang) }; })
      .sort(function (a, b) { return coll.compare(a.name, b.name); });

    sel.innerHTML = '';
    var ph = document.createElement('option');
    ph.value = ''; ph.textContent = t('wizard.s1.placeholder');
    sel.appendChild(ph);
    list.forEach(function (c) {
      var o = document.createElement('option'); o.value = c.code; o.textContent = c.name; sel.appendChild(o);
    });
    var other = document.createElement('option');
    other.value = 'other'; other.textContent = t('wizard.s1.other'); sel.appendChild(other);
    sel.value = keep || '';
  }

  /** Soft check for data that should not be sent (passwords, OTP codes, long ID/card numbers). */
  function looksSensitive(text) {
    var norm = text
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 1776); });
    if (/\d(?:[\s-]?\d){8,}/.test(norm)) return true;                       // 9+ digits in a row
    var low = norm.toLowerCase();
    if (/\b(password|passcode|passwd|otp|cvv|cvc|pin code|verification code|security code)\b/.test(low)) return true;
    if (/(mot de passe|code de v[ée]rification|code secret|code pin)/.test(low)) return true;
    return /(كلمة المرور|كلمة السر|كلمه السر|كلمه المرور|رمز التحقق|كود التحقق|رمز التفعيل|الرقم السري|الرمز السري)/.test(low);
  }

  function colon(lang) { return lang === 'fr' ? ' :' : ':'; }

  function buildMessage(lang) {
    var c = colon(lang);
    var summary = state.summary.trim().replace(/\n{3,}/g, '\n\n');
    return [
      tl(lang, 'wa.greeting'),
      tl(lang, 'wa.intro'),
      '',
      '*' + tl(lang, 'wa.country') + c + '* ' + countryName(state.country, lang),
      '*' + tl(lang, 'wa.specialty') + c + '* ' + specialtyName(state.specialty, lang),
      '*' + tl(lang, 'wa.urgency') + c + '* ' + urgencyName(state.urgency, lang),
      '*' + tl(lang, 'wa.summary') + c + '*',
      summary,
      '',
      tl(lang, 'wa.footer')
    ].join('\n');
  }

  /** Pull the current answers from the form controls (single source of truth = the DOM). */
  function readState() {
    var s = form.querySelector('input[name="specialty"]:checked');
    var u = form.querySelector('input[name="urgency"]:checked');
    state.country = els.country.value;
    state.specialty = s ? s.value : '';
    state.urgency = u ? u.value : '';
    state.summary = els.summary.value.trim();
  }
  /** Pure check, no UI side effects. */
  function isValid(i) {
    readState();
    if (i === 0) return !!state.country;
    if (i === 1) return !!state.specialty;
    if (i === 2) return !!state.urgency;
    if (i === 3) return state.summary.length >= MIN;
    return true;
  }
  function firstInvalid(before) {
    for (var i = 0; i < before; i++) if (!isValid(i)) return i;
    return -1;
  }

  /* ---- Validation ------------------------------------------------------------------ */
  function showError(id, msg, fieldEl) {
    var p = document.getElementById(id);
    p.textContent = msg; p.hidden = false;
    if (fieldEl) fieldEl.classList.add('field--invalid');
  }
  function clearError(id, fieldEl) {
    var p = document.getElementById(id);
    p.hidden = true; p.textContent = '';
    if (fieldEl) fieldEl.classList.remove('field--invalid');
  }

  function validate(i) {
    if (i === 0) {
      state.country = els.country.value;
      if (!state.country) {
        showError('w-country-err', t('wizard.s1.error'), els.fieldCountry);
        els.country.setAttribute('aria-invalid', 'true'); els.country.focus(); return false;
      }
      clearError('w-country-err', els.fieldCountry); els.country.removeAttribute('aria-invalid');
    }
    if (i === 1) {
      var s = form.querySelector('input[name="specialty"]:checked');
      state.specialty = s ? s.value : '';
      if (!state.specialty) {
        showError('w-specialty-err', t('wizard.s2.error'));
        form.querySelector('input[name="specialty"]').focus(); return false;
      }
      clearError('w-specialty-err');
    }
    if (i === 2) {
      var u = form.querySelector('input[name="urgency"]:checked');
      state.urgency = u ? u.value : '';
      if (!state.urgency) {
        showError('w-urgency-err', t('wizard.s3.error'));
        form.querySelector('input[name="urgency"]').focus(); return false;
      }
      clearError('w-urgency-err');
    }
    if (i === 3) {
      state.summary = els.summary.value.trim();
      if (state.summary.length < MIN) {
        showError('w-summary-err', t('wizard.s4.min', { min: MIN }), els.fieldSummary);
        els.summary.setAttribute('aria-invalid', 'true'); els.summary.focus(); return false;
      }
      clearError('w-summary-err', els.fieldSummary); els.summary.removeAttribute('aria-invalid');
    }
    return true;
  }

  /* ---- Rendering ------------------------------------------------------------------------ */
  function renderCount() {
    els.count.textContent = t('wizard.step_of', { n: idx + 1, total: steps.length }) +
      ' · ' + t('wizard.s' + (idx + 1) + '.label');
    els.bar.style.width = ((idx) / (steps.length - 1) * 100) + '%';
  }

  function renderStepper() {
    Array.prototype.forEach.call(els.stepper.querySelectorAll('.stepper__item'), function (li, i) {
      var b = li.querySelector('.stepper__btn');
      li.classList.toggle('is-current', i === idx);
      li.classList.toggle('is-done', i < idx);
      b.disabled = i > maxReached || i === idx;
      if (i === idx) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }

  function renderActions() {
    els.back.hidden = idx === 0;
    els.next.hidden = idx === steps.length - 1;
    var key = idx === 3 ? 'wizard.to_review' : idx === 4 ? 'wizard.to_send' : 'wizard.next';
    els.nextLabel.textContent = t(key);
  }

  function renderReview() {
    readState();
    var ui = MR.i18n.lang();
    document.getElementById('rv-country').textContent = countryName(state.country, ui);
    document.getElementById('rv-specialty').textContent = specialtyName(state.specialty, ui);
    document.getElementById('rv-urgency').textContent = urgencyName(state.urgency, ui);
    document.getElementById('rv-summary').textContent = state.summary;

    var L = MR.contact.msgLang();
    els.preview.textContent = buildMessage(L);
    els.preview.setAttribute('lang', L);
    els.preview.setAttribute('dir', MR.i18n.dir(L));
    if (L !== ui) {
      els.langNote.textContent = t('wizard.msg_lang', { lang: t('lang.' + L) });
      els.langNote.hidden = false;
    } else { els.langNote.hidden = true; }
  }

  function renderSend() {
    readState();
    var L = MR.contact.msgLang();
    var msg = buildMessage(L);
    els.open.href = MR.contact.waUrl(msg);
    els.demo.hidden = !MR.contact.isPlaceholder;
    els.copyStatus.textContent = '';
  }

  function render(focus) {
    steps.forEach(function (s, i) { s.hidden = i !== idx; });
    renderCount(); renderStepper(); renderActions();
    if (idx === 4) renderReview();
    if (idx === 5) renderSend();
    if (focus) {
      var h = steps[idx].querySelector('.step__title');
      if (h) h.focus({ preventScroll: true });
      var top = els.root.getBoundingClientRect().top;
      if (top < 80 || top > window.innerHeight * 0.5) {
        els.root.scrollIntoView({ behavior: mqReduce.matches ? 'auto' : 'smooth', block: 'start' });
      }
    }
  }

  function go(i, focus) {
    idx = Math.max(0, Math.min(steps.length - 1, i));
    maxReached = Math.max(maxReached, idx);
    render(focus !== false);
  }

  /** Jump from the stepper / edit buttons. Forward jumps re-validate every step in between. */
  function jump(target) {
    if (target > idx) {
      var bad = firstInvalid(target);
      if (bad !== -1) { go(bad); validate(bad); return; }
    }
    go(target);
  }

  function next() {
    if (!validate(idx)) return;
    go(idx + 1);
  }
  function back() { if (idx > 0) go(idx - 1); }

  function reset() {
    state = { country: '', specialty: '', urgency: '', summary: '' };
    form.reset();
    els.country.value = '';
    updateCounter();
    els.warn.hidden = true;
    maxReached = 0;
    go(0);
  }

  /* ---- Summary field ---------------------------------------------------------------------- */
  function updateCounter() {
    var n = els.summary.value.length;
    els.counter.textContent = t('wizard.s4.counter', { n: n, max: MAX });
    els.warn.hidden = !looksSensitive(els.summary.value);
  }

  /* ---- Copy ----------------------------------------------------------------------------------- */
  function copyMessage() {
    readState();
    var msg = buildMessage(MR.contact.msgLang());
    function done(ok) {
      els.copyStatus.textContent = ok ? t('wizard.s6.copied') : t('wizard.s6.copy_fail');
      if (ok) {
        els.copyLabel.textContent = t('wizard.s6.copied');
        setTimeout(function () { els.copyLabel.textContent = t('wizard.s6.copy'); }, 2200);
      }
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(msg).then(function () { done(true); }, function () { done(legacyCopy(msg)); });
    } else { done(legacyCopy(msg)); }
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;inset-block-start:0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }

  /* ---- Init --------------------------------------------------------------------------------------- */
  function init() {
    form = document.getElementById('wizard-form');
    if (!form) return;
    steps = Array.prototype.slice.call(form.querySelectorAll('.step'));
    state = { country: '', specialty: '', urgency: '', summary: '' };
    idx = 0; maxReached = 0;

    els = {
      root: document.getElementById('wizard'),
      country: document.getElementById('w-country'),
      fieldCountry: document.getElementById('field-country'),
      summary: document.getElementById('w-summary'),
      fieldSummary: document.getElementById('field-summary'),
      counter: document.getElementById('w-summary-count'),
      warn: document.getElementById('w-summary-warn'),
      count: document.getElementById('wizard-count'),
      bar: document.getElementById('wizard-bar'),
      stepper: document.getElementById('stepper'),
      back: document.getElementById('wizard-back'),
      next: document.getElementById('wizard-next'),
      nextLabel: document.getElementById('wizard-next-label'),
      preview: document.getElementById('msg-preview'),
      langNote: document.getElementById('msg-lang-note'),
      open: document.getElementById('wizard-open'),
      copy: document.getElementById('wizard-copy'),
      copyLabel: document.getElementById('wizard-copy-label'),
      copyStatus: document.getElementById('wizard-copy-status'),
      demo: document.getElementById('wizard-demo'),
      restart: document.getElementById('wizard-restart')
    };
    els.summary.maxLength = MAX;

    populateCountries();
    updateCounter();

    els.next.addEventListener('click', next);
    els.back.addEventListener('click', back);
    els.restart.addEventListener('click', reset);
    els.copy.addEventListener('click', copyMessage);
    form.addEventListener('submit', function (e) { e.preventDefault(); if (idx < steps.length - 1) next(); });
    form.addEventListener('click', function (e) {
      var g = e.target.closest('[data-goto]');
      if (g && !g.disabled) jump(parseInt(g.getAttribute('data-goto'), 10));
    });

    els.country.addEventListener('change', function () { clearError('w-country-err', els.fieldCountry); state.country = els.country.value; });
    form.addEventListener('change', function (e) {
      if (e.target.name === 'specialty') { clearError('w-specialty-err'); state.specialty = e.target.value; }
      if (e.target.name === 'urgency') { clearError('w-urgency-err'); state.urgency = e.target.value; }
    });
    els.summary.addEventListener('input', function () {
      updateCounter();
      if (els.summary.value.trim().length >= MIN) clearError('w-summary-err', els.fieldSummary);
    });

    document.addEventListener('mr:lang', function () {
      populateCountries();
      updateCounter();
      render(false);
      ['w-country-err', 'w-specialty-err', 'w-urgency-err', 'w-summary-err'].forEach(function (id) {
        document.getElementById(id).hidden = true;
      });
    });

    render(false);
  }

  MR.wizard = { init: init, _state: function () { return state; } };
})();
