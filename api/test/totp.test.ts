import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOtpAuthUri,
  decodeBase32,
  encodeBase32,
  generateTotpCode,
  generateTotpSecret,
  isValidTotpSecret,
  verifyTotpCode,
} from '../src/auth/totp.js';

// RFC 6238 SHA-1 test seed: ASCII "12345678901234567890" (20 bytes)
const RFC6238_SEED_BASE32 = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('TOTP (RFC 6238) & Base32 Unit Tests (AC-01, AC-05)', () => {
  it('encodes and decodes Base32 round-trip and rejects invalid characters', () => {
    const raw = Buffer.from('12345678901234567890', 'ascii');
    const encoded = encodeBase32(raw);
    assert.equal(encoded, RFC6238_SEED_BASE32);
    assert.deepEqual(decodeBase32(encoded), raw);
    assert.deepEqual(decodeBase32('gezd-gnbv gy3t-qojq gezd-gnbv gy3t-qojq'), raw);

    assert.throws(() => decodeBase32('INVALID!SECRET'), /Invalid Base32/);
    assert.throws(() => decodeBase32('   '), /Empty Base32/);
  });

  it('matches official RFC 6238 SHA-1 6-digit test vectors', () => {
    // RFC 6238 Table 1 (last 6 digits of 8-digit vectors for SHA-1)
    assert.equal(generateTotpCode(RFC6238_SEED_BASE32, 59_000), '287082');
    assert.equal(generateTotpCode(RFC6238_SEED_BASE32, 1_111_111_109_000), '081804');
    assert.equal(generateTotpCode(RFC6238_SEED_BASE32, 1_234_567_890_000), '005924');
  });

  it('verifies codes within ±1 time step (30s) and rejects codes outside window or malformed', () => {
    const baseTimeMs = 1_700_000_010_000;
    const codeAtT = generateTotpCode(RFC6238_SEED_BASE32, baseTimeMs);
    const codeAtMinus30 = generateTotpCode(RFC6238_SEED_BASE32, baseTimeMs - 30_000);
    const codeAtPlus30 = generateTotpCode(RFC6238_SEED_BASE32, baseTimeMs + 30_000);
    const codeAtMinus60 = generateTotpCode(RFC6238_SEED_BASE32, baseTimeMs - 60_000);
    const codeAtPlus60 = generateTotpCode(RFC6238_SEED_BASE32, baseTimeMs + 60_000);

    const currentStep = Math.floor(baseTimeMs / 1000 / 30);

    assert.deepEqual(verifyTotpCode(RFC6238_SEED_BASE32, codeAtT, { timeMs: baseTimeMs }), {
      valid: true,
      step: currentStep,
    });
    assert.deepEqual(verifyTotpCode(RFC6238_SEED_BASE32, codeAtMinus30, { timeMs: baseTimeMs }), {
      valid: true,
      step: currentStep - 1,
    });
    assert.deepEqual(verifyTotpCode(RFC6238_SEED_BASE32, codeAtPlus30, { timeMs: baseTimeMs }), {
      valid: true,
      step: currentStep + 1,
    });

    assert.equal(verifyTotpCode(RFC6238_SEED_BASE32, codeAtMinus60, { timeMs: baseTimeMs }).valid, false);
    assert.equal(verifyTotpCode(RFC6238_SEED_BASE32, codeAtPlus60, { timeMs: baseTimeMs }).valid, false);
    assert.equal(verifyTotpCode(RFC6238_SEED_BASE32, '12345', { timeMs: baseTimeMs }).valid, false);
    assert.equal(verifyTotpCode(RFC6238_SEED_BASE32, 'abcdef', { timeMs: baseTimeMs }).valid, false);
  });

  it('generates high-entropy Base32 secrets (>= 160 bits) and valid otpauth:// URIs', () => {
    const secret = generateTotpSecret();
    assert.equal(isValidTotpSecret(secret), true);
    assert.ok(decodeBase32(secret).length >= 20);
    assert.equal(isValidTotpSecret('JBSWY3DP'), false, 'Short secret (<16 bytes) must be rejected');
    assert.equal(isValidTotpSecret('NOT-BASE32!@#'), false);

    const uri = buildOtpAuthUri({
      secret,
      accountName: 'admin',
      issuer: 'DevLogCMS',
    });
    assert.match(uri, /^otpauth:\/\/totp\/DevLogCMS:admin\?/);
    const parsed = new URL(uri);
    assert.equal(parsed.searchParams.get('secret'), secret);
    assert.equal(parsed.searchParams.get('issuer'), 'DevLogCMS');
    assert.equal(parsed.searchParams.get('digits'), '6');
    assert.equal(parsed.searchParams.get('period'), '30');
  });
});
