/* ==========================================================================
   SITE CONFIGURATION — the only file you need to edit to go live.

   The official number is set below. To change it, edit the two values and run:
       node tools/build.js
   (the build step re-writes the static HTML; the site also applies these
   values in the browser, so it works even if you skip the build).
   Use international format. Only the digits matter for links; the text is shown as written.
   ========================================================================== */
window.SITE_CONFIG = {
  // Shown on the page and used for tel: links (the "Call" buttons).
  // Currently the same official number as WhatsApp — change it if calls go to a different line.
  phone: "+20 10 03021561",

  // Official WhatsApp number: used for EVERY wa.me link (hero/contact buttons, the 7 practice
  // cards, the services, the article reader and the consultation wizard).
  whatsapp: "+20 10 03021561",

  // Optional. Leave empty to hide the e-mail card. Example: "office@example.com"
  email: "",

  // Optional but recommended once the domain is known (no trailing slash).
  // Enables canonical URL, hreflang, Open Graph image URL, JSON-LD url and sitemap.xml.
  siteUrl: "",

  // Language of the WhatsApp message the visitor sends:
  //   "ui"  → same language as the website (default)
  //   "ar" | "en" | "fr" → always write the message in that language.
  // Set a fixed language if the firm only handles inquiries in some languages.
  messageLanguage: "ui",

  wizard: {
    minSummary: 20,   // minimum characters in the case summary
    maxSummary: 450   // keeps the wa.me link comfortably short, even in Arabic
  }
};
