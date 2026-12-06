# Mohamed Ramadan — Protection & Defense Law Firm and Legal Consultancy

A premium, trilingual (Arabic · English · French) website for a law firm and legal consultancy.
Plain HTML, CSS and JavaScript: **no framework, no build tool, no runtime dependencies, no third-party requests.**

> **Status: ready for content review and a live test; not yet ready to publish.**
> The official WhatsApp number **+20 10 03021561** is set (it also feeds the "Call" buttons, see below). The domain
> is still empty, and several pieces of copy were written without a source document and need the lawyer's
> sign-off (see *Content to confirm*).

---

## Quick start

Open `index.html` in a browser — it works directly from the folder. For a local server (recommended, needed for the
clipboard button and for testing the production security policy):

```powershell
node tools/serve.js            # http://localhost:5173
node tools/serve.js 5174 --csp # same site, served with the production Content-Security-Policy
```

Node 18+ is only needed for these helper scripts, never by the website itself.

## Before you launch (checklist)

1. **Numbers — done:** [`js/config.js`](js/config.js) holds `whatsapp` and `phone`, both `+20 10 03021561`. Every WhatsApp
   link on the site is built from `whatsapp`; the `tel:` links ("Call" button in the mobile bar, contact card) use
   `phone`. If calls should go to a different line, change only `phone`. **Send yourself a test** from a phone before
   launch (see *WhatsApp links*). To change a number later, edit it there and run `node tools/build.js`.
2. **Set `siteUrl`** (e.g. `https://www.your-domain.com`) once the domain is known. This enables the canonical URL,
   `hreflang`, Open Graph image URL, JSON-LD `url` and `sitemap.xml`.
3. Optionally set `email` (hidden when empty) and `messageLanguage` (see *WhatsApp message language*).
4. Run **`node tools/build.js`**. It re-writes the Arabic default text, links, SEO block, JSON-LD, `robots.txt`,
   `sitemap.xml` and `.htaccess`, then runs all checks (it must report `0 error(s)`).
5. Confirm the copy listed in **Content to confirm** and replace anything that is not accurate.
6. Upload the folder's *contents* (not the folder itself) to the web root, e.g. Hostinger `public_html`. Activate SSL, then uncomment the HTTPS redirect at the bottom of `.htaccess`.

## What you get

| Section | Visual identity |
|---|---|
| Premium navigation | Glass-on-navy sticky header, active-section indicator, scroll-progress line, language switcher, full-screen menu below 1200 px |
| Cinematic hero | Real portrait in an arched frame, navy gradient overlay, staggered (restrained) type entrance, gold arch/emblem/grid details; full-bleed poster layout on phones |
| Professional profile | Ivory editorial layout, sticky identity card, § motif, four principles |
| Legal practice areas | Navy bento grid, **7 interactive cards** with custom icons, hover lift/glow/icon fill, per-card WhatsApp inquiry |
| Legal services | Numbered editorial index (each service has its own WhatsApp link) + a clear **free preliminary guidance vs. formal representation** panel |
| Consultation process | Horizontal timeline (vertical on tablet/phone) |
| Consultation wizard | 6-step intake → formatted WhatsApp message (details below) |
| Insights & articles | Editorial cards + accessible reader dialog (3 starter articles) |
| FAQ | Animated accordion, 8 questions |
| Contact & WhatsApp | Deep-navy section, gold WhatsApp card, phone, wizard shortcut, optional e-mail |
| Footer | Navigation, specialties, disclaimer, privacy note, language switcher |
| Mobile bottom CTA bar | Call · WhatsApp · Consult; steps aside while the wizard is on screen |

Also: the **reusable design system** (`styleguide.html`), optimized images, self-hosted fonts, SEO metadata + JSON-LD,
security headers, and a QA toolchain (`tools/`).

## Project structure

```
index.html            the page (semantic HTML; Arabic default text is pre-rendered from the dictionaries)
styleguide.html       living design-system documentation (noindex)
css/
  fonts.css           self-hosted @font-face (Inter, IBM Plex Sans Arabic)
  tokens.css          ← design tokens: colour, type, space, radius, shadow, motion, theme scopes
  base.css            reset, typography, layout primitives, a11y helpers, reduced-motion
  components.css      buttons, chips, cards, forms, choice cards, accordion, dialog, notice, language switcher
  sections.css        each section's identity + all responsive layouts
  styleguide.css      styleguide-only layout
js/
  config.js           ← the only file to edit to go live (numbers, domain, options)
  i18n/{ar,en,fr}.js  ← all copy, one key per string (250 keys × 3 languages)
  i18n.js             language engine (instant switch, RTL/LTR, meta + JSON-LD update, persistence)
  contact.js          builds every wa.me / tel: / mailto: link from config.js
  ui.js               header, menu, scroll-spy, reveal, accordion, glow, article reader
  wizard.js           the consultation wizard
  seo.js              JSON-LD builder (shared with the build script)
  main.js, styleguide.js
assets/
  img/                portrait (webp + jpg, 480/640), og-image.jpg, icons
  fonts/              woff2 files
tools/
  build.js            prerender + QA checks (`--check` = checks only)
  serve.js            static server (`--csp` to test the production policy)
  csp.js              Content-Security-Policy generator
  qa-sweep.js         browser-console layout sweep (overflow/clipping in all 3 languages)
.htaccess             Apache: compression, caching, security headers, CSP (generated)
robots.txt            generated (sitemap.xml appears once siteUrl is set)
```

## Design system

Everything reads tokens from `css/tokens.css`; open **`styleguide.html`** to see colours (live values), type scale,
space/radius/elevation/motion, every component, and all icons, with a one-click RTL toggle.

* **Colour** — Deep Navy `#081426`, Secondary Navy `#142945`, Gold `#C9A96E`, Light Gold `#E7D2A7`, Ivory `#F6F3ED`, text `#F7F6F2`. Derived neutrals are documented in the tokens. Gold *text* on ivory uses the darker `gold-700` to pass WCAG AA.
* **Theme scopes** — `.theme-dark`, `.theme-navy`, `.theme-deep`, `.theme-light`, `.theme-ivory-deep`. Sections alternate dark/light; components adapt automatically.
* **Type** — Inter (EN/FR) and IBM Plex Sans Arabic (AR). Arabic gets no letter-spacing/uppercase and a taller line-height; French uses non-breaking spaces before `? ! : ;` and inside « ».
* **RTL** — logical CSS properties throughout (no per-direction overrides); directional icons use `.icon--dir`; phone numbers are isolated with `.phone`.
* **Motion** — CSS transitions/keyframes only; two easings, four durations; fully disabled under `prefers-reduced-motion`.

## Languages

* Switch instantly with the AR / EN / FR control (header, menu panel, footer). `lang`, `dir`, page title, meta description, Open Graph locale and JSON-LD all update; the choice is remembered in the browser (`localStorage`) and can be linked with `?lang=en` / `?lang=fr`.
* Default is **Arabic** (the page is pre-rendered in Arabic). The browser language is deliberately *not* auto-detected, because many Arabic speakers use English-language browsers.
* **To edit any text**, change the key in `js/i18n/ar.js`, `en.js` and `fr.js`, then run `node tools/build.js`. The build fails if a key is missing in any language, if `{placeholders}` differ, or if the HTML references an unknown key.
* Country names in the wizard come from the browser's `Intl.DisplayNames`, so they are localised automatically.

## WhatsApp links (which message the client sends)

Every button opens `https://wa.me/201003021561?text=…` with a ready message addressed to the lawyer and
written in the visitor's language (Arabic message: «السلام عليكم أستاذ محمد…»). The message depends on where the
visitor clicked, so the firm immediately knows the topic:

| Where the visitor clicks | Message they send |
|---|---|
| One of the **7 practice cards** | "I would like to inquire about a matter related to *«Labor Law»*. Could you guide me on the next step?" (topic = that card) |
| A **service** in the services list (6) | "I would like to ask about the service *«Contract drafting & review»*. How can we get started?" |
| **Ask about this topic** inside an article | "I read the article *«…title…»* on your website and would like to ask about a similar matter." |
| **Consultation wizard** (step 6) | Full inquiry: country, specialty, urgency and the client's own case summary, plus the preliminary-inquiry reminder |
| Generic buttons (contact card, mobile bar, FAQ help) | "I would like to ask about a legal consultation." |

The wording lives in `js/i18n/*.js` (`wa.*` keys). Numbers live only in `js/config.js`. The firm's number is also
shown in the contact card and in the wizard's last step, so a client can copy the message into WhatsApp manually if the
link does not open.

## Consultation wizard

Country → specialty → urgency → short case summary → **review the generated message** → open WhatsApp.

* **No backend, nothing stored or transmitted.** Answers live in memory and become a `wa.me` link the visitor chooses to open. The site says exactly that, and nothing more.
* Privacy guidance is shown beside the wizard and in the FAQ: no passwords, verification codes (OTP), card numbers or full ID documents. A soft warning appears if the summary looks like it contains such data (long digit strings, "password", "OTP", "رمز التحقق", "mot de passe"…).
* Validation blocks each step; forward jumps from the stepper re-validate every step in between. The summary is limited to 450 characters so the `wa.me` link stays short even in Arabic.
* The final step offers **Open WhatsApp** (a real link, so pop-up blockers cannot interfere) and **Copy message**.
* The message is written in the website language (or a fixed language via `messageLanguage`). Format: `*bold labels*`, one field per line, the visitor's summary, and a one-line reminder that it is a preliminary inquiry.

## Trust & legal accuracy (what was done on purpose)

* The site **does not claim**: qualifications, years of experience, bar memberships, awards, case results, testimonials, client numbers, or official affiliations. None were provided, so none appear. The hero facts are limited to things that are true by construction (7 specialties, preliminary guidance is free, this site stores no data).
* *Free preliminary guidance* and *formal legal representation* are explicitly distinguished (services panel, process, FAQ, wizard review, contact, footer).
* Professional disclaimer in the contact section and footer; privacy note in the footer; each article carries "general information, not legal advice".
* The portrait is the **real photo** supplied (`محمد رمضان.jpg`). It is 640 × 640 px, so it is never displayed larger than its native resolution on desktop (≈ 520 px) and the avatar crop is downscaled, not stretched. A higher-resolution original would sharpen the hero on retina screens: replace `assets/img/portrait-*.{jpg,webp}`.

### Content to confirm (written without a source document)

Review and correct these with the lawyer before publishing:

1. Job title "Lawyer & Legal Consultant" and the profile paragraphs.
2. Practice-area and service descriptions (especially "representation before the competent bodies").
3. Policy statements: preliminary guidance is free; formal engagement needs a **written agreement**; **scope and fees are agreed in writing before work starts**; fees depend on scope.
4. The three starter articles — generic, jurisdiction-neutral educational text. Replace or have them reviewed.
5. Which languages the firm can actually serve (see `messageLanguage`), and the greeting used in messages ("أستاذ محمد" / "Mr." / "Maître").
6. The country list in `js/wizard.js` (`COUNTRIES`): Arab states plus "Another country".
7. Any credentials, registrations or memberships — add them **only** if verified.

## Accessibility

Skip link; one `h1`; landmarks; visible 3 px focus rings; every control reachable by keyboard; radio cards use native inputs; accordion uses `aria-expanded`/`aria-controls`; wizard progress announced via a live region and focus moves to each step title; the article reader is a native `<dialog>` (focus trap, Esc, focus returns); the mobile menu makes the page inert while open; language changes are announced; `prefers-reduced-motion` honoured; colour pairs verified against WCAG AA (`node tools/build.js` prints every ratio; lowest is 4.94 : 1).

## Performance & security

* Self-hosted WOFF2 fonts (`font-display: swap`), Arabic font only fetched when Arabic text is shown; portrait served as WebP (31 KB) with JPEG fallback and explicit dimensions (no layout shift); inline SVG icon sprite; no third-party requests (also good for visitor privacy).
* `.htaccess` enables compression and long caching for fonts/images, and sends `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` and a strict **Content-Security-Policy** (`script-src 'self'` plus the hash of the single inline bootstrap script — no `'unsafe-inline'` for scripts). If you edit that inline script, re-run `node tools/build.js` to refresh the hash.
* No tracking cookies or analytics. The visitor page stores the language choice; the admin dashboard stores editing drafts locally in the administrator’s browser.

## Testing performed

Run on 2026-11-30 against the final files, in a Chromium-based browser pane (Windows). Animation-dependent checks were done by finishing the animations programmatically, because the pane throttles hidden-page animations.

| Area | Result |
|---|---|
| Build checks (`node tools/build.js`) | 0 errors: 250 keys × 3 languages in parity, placeholders match, no duplicate ids, every `#anchor`/`aria-*`/icon reference resolves, all local files exist, every `<img>` has alt + dimensions, no third-party requests, 22 contrast pairs pass |
| Navigation | All 43 in-page links resolve; skip link moves focus to `<main>`; scroll-spy marks the section in view; mobile menu opens/closes with button, Esc and link click |
| Language switching | AR ⇄ EN ⇄ FR at runtime: `lang`/`dir`, title, meta, JSON-LD, wizard labels, country names, WhatsApp messages and open dialogs all update; 326 text nodes per language, no Arabic leaking into EN/FR and no stray Latin in AR |
| RTL/LTR rendering | Screenshots reviewed: every section in Arabic on desktop; hero, wizard review/send and article dialog in English; practice grid in French; hero, profile, practice cards, menu and wizard on a 390 px phone (Arabic); hero and profile on an 820 px tablet (English). The remaining combinations were covered by the automated overflow sweep, not by eye. |
| Wizard | Every step blocks on invalid input; sensitive-data warning; edit buttons; stepper jump re-validation (a real bypass was found and fixed); restart clears state; language switch mid-wizard; copy button (real click) |
| WhatsApp messages | After the real number was set: all 51 topic links (7 cards + 6 services + 3 articles + generic buttons, × 3 languages) decoded and checked: host `wa.me`, number `201003021561`, message names the right topic in the right language, percent-encoding correct, `target="_blank"`, `rel="noopener noreferrer"`. Wizard output checked in Arabic (link 1,905 characters). **Not yet tested from a real phone / the WhatsApp app**: please send yourself one test message from each link type. |
| Responsive / overflow | `tools/qa-sweep.js` (all wizard steps, all FAQ items open, 3 languages) at 320, 360, 375, 390, 430, 520, 600, 700, 768, 900, 1024, 1150, 1199, 1200, 1280, 1440, 1920 px: no horizontal overflow or clipped text. The sweep found and I fixed: header overflow in EN/FR on phones, wizard buttons at 320 px, a header overflow at 1100 px in French, and a wizard card that could be scrolled sideways by focus. |
| Keyboard | Tab order (skip → brand → nav → language → CTAs), Enter/Space on FAQ, article dialog open/Esc/focus return, menu Esc/focus return, scroll-lock release |
| Console | 0 errors on every load |
| CSP | Language switch, wizard and dialog exercised under the production policy: 0 violations |
| Loading (local, uncompressed) | DOMContentLoaded ≈ 150 ms, load ≈ 220 ms, CLS 0, 21 requests, ≈ 470 KB raw (fonts 177, JS 109 incl. all 3 dictionaries, CSS 72, HTML 82, image 31). The text assets will shrink further with the server's gzip/brotli (not measured here). An English visit downloads only Inter (47 KB), not the Arabic fonts. |
| Reduced motion | The reduced-motion CSS was applied in the page: animations/transitions collapse, hero text visible immediately, `.reveal` shown, ambient motion stopped |

After the official number and the service/article links were added, the link audit, the wizard run and the overflow sweep (page + article dialog, 3 languages) were repeated at 320, 390, 820 and 1366 px: no issues.

**Not tested (please do before launch):** Safari and Firefox; real iOS/Android devices; a screen reader (NVDA/VoiceOver); first/largest-contentful-paint and Lighthouse scores (not measurable in this environment); the real WhatsApp hand-off with the final number.

## Content dashboard

Open admin.html through the local server (npm run serve) to edit every translated text key, the portrait and social image, and contact settings. Edits are saved as a browser-local draft and preview in that browser, and can be carried between browsers with the Import file button.

The dashboard is protected by a password gate (see `js/admin-gate.js`): visitors must enter the admin password before the editing UI is shown, and a «تسجيل الخروج» button locks the page again. Only a SHA-256 fingerprint of the password is stored in the code, never the password itself. A correct entry keeps the page unlocked for 12 hours in the same tab (or in the same browser if «إبقاء الجلسة مفتوحة» is ticked); the choice is remembered on the next visit. Five wrong attempts lock the form for a minute, with a live countdown on the button; the error area tells the visitor how many attempts are left, and typing clears the error state.

Because the site is static, this gate is a deterrent, not server-side security: anyone who can open admin.html can read the page source. The dashboard has no download or direct-publish buttons and never writes files on the hosting account, so the gate only protects the editing UI.

The dashboard also has a «تغيير كلمة السر» button in the toolbar. It opens a dialog that asks for the current password, validates the new one (at least 10 characters, letters and numbers, with a live strength meter), stores only its fingerprint, and signs the session again so the administrator stays logged in.

Because the site is static, a password changed from the dashboard applies to **that browser only** (it is kept in the browser's local storage and can be restored with «استعادة كلمة السر الافتراضية» in the dialog). To change the password for every device, edit `GATE_HASH` in `js/admin-gate.js` and generate the fingerprint with:

```bash
node -e "const c=require('crypto');console.log(c.createHash('sha256').update('mr-admin-gate-v1|NEW_PASSWORD','utf8').digest('hex'))"
```
The dashboard and content override workflow were added after the checks documented above; they have not been run through that earlier QA sweep.

## Maintenance commands

```powershell
node tools/build.js          # prerender + all checks (run after editing copy, config or the head script)
node tools/build.js --check  # checks only, never writes
node tools/serve.js          # preview
```

To re-run the layout sweep: open the site, resize the window, paste in the console
`await (await fetch('/tools/qa-sweep.js')).text().then(eval); __sweep()`.

## Known limits

* The original site was **not found** on the machine, so nothing could be carried over from it; this is a full redesign built from the brief. If it had features (forms, galleries, a blog), tell me and they can be added.
* No backend by design: there is no database, so nothing is "saved"; if you later add one, update the privacy copy first.
* A single static page with language switching by `?lang=`: search engines see the Arabic default, with `hreflang` alternates once `siteUrl` is set.
