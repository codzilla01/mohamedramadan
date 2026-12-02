/* Entry point — load the publishable content bundle before applying translations. */
(function () {
  'use strict';
  var MR = window.MR;
  var contentUrl = new URL('js/content-overrides.json', document.baseURI);
  fetch(contentUrl, { cache: 'no-store' })
    .then(function (response) { if (!response.ok) throw new Error('No published content bundle'); return response.json(); })
    .catch(function () { return {}; })
    .then(function (overrides) {
      MR.i18n.setOverrides(overrides);
      MR.i18n.init();
      MR.contact.init();
      MR.ui.init();
      MR.wizard.init();
    });
})();
