/* ==========================================================================
   QA sweep — paste into the browser console (or load it) on the running site.

     await (await fetch('/tools/qa-sweep.js')).text().then(eval);  // defines window.__sweep
     __sweep()   // → per-language report for the CURRENT viewport width

   For every language it:
     • reveals all sections, opens every FAQ panel, fills the wizard and visits all 6 steps
     • reports whether the page scrolls horizontally
     • lists text-bearing elements that stick out of the viewport
     • lists boxes whose content is clipped (text cut off)
   Resize the window (320, 375, 390, 600, 768, 1024, 1280, 1920 …) and run it again.
   ========================================================================== */
window.__sweep = function () {
  const de = document.documentElement;
  const vw = de.clientWidth;
  const $ = (s) => document.querySelector(s);
  const result = {};
  const TEXT = 'p,h1,h2,h3,h4,a,button,span,li,label,dt,dd,strong,small,figcaption,legend,input,select,textarea';
  const IGNORE_CLIP = '.wizard,.hero,.profile,.contact,.practice-card,.article-card,.portrait-frame,.id-card__avatar,.article-card__art,.reader__body,.bubble,.hero__bg,.contact__bg,picture';

  function scan(label, bag) {
    document.querySelectorAll('main *, footer *, header *, .mobile-bar *').forEach((el) => {
      if (el.closest('.hero__bg,.contact__bg,.practice__bg,svg')) return;
      if (el.closest('[hidden],.menu-panel:not(.is-open),dialog:not([open])')) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return;
      const id = label + ' ' + el.tagName.toLowerCase() + '.' + String(el.className || '').split(' ')[0];
      if ((r.right > vw + 1 || r.left < -1) && el.matches(TEXT)) bag.bad.add(id + ' ' + Math.round(r.left) + '→' + Math.round(r.right));
      if (cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1 && !el.matches(IGNORE_CLIP))
        bag.clipped.add(id + ' scroll' + el.scrollWidth + '>client' + el.clientWidth);
    });
  }

  for (const lang of ['ar', 'en', 'fr']) {
    MR.i18n.set(lang);
    document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-visible'));
    document.querySelectorAll('.acc__trigger').forEach((b) => {
      b.setAttribute('aria-expanded', 'true');
      document.getElementById(b.getAttribute('aria-controls')).classList.add('is-open');
    });
    const bag = { bad: new Set(), clipped: new Set() };

    // fill the wizard through its own UI, then visit every step
    const country = $('#w-country');
    country.value = 'AE'; country.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('input[name=specialty][value=corporate]').click();
    document.querySelector('input[name=urgency][value=mid]').click();
    const sum = $('#w-summary');
    sum.value = 'A long unbroken summary text to test wrapping: ' + 'word '.repeat(60) + 'https://example.com/a/very/long/link/that/should/wrap/instead/of/overflowing/the/card';
    sum.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 0; i < 6; i++) {
      const b = document.querySelector('.stepper__btn[data-goto="' + i + '"]');
      if (b && !b.disabled) b.click();
      else if (i > 0) $('#wizard-next').click();
      scan(lang + ' step' + (i + 1), bag);
    }
    scan(lang + ' page', bag);
    result[lang] = { docOverflow: de.scrollWidth > vw, scrollW: de.scrollWidth, viewW: vw, bad: [...bag.bad].slice(0, 8), clipped: [...bag.clipped].slice(0, 8) };
    $('#wizard-restart').click();
  }
  MR.i18n.set('ar');
  return result;
};
'__sweep ready';
