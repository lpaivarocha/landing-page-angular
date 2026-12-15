import { randomBytes, scrypt, scryptSync, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const KEY_LENGTH = 64;
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const HEX_REGEX = /^[0-9a-f]+$/i;

export function hashPassword(plainPassword: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plainPassword, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  }).toString('hex');
  return `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${salt}:${derived}`;
}

function splitStoredHash(storedHash: string): string[] {
  if (storedHash.startsWith('scrypt:')) {
    return storedHash.split(':');
  }
  if (storedHash.startsWith('scrypt$')) {
    return storedHash.split('$');
  }
  return [];
}

export function isValidPasswordHashFormat(storedHash: string): boolean {
  const parts = splitStoredHash(storedHash);
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const n = Number.parseInt(parts[1], 10);
  const r = Number.parseInt(parts[2], 10);
  const p = Number.parseInt(parts[3], 10);
  const salt = parts[4];
  const expectedHex = parts[5];

  return (
    Number.isInteger(n) &&
    n >= 1024 &&
    Number.isInteger(r) &&
    r > 0 &&
    Number.isInteger(p) &&
    p > 0 &&
    salt.length >= 16 &&
    HEX_REGEX.test(salt) &&
    expectedHex.length >= 64 &&
    expectedHex.length % 2 === 0 &&
    HEX_REGEX.test(expectedHex)
  );
}

function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string,
): Promise<boolean> {
  if (!isValidPasswordHashFormat(storedHash)) {
    return false;
  }

  const parts = splitStoredHash(storedHash);
  const n = Number.parseInt(parts[1], 10);
  const r = Number.parseInt(parts[2], 10);
  const p = Number.parseInt(parts[3], 10);
  const salt = parts[4];
  const expectedBuf = Buffer.from(parts[5], 'hex');

  try {
    const derived = await scryptAsync(plainPassword, salt, expectedBuf.length, { N: n, r, p });
    return derived.length === expectedBuf.length && timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}
