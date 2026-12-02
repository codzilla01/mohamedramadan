import crypto from 'node:crypto';

function base32Decode(str) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (let i = 0; i < clean.length; i++) {
    const val = alphabet.indexOf(clean[i]);
    if (val >= 0) bits += val.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export function verifyTOTP(secret, code, window = 1) {
  if (!secret) return true; // TOTP not configured
  const cleanCode = String(code || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) return false;
  const key = base32Decode(secret);
  const counter = Math.floor(Date.now() / 1000 / 30);

  for (let w = -window; w <= window; w++) {
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(BigInt(counter + w));
    const hmac = crypto.createHmac('sha1', key).update(buf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const bin =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    const otp = String(bin % 1000000).padStart(6, '0');
    if (otp === cleanCode) return true;
  }
  return false;
}

export function signSession(secret) {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const sig = crypto.createHmac('sha256', secret || 'local-dev').update(String(exp)).digest('hex');
  return `${exp}.${sig}`;
}

export function verifySession(token, secret) {
  if (!token || !secret) return false;
  const [expStr, sig] = String(token).split('.');
  const exp = Number(expStr);
  if (!exp || Date.now() > exp || !sig) return false;
  const expected = crypto.createHmac('sha256', secret).update(String(exp)).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { ADMIN_SECRET, ADMIN_TOTP_SECRET } = process.env;
  if (!ADMIN_SECRET && !ADMIN_TOTP_SECRET) {
    return res.status(200).json({ ok: true, mode: 'open', token: 'local' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    if (ADMIN_SECRET && body.password !== ADMIN_SECRET) {
      return res.status(401).json({ error: 'كلمة المرور غير صحيحة' });
    }
    if (ADMIN_TOTP_SECRET && !verifyTOTP(ADMIN_TOTP_SECRET, body.totp)) {
      return res.status(401).json({ error: 'رمز التحقق الثنائي (TOTP) غير صحيح' });
    }
    const token = signSession(ADMIN_SECRET || ADMIN_TOTP_SECRET);
    return res.status(200).json({ ok: true, token });
  } catch (e) {
    return res.status(400).json({ error: 'طلب غير صالح' });
  }
}
