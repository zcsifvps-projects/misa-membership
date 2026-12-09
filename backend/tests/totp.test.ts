import test from 'node:test';
import assert from 'node:assert/strict';
import { base32Encode, base32Decode, totpAt, verifyTotp, generateTotpSecret, encryptSecret, decryptSecret, generateRecoveryCodes, consumeRecoveryCode, otpauthUri } from '../src/totp';

// RFC 6238 Appendix B test vectors (SHA-1, shared secret "12345678901234567890"), 8 digits
const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));
test('matches the RFC 6238 SHA-1 test vectors', () => {
  const vectors: Array<[number, string]> = [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']];
  for (const [t, expected] of vectors) assert.equal(totpAt(RFC_SECRET, t * 1000, 8), expected, `t=${t}`);
});

test('base32 round trip', () => {
  const buf = Buffer.from('hello misa zambia');
  assert.equal(base32Decode(base32Encode(buf)).toString(), 'hello misa zambia');
});

test('accepts the current code and one step either side, rejects older, wrong and malformed codes', () => {
  const s = generateTotpSecret(); const now = 1_700_000_000_000;
  assert.ok(verifyTotp(s, totpAt(s, now), now));
  assert.ok(verifyTotp(s, totpAt(s, now - 30000), now));
  assert.ok(verifyTotp(s, totpAt(s, now + 30000), now));
  assert.ok(!verifyTotp(s, totpAt(s, now - 90000), now));
  assert.ok(!verifyTotp(s, '000000', now) || totpAt(s, now) === '000000');
  for (const bad of ['', '12345', '1234567', 'abcdef', '12 34 5']) assert.ok(!verifyTotp(s, bad, now));
});

test('secrets are encrypted at rest and only open with the right key', () => {
  const s = generateTotpSecret(); const stored = encryptSecret(s, 'key-material-one');
  assert.ok(!stored.includes(s));
  assert.equal(decryptSecret(stored, 'key-material-one'), s);
  assert.throws(() => decryptSecret(stored, 'key-material-two'));
});

test('recovery codes work once', () => {
  const { plain, hashes } = generateRecoveryCodes(8);
  assert.equal(new Set(plain).size, 8);
  const left = consumeRecoveryCode(hashes, plain[3].toUpperCase().replace('-', ' '));
  assert.ok(left && left.length === 7);
  assert.equal(consumeRecoveryCode(left!, plain[3]), null);
  assert.equal(consumeRecoveryCode(hashes, 'nope-nope'), null);
});

test('authenticator link has the issuer and secret', () => {
  const u = otpauthUri('MISA Zambia', 'par@misazambia.org.uk', 'ABCDEFGH');
  assert.match(u, /^otpauth:\/\/totp\/MISA%20Zambia:par%40misazambia\.org\.uk\?secret=ABCDEFGH&issuer=MISA%20Zambia/);
});
