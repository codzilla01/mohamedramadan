/* Styleguide helpers: live token values, icon grid, accordion demo, LTR/RTL toggle. */
(function () {
  'use strict';
  var root = document.documentElement;

  // live token values (never out of sync with css/tokens.css)
  document.querySelectorAll('[data-token]').forEach(function (el) {
    var v = getComputedStyle(root).getPropertyValue(el.getAttribute('data-token')).trim();
    el.textContent = v;
  });

  // icon grid from the sprite
  var grid = document.getElementById('sg-icons');
  document.querySelectorAll('symbol[id^="i-"]').forEach(function (s) {
    var d = document.createElement('div');
    d.className = 'sg-icon' + (s.id === 'i-emblem' ? ' sg-icon--emblem' : '');
    d.innerHTML = '<svg class="icon' + (s.id === 'i-whatsapp' ? ' icon--fill' : '') + '" aria-hidden="true" focusable="false"><use href="#' + s.id + '"/></svg><code class="sg-code">' + s.id + '</code>';
    grid.appendChild(d);
  });

  // accordion demo
  document.querySelectorAll('.acc__trigger').forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open));
      document.getElementById(b.getAttribute('aria-controls')).classList.toggle('is-open', open);
    });
  });

  // direction / language toggle — shows how the system mirrors
  var toggle = document.getElementById('sg-dir');
  toggle.addEventListener('click', function () {
    var rtl = root.dir !== 'rtl';
    root.dir = rtl ? 'rtl' : 'ltr';
    root.lang = rtl ? 'ar' : 'en';
    toggle.setAttribute('aria-pressed', String(rtl));
  });
})();
