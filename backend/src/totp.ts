import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';

// Time-based one-time passwords (RFC 6238) for admin two-factor sign-in. No third-party service is involved:
// the secret is shared once with the admin's authenticator app (Google Authenticator, Microsoft Authenticator,
// Authy, 1Password ...) and every 30 seconds both sides compute the same 6-digit code.

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase();
  let bits = 0, value = 0; const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error('Invalid base32');
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export const generateTotpSecret = (): string => base32Encode(randomBytes(20));

export function totpAt(secret: string, timeMs: number, digits = 6, stepSeconds = 30, algorithm: 'sha1' | 'sha256' | 'sha512' = 'sha1'): string {
  const counter = Math.floor(timeMs / 1000 / stepSeconds);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac(algorithm, base32Decode(secret)).update(msg).digest();
  const off = h[h.length - 1] & 0x0f;
  const bin = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}

/** Accepts the current code and one 30-second step either side, to allow for small clock differences. */
export function verifyTotp(secret: string, code: string, nowMs = Date.now()): boolean {
  const given = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(given)) return false;
  let ok = false;
  for (const drift of [-1, 0, 1]) {
    const expected = totpAt(secret, nowMs + drift * 30000);
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(given))) ok = true;
  }
  return ok;
}

export const otpauthUri = (issuer: string, account: string, secret: string): string =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

// ── Storing the secret: encrypted at rest with a key derived from TOTP_ENCRYPTION_KEY (or JWT_SECRET) ─────────
const keyFor = (material: string, salt: Buffer) => scryptSync(material, salt, 32);

export function encryptSecret(secret: string, material: string): string {
  const salt = randomBytes(16), iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyFor(material, salt), iv);
  const enc = Buffer.concat([c.update(secret, 'utf8'), c.final()]);
  return ['v1', salt.toString('base64'), iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join(':');
}

export function decryptSecret(stored: string, material: string): string {
  const [v, salt, iv, tag, data] = stored.split(':');
  if (v !== 'v1') throw new Error('Unknown secret format');
  const d = createDecipheriv('aes-256-gcm', keyFor(material, Buffer.from(salt, 'base64')), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
}

// ── Recovery codes: single use, shown once, stored only as hashes ───────────────────────────────────────────
const normalizeRecovery = (c: string) => c.toLowerCase().replace(/[^a-z0-9]/g, '');
export const hashRecoveryCode = (c: string): string => createHash('sha256').update(normalizeRecovery(c)).digest('hex');

export function generateRecoveryCodes(count = 8): { plain: string[]; hashes: string[] } {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const plain = Array.from({ length: count }, () => {
    const pick = () => Array.from(randomBytes(4), (b) => alphabet[b % alphabet.length]).join('');
    return `${pick()}-${pick()}`;
  });
  return { plain, hashes: plain.map(hashRecoveryCode) };
}

/** Returns the remaining hashes if the code matched one of them (and removes it), otherwise null. */
export function consumeRecoveryCode(hashes: string[], code: string): string[] | null {
  const h = hashRecoveryCode(code);
  const i = hashes.indexOf(h);
  if (i < 0) return null;
  return hashes.filter((_, idx) => idx !== i);
}
