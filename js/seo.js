/* SEO helper — shared by the browser (language switch) and tools/build.js (static prerender).
   Pure function: no DOM access, so it can run in Node. */
(function (root) {
  'use strict';

  function digits(s) { return String(s || '').replace(/\D/g, ''); }

  function buildLd(cfg, dict, lang) {
    var base = String(cfg.siteUrl || '').replace(/\/+$/, '');
    var firmId = (base || '') + '/#firm';
    var personId = (base || '') + '/#person';
    var phoneDigits = digits(cfg.phone);
    var hasPhone = /[1-9]/.test(phoneDigits);

    var firm = {
      '@type': 'LegalService',
      '@id': firmId,
      name: dict['brand.name'] + ' — ' + dict['brand.full'],
      description: dict['meta.description'],
      inLanguage: lang,
      knowsAbout: ['civil', 'commercial', 'labor', 'contracts', 'realestate', 'corporate', 'cyber']
        .map(function (k) { return dict['practice.' + k + '.t']; })
    };
    if (base) { firm.url = base + '/'; firm.image = base + '/assets/img/og-image.jpg'; }
    if (hasPhone) firm.telephone = '+' + phoneDigits;
    if (cfg.email) firm.email = cfg.email;

    var person = {
      '@type': 'Person',
      '@id': personId,
      name: dict['brand.name'],
      jobTitle: dict['hero.role'],
      worksFor: { '@id': firmId }
    };
    if (base) person.image = base + '/assets/img/portrait-640.jpg';

    return { '@context': 'https://schema.org', '@graph': [firm, person] };
  }

  root.MR_SEO = { buildLd: buildLd };
})(typeof window !== 'undefined' ? window : globalThis);
