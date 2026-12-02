(function () {
  'use strict';
  var LOCAL_KEY = 'mr-analytics-v1';
  var SESSION_KEY = 'mr-analytics-session-v1';

  function readLocal() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }

  function writeLocal(data) {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function recordLocal(type, section) {
    var data = readLocal();
    var today = new Date().toISOString().slice(0, 10);
    if (!data.sections) data.sections = {};
    if (!data.daily) data.daily = {};
    if (type === 'visit') {
      data.totalVisits = (data.totalVisits || 0) + 1;
      data.daily[today] = (data.daily[today] || 0) + 1;
    } else if (type === 'section' && section) {
      data.sections[section] = (data.sections[section] || 0) + 1;
    }
    writeLocal(data);
  }

  function sendBeaconEvent(payload) {
    recordLocal(payload.type, payload.section);
    try {
      var body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/analytics', new Blob([body], { type: 'application/json' }));
      } else {
        fetch('/api/analytics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: body,
          keepalive: true
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function init() {
    // Count 1 visit per browser session
    try {
      if (!sessionStorage.getItem(SESSION_KEY)) {
        sessionStorage.setItem(SESSION_KEY, '1');
        sendBeaconEvent({ type: 'visit' });
      }
    } catch (e) {
      sendBeaconEvent({ type: 'visit' });
    }

    // Track section views once per page load
    if (!('IntersectionObserver' in window)) return;
    var seen = {};
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.id;
        if (!id || seen[id]) return;
        seen[id] = true;
        sendBeaconEvent({ type: 'section', section: id });
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.35 });

    document.querySelectorAll('main section[id], header[id]').forEach(function (el) {
      observer.observe(el);
    });

    // Secret long-press (1.5s) on the brand logo to open admin dashboard
    var brand = document.querySelector('.brand');
    if (brand) {
      var pressTimer = null;
      var triggered = false;
      var startPress = function () {
        triggered = false;
        clearTimeout(pressTimer);
        pressTimer = setTimeout(function () {
          triggered = true;
          window.location.href = 'admin.html';
        }, 1500);
      };
      var cancelPress = function () { clearTimeout(pressTimer); };
      brand.addEventListener('mousedown', startPress);
      brand.addEventListener('touchstart', startPress, { passive: true });
      brand.addEventListener('mouseup', cancelPress);
      brand.addEventListener('mouseleave', cancelPress);
      brand.addEventListener('touchend', cancelPress);
      brand.addEventListener('touchcancel', cancelPress);
      brand.addEventListener('click', function (e) {
        if (triggered) e.preventDefault();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
