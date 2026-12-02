/* ==========================================================================
   i18n engine — instant AR / EN / FR switching with correct RTL/LTR.
   Content lives in js/i18n/{ar,en,fr}.js. Markup uses:
     data-i18n="key"                     → textContent
     data-i18n-html="key"                → innerHTML (trusted, our own dictionary)
     data-i18n-attr="attr:key;attr2:key" → attributes
   ========================================================================== */
(function () {
  'use strict';

  var MR = (window.MR = window.MR || {});
  var LANGS = {
    ar: { dir: 'rtl', locale: 'ar_AR', intl: 'ar' },
    en: { dir: 'ltr', locale: 'en_US', intl: 'en' },
    fr: { dir: 'ltr', locale: 'fr_FR', intl: 'fr' }
  };
  var DEFAULT = 'ar';
  var STORE_KEY = 'mr-lang';
  var current = DEFAULT;
  var live;
  var activeOverrides = {};

  function dict(lang) { return (window.I18N || {})[lang] || {}; }

  function mergeObjects(base, extra) {
    var out = JSON.parse(JSON.stringify(base || {}));
    Object.keys(extra || {}).forEach(function (key) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
      if (extra[key] && typeof extra[key] === 'object' && !Array.isArray(extra[key])) out[key] = mergeObjects(out[key], extra[key]);
      else out[key] = extra[key];
    });
    return out;
  }

  function applyImageOverrides() {
    var images = activeOverrides.images || {};
    if (images.portrait) {
      var preload = document.querySelector('link[rel="preload"][as="image"]');
      if (preload) { preload.href = images.portrait; preload.removeAttribute('imagesrcset'); preload.removeAttribute('type'); }
      document.querySelectorAll('[data-site-image="portrait"]').forEach(function (picture) {
        picture.querySelectorAll('source').forEach(function (source) { source.removeAttribute('srcset'); });
        var img = picture.querySelector('img');
        if (img) img.src = images.portrait;
      });
    }
    if (images.social) {
      var socialUrl = images.social;
      try { socialUrl = new URL(images.social, document.baseURI).href; } catch (e) {}
      var social = document.querySelector('meta[property="og:image"]');
      if (!social) { social = document.createElement('meta'); social.setAttribute('property', 'og:image'); document.head.appendChild(social); }
      social.content = socialUrl;
      var twitter = document.querySelector('meta[name="twitter:image"]');
      if (!twitter) { twitter = document.createElement('meta'); twitter.setAttribute('name', 'twitter:image'); document.head.appendChild(twitter); }
      twitter.content = socialUrl;
    }
  }

  function setOverrides(published) {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem('mr-content-draft-v1') || '{}'); } catch (e) {}
    activeOverrides = mergeObjects(published || {}, saved || {});
    var text = activeOverrides.text || {};
    Object.keys(text).forEach(function (lang) {
      if (window.I18N && window.I18N[lang]) Object.assign(window.I18N[lang], text[lang]);
    });
    if (window.SITE_CONFIG && activeOverrides.settings) Object.assign(window.SITE_CONFIG, activeOverrides.settings);
    applyImageOverrides();
  }

  /** Translate `key` in an explicit language (falls back to Arabic, then to the key). */
  function tl(lang, key, vars) {
    var s = dict(lang)[key];
    if (s == null) s = dict(DEFAULT)[key];
    if (s == null) { if (window.console) console.warn('[i18n] missing key:', key); return key; }
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  function t(key, vars) { return tl(current, key, vars); }

  function setAttrs(el, lang) {
    var spec = el.getAttribute('data-i18n-attr');
    if (!spec) return;
    spec.split(';').forEach(function (pair) {
      var i = pair.indexOf(':');
      if (i < 1) return;
      el.setAttribute(pair.slice(0, i).trim(), tl(lang, pair.slice(i + 1).trim()));
    });
  }

  function applyDom(lang) {
    var year = String(new Date().getFullYear());
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = tl(lang, el.getAttribute('data-i18n'), el.hasAttribute('data-year') ? { year: year } : null);
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      el.innerHTML = tl(lang, el.getAttribute('data-i18n-html'));
    });
    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) { setAttrs(el, lang); });
  }

  function updateHead(lang) {
    var m = document.querySelector('meta[property="og:locale"]');
    if (m) m.setAttribute('content', LANGS[lang].locale);
    var ld = document.getElementById('ld-json');
    if (ld && window.MR_SEO) {
      try { ld.textContent = JSON.stringify(window.MR_SEO.buildLd(window.SITE_CONFIG || {}, dict(lang), lang)); } catch (e) {}
    }
  }

  function announce(text) {
    if (!live) {
      live = document.createElement('div');
      live.className = 'visually-hidden';
      live.setAttribute('role', 'status');
      live.setAttribute('aria-live', 'polite');
      document.body.appendChild(live);
    }
    live.textContent = '';
    setTimeout(function () { live.textContent = text; }, 40);
  }

  function apply(lang, opts) {
    opts = opts || {};
    if (!LANGS[lang]) lang = DEFAULT;
    current = lang;
    var root = document.documentElement;
    root.lang = lang;
    root.dir = LANGS[lang].dir;
    applyDom(lang);
    updateHead(lang);

    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });

    if (opts.persist) {
      try { localStorage.setItem(STORE_KEY, lang); } catch (e) {}
      try {
        var u = new URL(location.href);
        u.searchParams.set('lang', lang);
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (e) {}
    }
    if (opts.announce) announce(tl(lang, 'lang.' + lang));
    root.classList.remove('i18n-wait');
    document.dispatchEvent(new CustomEvent('mr:lang', { detail: { lang: lang } }));
  }

  function set(lang) { apply(lang, { persist: true, announce: true }); }

  function init() {
    var l = document.documentElement.lang;
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-lang]');
      if (b && b.getAttribute('data-lang') !== current) set(b.getAttribute('data-lang'));
    });
    apply(LANGS[l] ? l : DEFAULT);
  }

  MR.i18n = {
    LANGS: LANGS,
    setOverrides: setOverrides,
    t: t,
    tl: tl,
    lang: function () { return current; },
    dir: function (lang) { return LANGS[lang || current].dir; },
    set: set,
    init: init
  };
})();
