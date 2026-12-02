/* ==========================================================================
   Contact links — builds every WhatsApp / tel / mailto link from SITE_CONFIG,
   so the number lives in exactly one place (js/config.js).
   ========================================================================== */
(function () {
  'use strict';

  var MR = (window.MR = window.MR || {});
  var cfg = window.SITE_CONFIG || {};

  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function isPlaceholder() {
    return !/[1-9]/.test(digits(cfg.whatsapp)) || !/[1-9]/.test(digits(cfg.phone));
  }

  function waUrl(text) {
    var u = 'https://wa.me/' + digits(cfg.whatsapp);
    if (text) u += '?text=' + encodeURIComponent(text);
    return u;
  }
  function telUrl() { return 'tel:+' + digits(cfg.phone); }

  /** Language the outgoing WhatsApp message is written in. */
  function msgLang() {
    var m = cfg.messageLanguage;
    return m && m !== 'ui' && window.I18N && window.I18N[m] ? m : MR.i18n.lang();
  }

  function refresh() {
    var i18n = MR.i18n, L = msgLang();
    var opens = i18n.t('a11y.opens_wa');

    document.querySelectorAll('[data-wa-topic]').forEach(function (a) {
      var k = a.getAttribute('data-wa-topic');
      a.href = waUrl(i18n.tl(L, 'wa.topic', { topic: i18n.tl(L, 'practice.' + k + '.t') }));
      a.title = opens;
    });
    document.querySelectorAll('[data-wa-service]').forEach(function (a) {
      var k = a.getAttribute('data-wa-service');
      a.href = waUrl(i18n.tl(L, 'wa.service', { topic: i18n.tl(L, 'services.' + k + '.t') }));
      a.title = opens;
    });
    document.querySelectorAll('[data-wa-general]').forEach(function (a) {
      a.href = waUrl(i18n.tl(L, 'wa.general'));
      a.title = opens;
    });
    document.querySelectorAll('[data-bind="whatsapp"]').forEach(function (el) { el.textContent = cfg.whatsapp || ''; });
    document.querySelectorAll('[data-tel]').forEach(function (a) { a.href = telUrl(); });
    document.querySelectorAll('[data-bind="phone"]').forEach(function (el) { el.textContent = cfg.phone || ''; });

    var mailItem = document.querySelector('[data-optional="email"]');
    if (mailItem) {
      mailItem.hidden = !cfg.email;
      var a = mailItem.querySelector('[data-mail]');
      if (a && cfg.email) a.href = 'mailto:' + cfg.email;
      var b = mailItem.querySelector('[data-bind="email"]');
      if (b) b.textContent = cfg.email || '';
    }
  }

  function init() {
    document.documentElement.toggleAttribute('data-demo-contact', isPlaceholder());
    if (isPlaceholder() && window.console) {
      console.warn('[config] Phone/WhatsApp are still PLACEHOLDERS (all zeros). Edit js/config.js before launch.');
    }
    refresh();
    document.addEventListener('mr:lang', refresh);
  }

  MR.contact = {
    init: init,
    waUrl: waUrl,
    telUrl: telUrl,
    msgLang: msgLang,
    get isPlaceholder() { return isPlaceholder(); },
    get phone() { return cfg.phone; }
  };
})();
