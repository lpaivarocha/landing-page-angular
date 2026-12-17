import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import type { ApiConfig } from '../src/config.js';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import { SESSION_COOKIE_NAME, verifySessionToken } from '../src/auth/session.js';
import {
  TEST_ADMIN_PASSWORD,
  TEST_ADMIN_USERNAME,
  TEST_SESSION_SECRET,
  createTestConfig,
  extractSessionCookie,
  loginAsAdmin,
} from './helpers.js';

describe('API Auth & Security Tests', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp(createTestConfig());
  });

  afterEach(async () => {
    await app.close();
  });

  it('authenticates admin with HttpOnly SameSite=Strict cookie, rejects invalid login, enforces rate limit and protects /api/admin/*', async () => {
    const unauth = await app.inject({ method: 'GET', url: '/api/admin/posts' });
    assert.equal(unauth.statusCode, 401);

    const meUnauth = await app.inject({ method: 'GET', url: '/api/auth/me' });
    assert.equal(meUnauth.statusCode, 401);

    const badLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: TEST_ADMIN_USERNAME, password: 'wrong-password' },
    });
    assert.equal(badLogin.statusCode, 401);

    const validLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASSWORD },
    });
    assert.equal(validLogin.statusCode, 200);
    const rawCookieHeader = String(validLogin.headers['set-cookie']);
    assert.match(rawCookieHeader, /HttpOnly/i);
    assert.match(rawCookieHeader, /SameSite=Strict/i);
    const cookie = extractSessionCookie(validLogin.headers['set-cookie']);

    const meAuth = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    assert.equal(meAuth.statusCode, 200);
    assert.equal(meAuth.json().username, TEST_ADMIN_USERNAME);

    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    });
    assert.equal(logoutRes.statusCode, 200);
    assert.match(String(logoutRes.headers['set-cookie']), /Max-Age=0|Expires=Thu, 01 Jan 1970/i);

    for (let i = 0; i < 3; i++) {
      await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: TEST_ADMIN_USERNAME, password: 'wrong-password' },
      });
    }
    const rateLimited = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: TEST_ADMIN_USERNAME, password: 'wrong-password' },
    });
    assert.equal(rateLimited.statusCode, 429);
  });

  it('verifyPassword is asynchronous (returns a Promise) and validates hashes accurately', async () => {
    const hash = hashPassword('AsyncScryptPass!2026');
    const pendingValid = verifyPassword('AsyncScryptPass!2026', hash);
    assert.equal(
      typeof (pendingValid as unknown as Promise<boolean>)?.then,
      'function',
      'verifyPassword must return a Promise (non-blocking scrypt)',
    );
    assert.equal(await pendingValid, true);
    assert.equal(await verifyPassword('WrongPass!2026', hash), false);
  });

  it('enforces configurable global rate limit on public routes returning 429', async () => {
    const limitedApp = await buildApp(
      createTestConfig({
        globalRateLimitMax: 2,
        globalRateLimitWindowMs: 60000,
      } as Partial<ApiConfig>),
    );
    try {
      const r1 = await limitedApp.inject({ method: 'GET', url: '/api/posts' });
      const r2 = await limitedApp.inject({ method: 'GET', url: '/api/posts' });
      const r3 = await limitedApp.inject({ method: 'GET', url: '/api/posts' });
      assert.equal(r1.statusCode, 200);
      assert.equal(r2.statusCode, 200);
      assert.equal(r3.statusCode, 429);
    } finally {
      await limitedApp.close();
    }
  });

  it('includes jti in session token and revokes session server-side on logout', async () => {
    const cookie = await loginAsAdmin(app);
    const rawToken = cookie.slice(`${SESSION_COOKIE_NAME}=`.length);
    const payload = verifySessionToken(rawToken, TEST_SESSION_SECRET) as {
      sub: string;
      exp: number;
      jti?: string;
    } | null;
    assert.ok(payload?.jti && payload.jti.length >= 16, 'Session payload must include a non-empty jti');

    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    });
    assert.equal(logoutRes.statusCode, 200);

    const replayMe = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    assert.equal(replayMe.statusCode, 401);

    const replayAdmin = await app.inject({
      method: 'GET',
      url: '/api/admin/posts',
      headers: { cookie },
    });
    assert.equal(replayAdmin.statusCode, 401);
  });

  it('rejects cross-origin mutating requests with 403 and allows same-origin', async () => {
    const cookie = await loginAsAdmin(app);

    const crossPost = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: {
        cookie,
        host: 'example.com',
        origin: 'https://evil.example.net',
      },
      payload: {
        slug: 'csrf-attempt',
        status: 'draft',
        publishedAt: '2026-12-15',
        tags: [],
        translations: {
          en: { title: 'Evil', summary: 'Evil', content: 'Evil' },
        },
      },
    });
    assert.equal(crossPost.statusCode, 403);

    const crossLogout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: {
        cookie,
        host: 'example.com',
        origin: 'https://evil.example.net',
      },
    });
    assert.equal(crossLogout.statusCode, 403);

    const crossDelete = await app.inject({
      method: 'DELETE',
      url: '/api/admin/posts/1',
      headers: {
        cookie,
        host: 'example.com',
        origin: 'https://evil.example.net',
      },
    });
    assert.equal(crossDelete.statusCode, 403);

    const emptyOrigin = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie, host: 'example.com', origin: '' },
      payload: { displayName: 'X', role: {}, bio: {}, socialLinks: {} },
    });
    assert.equal(emptyOrigin.statusCode, 403);

    const nullOrigin = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie, host: 'example.com', origin: 'null' },
      payload: { displayName: 'X', role: {}, bio: {}, socialLinks: {} },
    });
    assert.equal(nullOrigin.statusCode, 403);

    const spoofedForwarded = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      remoteAddress: '203.0.113.50',
      headers: {
        cookie,
        host: 'example.com',
        'x-forwarded-host': 'evil.example.net',
        origin: 'https://evil.example.net',
      },
      payload: { displayName: 'X', role: {}, bio: {}, socialLinks: {} },
    });
    assert.equal(spoofedForwarded.statusCode, 403);

    const getAdmin = await app.inject({
      method: 'GET',
      url: '/api/admin/posts',
      headers: { cookie, host: 'example.com', origin: 'https://evil.example.net' },
    });
    assert.equal(getAdmin.statusCode, 200);

    const sameOriginProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: {
        cookie,
        host: 'example.com:443',
        origin: 'https://example.com',
      },
      payload: {
        displayName: 'Same Origin Dev',
        role: {},
        bio: {},
        socialLinks: {},
      },
    });
    assert.equal(sameOriginProfile.statusCode, 200);
  });
});
