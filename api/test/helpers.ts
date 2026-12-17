import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import type { ApiConfig } from '../src/config.js';
import { hashPassword } from '../src/auth/password.js';
import { SESSION_COOKIE_NAME } from '../src/auth/session.js';

export const TEST_ADMIN_USERNAME = 'admin-user';
export const TEST_ADMIN_PASSWORD = 'StrongTestPass!2026';
export const TEST_SESSION_SECRET = 'a-very-long-test-session-secret-key-32-chars-min';

export function createTestConfig(overrides: Partial<ApiConfig> = {}): ApiConfig {
  return {
    port: 3000,
    host: '127.0.0.1',
    dbPath: ':memory:',
    adminUsername: TEST_ADMIN_USERNAME,
    adminPasswordHash: hashPassword(TEST_ADMIN_PASSWORD),
    sessionSecret: TEST_SESSION_SECRET,
    sessionTtlSeconds: 3600,
    isProduction: false,
    rateLimitMax: 5,
    rateLimitWindowMs: 60000,
    globalRateLimitMax: 120,
    globalRateLimitWindowMs: 60000,
    ...overrides,
  };
}

export function extractSessionCookie(setCookieHeader: string | string[] | undefined): string {
  const headers = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const match = headers.find((h) => h.startsWith(`${SESSION_COOKIE_NAME}=`));
  assert.ok(match, 'Expected session cookie in Set-Cookie header');
  return match.split(';')[0];
}

export async function loginAsAdmin(app: FastifyInstance): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: {
      username: TEST_ADMIN_USERNAME,
      password: TEST_ADMIN_PASSWORD,
    },
  });
  assert.equal(res.statusCode, 200);
  return extractSessionCookie(res.headers['set-cookie']);
}
