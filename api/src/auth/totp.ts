import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const DEFAULT_STEP_SECONDS = 30;
const DEFAULT_DIGITS = 6;
const MIN_SECRET_BYTES = 16;

export function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function decodeBase32(secret: string): Buffer {
  const cleaned = secret.replace(/[\s-]+/g, '').replace(/=+$/g, '').toUpperCase();
  if (cleaned.length === 0) {
    throw new Error('Empty Base32 secret');
  }

  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      throw new Error('Invalid Base32 character in TOTP secret');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(output);
}

export function isValidTotpSecret(secret: string): boolean {
  try {
    const decoded = decodeBase32(secret);
    return decoded.length >= MIN_SECRET_BYTES;
  } catch {
    return false;
  }
}

export function generateTotpSecret(byteLength = 20): string {
  const size = Math.max(byteLength, MIN_SECRET_BYTES);
  return encodeBase32(randomBytes(size));
}

export function buildOtpAuthUri(params: {
  secret: string;
  accountName: string;
  issuer: string;
}): string {
  const normalizedSecret = params.secret.replace(/[\s-]+/g, '').toUpperCase();
  const issuer = params.issuer.trim() || 'DevLogCMS';
  const account = params.accountName.trim() || 'admin';
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const query = new URLSearchParams({
    secret: normalizedSecret,
    issuer,
    algorithm: 'SHA1',
    digits: String(DEFAULT_DIGITS),
    period: String(DEFAULT_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

function generateHotpCode(key: Buffer, counter: number): string {
  const counterBuffer = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuffer.writeUInt32BE(high, 0);
  counterBuffer.writeUInt32BE(low, 4);

  const digest = createHmac('sha1', key).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  const otp = binary % 10 ** DEFAULT_DIGITS;
  return String(otp).padStart(DEFAULT_DIGITS, '0');
}

export function generateTotpCode(
  secret: string,
  timeMs: number = Date.now(),
  stepSeconds: number = DEFAULT_STEP_SECONDS,
): string {
  const key = decodeBase32(secret);
  const step = Math.floor(timeMs / 1000 / stepSeconds);
  return generateHotpCode(key, step);
}

export interface TotpVerifyResult {
  valid: boolean;
  step?: number;
}

export function verifyTotpCode(
  secret: string,
  code: string,
  options: { timeMs?: number; window?: number; stepSeconds?: number } = {},
): TotpVerifyResult {
  const cleanedCode = code.trim();
  if (!/^\d{6}$/.test(cleanedCode)) {
    return { valid: false };
  }

  let key: Buffer;
  try {
    key = decodeBase32(secret);
  } catch {
    return { valid: false };
  }

  const timeMs = options.timeMs ?? Date.now();
  const stepSeconds = options.stepSeconds ?? DEFAULT_STEP_SECONDS;
  const window = options.window ?? 1;
  const currentStep = Math.floor(timeMs / 1000 / stepSeconds);
  const providedBuf = Buffer.from(cleanedCode, 'utf8');

  let matchedStep: number | undefined;
  for (let delta = -window; delta <= window; delta++) {
    const candidateStep = currentStep + delta;
    if (candidateStep < 0) {
      continue;
    }
    const expected = generateHotpCode(key, candidateStep);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (timingSafeEqual(providedBuf, expectedBuf) && matchedStep === undefined) {
      matchedStep = candidateStep;
    }
  }

  return matchedStep !== undefined ? { valid: true, step: matchedStep } : { valid: false };
}
