/* Content-Security-Policy generator — shared by tools/build.js (writes .htaccess) and
   tools/serve.js --csp (lets you test the site under the real policy).
   The only inline <script> is the tiny language/direction bootstrap in <head>; it is allowed by hash,
   so `script-src` does NOT need 'unsafe-inline'. (JSON-LD is data, not executed.) */
'use strict';
const crypto = require('crypto');

function inlineScriptHashes(html) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html))) {
    if (/\bsrc=/.test(m[1]) || /application\/ld\+json/.test(m[1])) continue;
    out.push("'sha256-" + crypto.createHash('sha256').update(m[2], 'utf8').digest('base64') + "'");
  }
  return out;
}

function policy(html) {
  return [
    "default-src 'self'",
    "script-src 'self' " + inlineScriptHashes(html).join(' '),
    "style-src 'self' 'unsafe-inline'",   // inline style="" attributes (hero stagger delays, sprite)
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; ');
}

module.exports = { policy, inlineScriptHashes };
