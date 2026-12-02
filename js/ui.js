/* ==========================================================================
   UI behaviours — header, menu, scroll-spy, reveal, accordion, glow, reader.
   Lightweight: one rAF-throttled scroll listener + IntersectionObservers.
   Every animation respects prefers-reduced-motion (CSS + the checks below).
   ========================================================================== */
(function () {
  'use strict';

  var MR = (window.MR = window.MR || {});
  var root = document.documentElement;
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var mqDesktopNav = window.matchMedia ? window.matchMedia('(min-width: 1200px)') : { matches: true };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---- Sticky header + scroll progress -------------------------------------- */
  function initHeader() {
    var header = $('#site-header');
    var bar = $('.progress span', header);
    var ticking = false;

    function update() {
      ticking = false;
      var y = window.scrollY || root.scrollTop;
      header.classList.toggle('is-scrolled', y > 24);
      var max = root.scrollHeight - window.innerHeight;
      if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  /* ---- Mobile / tablet menu ---------------------------------------------------- */
  function initMenu() {
    var toggle = $('.menu-toggle');
    var panel = $('#menu-panel');
    if (!toggle || !panel) return;
    var inertTargets = [$('#main'), $('.site-footer'), $('#mobile-bar')].filter(Boolean);

    function setOpen(open, returnFocus) {
      root.classList.toggle('menu-open', open);
      panel.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', MR.i18n.t(open ? 'a11y.menu_close' : 'a11y.menu_open'));
      inertTargets.forEach(function (el) { el.inert = open; });
      if (open) {
        var first = $('a, button', panel);
        if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 60);
      } else if (returnFocus) {
        toggle.focus({ preventScroll: true });
      }
    }
    toggle.addEventListener('click', function () { setOpen(!panel.classList.contains('is-open')); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && panel.classList.contains('is-open')) setOpen(false, true);
    });
    $$('[data-menu-link]', panel).forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });
    var onMq = function () { if (mqDesktopNav.matches && panel.classList.contains('is-open')) setOpen(false); };
    if (mqDesktopNav.addEventListener) mqDesktopNav.addEventListener('change', onMq);
    document.addEventListener('mr:lang', function () {
      toggle.setAttribute('aria-label', MR.i18n.t(panel.classList.contains('is-open') ? 'a11y.menu_close' : 'a11y.menu_open'));
    });
  }

  /* ---- In-page links: move focus to the target for keyboard/screen-reader users -- */
  function initAnchors() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      var id = a.getAttribute('href').slice(1);
      var target = id ? document.getElementById(id) : document.body;
      if (!target) return;
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      // Let the browser (smooth) scroll first, then move focus without re-scrolling.
      setTimeout(function () { target.focus({ preventScroll: true }); }, mqReduce.matches ? 0 : 450);
    });
  }

  /* ---- Scroll-spy: active nav indicator ------------------------------------------- */
  function initSpy() {
    var links = $$('[data-spy]');
    var map = {};
    links.forEach(function (a) { (map[a.getAttribute('href').slice(1)] = map[a.getAttribute('href').slice(1)] || []).push(a); });
    var sections = Object.keys(map).map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if (!('IntersectionObserver' in window) || !sections.length) return;

    function mark(id) {
      links.forEach(function (a) {
        if (id && a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    }
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { visible[en.target.id] = en.isIntersecting; });
      var active = null;
      sections.forEach(function (s) { if (visible[s.id]) active = s.id; });
      // "consultation" has no nav item of its own: keep the previous highlight cleared there.
      mark(active);
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });
    // Wizard section sits between nav targets; observe it so the highlight clears properly.
    var wiz = document.getElementById('consultation');
    if (wiz) {
      new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) mark(null);
      }, { rootMargin: '-45% 0px -50% 0px' }).observe(wiz);
    }
  }

  /* ---- Reveal on scroll -------------------------------------------------------------- */
  function initReveal() {
    var items = $$('.reveal');
    items.forEach(function (el) {
      var idx = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty('--i', Math.min(Math.max(idx, 0), 6));
    });
    if (!('IntersectionObserver' in window) || mqReduce.matches) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) {
      // Once the entrance has finished, drop the reveal classes so the element's own
      // hover/focus transitions (cards, buttons) are not overridden by the reveal transition.
      el.addEventListener('transitionend', function done(e) {
        if (e.target !== el || e.propertyName !== 'opacity') return;
        el.classList.remove('reveal', 'is-visible');
        el.style.removeProperty('--i');
        el.removeEventListener('transitionend', done);
      });
      io.observe(el);
    });
  }

  /* ---- FAQ accordion ------------------------------------------------------------------ */
  function initAccordion() {
    var list = $('#faq-list');
    if (!list) return;
    list.addEventListener('click', function (e) {
      var btn = e.target.closest('.acc__trigger');
      if (!btn) return;
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      document.getElementById(btn.getAttribute('aria-controls')).classList.toggle('is-open', open);
    });
  }

  /* ---- Pointer glow on cards (fine pointers only) ------------------------------------------ */
  function initGlow() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || mqReduce.matches) return;
    $$('[data-glow]').forEach(function (card) {
      var raf = 0;
      card.addEventListener('pointermove', function (e) {
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          var r = card.getBoundingClientRect();
          card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
          card.style.setProperty('--my', (e.clientY - r.top) + 'px');
        });
      });
    });
  }

  /* ---- Mobile CTA bar: step aside while the wizard is on screen -------------------------------- */
  function initBar() {
    var bar = $('#mobile-bar');
    var wiz = document.getElementById('consultation');
    if (!bar || !wiz || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (en) {
      bar.classList.toggle('is-hidden', en[0].isIntersecting);
    }, { rootMargin: '0px 0px -20% 0px', threshold: 0.05 }).observe(wiz);
  }

  /* ---- Article reader (native <dialog>: focus trap + Esc for free) ------------------------------ */
  function initReader() {
    var dlg = $('#reader');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    var current = 0;

    function safeArticle(html) {
      var parsed = new DOMParser().parseFromString(String(html || ''), 'text/html');
      var allowed = { P: 1, UL: 1, OL: 1, LI: 1, STRONG: 1, EM: 1, BR: 1, H3: 1, H4: 1, A: 1, BLOCKQUOTE: 1 };
      function clean(parent) {
        Array.prototype.slice.call(parent.children).forEach(function (node) {
          clean(node);
          if (!allowed[node.tagName]) { node.replaceWith(document.createTextNode(node.textContent)); return; }
          Array.prototype.slice.call(node.attributes).forEach(function (attr) {
            if (node.tagName !== 'A' || attr.name !== 'href') node.removeAttribute(attr.name);
          });
          if (node.tagName === 'A') {
            var href = node.getAttribute('href') || '';
            if (!/^https?:\/\//i.test(href)) node.removeAttribute('href');
            else node.setAttribute('rel', 'noopener noreferrer');
          }
        });
      }
      clean(parsed.body);
      return parsed.body.innerHTML;
    }

    function fill() {
      if (!current) return;
      var t = MR.i18n.t;
      $('#reader-cat').textContent = t('art.' + current + '.cat');
      $('#reader-read').textContent = t('art.' + current + '.read');
      $('#reader-title').textContent = t('art.' + current + '.t');
      $('#reader-body').innerHTML = safeArticle(t('art.' + current + '.body'));
      // "Ask about this topic": WhatsApp message that names the article being read
      var L = MR.contact.msgLang();
      $('#reader-wa').href = MR.contact.waUrl(MR.i18n.tl(L, 'wa.article', { topic: MR.i18n.tl(L, 'art.' + current + '.t') }));
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-article]');
      if (!b) return;
      current = parseInt(b.getAttribute('data-article'), 10);
      fill();
      $('.reader__body', dlg).scrollTop = 0;
      root.classList.add('dialog-open');
      dlg.showModal();
    });
    // Release the scroll lock synchronously on every path; the native `close` event is only a backup
    // (browsers may deliver it on the next rendered frame).
    function release() { root.classList.remove('dialog-open'); current = 0; }
    function closeReader() { if (dlg.open) dlg.close(); release(); }
    $('#reader-close').addEventListener('click', closeReader);
    $('#reader-cta').addEventListener('click', closeReader);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) closeReader(); });
    dlg.addEventListener('cancel', release);   // Esc
    dlg.addEventListener('close', release);
    document.addEventListener('mr:lang', fill);
  }

  function init() {
    initHeader();
    initMenu();
    initAnchors();
    initSpy();
    initReveal();
    initAccordion();
    initGlow();
    initBar();
    initReader();
  }

  MR.ui = { init: init };
})();
