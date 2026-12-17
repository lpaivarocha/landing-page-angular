import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ApiConfig } from '../config.js';
import type { RevokedSessionsRepository } from '../db/revoked-sessions.repository.js';

export const SESSION_COOKIE_NAME = 'cms_session';
export const TWO_FACTOR_CHALLENGE_TTL_SECONDS = 300;
const TWO_FACTOR_PURPOSE = '2fa-challenge';

export interface SessionPayload {
  sub: string;
  exp: number;
  jti: string;
}

export interface TwoFactorChallengePayload {
  sub: string;
  exp: number;
  jti: string;
  purpose: typeof TWO_FACTOR_PURPOSE;
}

function sign(data: string, secret: string): string {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function createSessionToken(
  username: string,
  secret: string,
  ttlSeconds: number,
  nowMs: number = Date.now(),
): string {
  const payload: SessionPayload = {
    sub: username,
    exp: Math.floor(nowMs / 1000) + ttlSeconds,
    jti: randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = sign(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  nowMs: number = Date.now(),
): SessionPayload | null {
  if (!token) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    return null;
  }

  const expectedSig = sign(encoded, secret);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as
      | (SessionPayload & { purpose?: unknown })
      | null;
    if (
      !parsed ||
      parsed.purpose !== undefined ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string' ||
      parsed.jti.length === 0
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(nowMs / 1000)) {
      return null;
    }
    return { sub: parsed.sub, exp: parsed.exp, jti: parsed.jti };
  } catch {
    return null;
  }
}

export function createTwoFactorChallengeToken(
  username: string,
  secret: string,
  ttlSeconds: number = TWO_FACTOR_CHALLENGE_TTL_SECONDS,
  nowMs: number = Date.now(),
): string {
  const payload: TwoFactorChallengePayload = {
    sub: username,
    exp: Math.floor(nowMs / 1000) + ttlSeconds,
    jti: randomUUID(),
    purpose: TWO_FACTOR_PURPOSE,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = sign(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifyTwoFactorChallengeToken(
  token: string | undefined,
  secret: string,
  nowMs: number = Date.now(),
): TwoFactorChallengePayload | null {
  if (!token) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    return null;
  }

  const expectedSig = sign(encoded, secret);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as TwoFactorChallengePayload | null;
    if (
      !parsed ||
      parsed.purpose !== TWO_FACTOR_PURPOSE ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string' ||
      parsed.jti.length === 0
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(nowMs / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionCookieOptions(config: ApiConfig) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: config.isProduction,
    path: '/',
    maxAge: config.sessionTtlSeconds,
  };
}

export function authenticateSession(
  request: FastifyRequest,
  config: ApiConfig,
  revokedSessionsRepo: RevokedSessionsRepository,
): SessionPayload | null {
  const token = request.cookies[SESSION_COOKIE_NAME];
  const session = verifySessionToken(token, config.sessionSecret);
  if (
    !session ||
    session.sub !== config.adminUsername ||
    revokedSessionsRepo.isRevoked(session.jti)
  ) {
    return null;
  }
  return session;
}

export function buildRequireAuth(
  config: ApiConfig,
  revokedSessionsRepo: RevokedSessionsRepository,
) {
  return async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!authenticateSession(request, config, revokedSessionsRepo)) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
  };
}
