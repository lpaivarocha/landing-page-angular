import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import type { ApiConfig } from '../src/config.js';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import { generateTotpCode, generateTotpSecret } from '../src/auth/totp.js';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  createTwoFactorChallengeToken,
  verifySessionToken,
} from '../src/auth/session.js';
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

  it('AC-03 & AC-04: enforces 2-step TOTP login when ADMIN_TOTP_SECRET is configured, blocks replay and challengeToken misuse, and applies rate limit', async () => {
    const totpSecret = generateTotpSecret();
    const twoFactorApp = await buildApp(
      createTestConfig({
        adminTotpSecret: totpSecret,
        rateLimitMax: 6,
        rateLimitWindowMs: 60000,
      }),
    );

    try {
      // Step 1: valid username + password returns challengeToken without session cookie
      const step1 = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASSWORD },
      });
      assert.equal(step1.statusCode, 200);
      assert.equal(step1.headers['set-cookie'], undefined);
      const step1Body = step1.json();
      assert.equal(step1Body.authenticated, false);
      assert.equal(step1Body.requiresTwoFactor, true);
      assert.ok(typeof step1Body.challengeToken === 'string' && step1Body.challengeToken.length > 20);

      // challengeToken must NOT be accepted as a session cookie
      const misuseMe = await twoFactorApp.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { cookie: `${SESSION_COOKIE_NAME}=${step1Body.challengeToken}` },
      });
      assert.equal(misuseMe.statusCode, 401);

      const misuseAdmin = await twoFactorApp.inject({
        method: 'GET',
        url: '/api/admin/posts',
        headers: { cookie: `${SESSION_COOKIE_NAME}=${step1Body.challengeToken}` },
      });
      assert.equal(misuseAdmin.statusCode, 401);

      // Step 2 with wrong code -> 401
      const validCode = generateTotpCode(totpSecret);
      const wrongCode = validCode === '000000' ? '999999' : '000000';
      const badStep2 = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken: step1Body.challengeToken, code: wrongCode },
      });
      assert.equal(badStep2.statusCode, 401);

      // Expired challengeToken and regular session token must be rejected by /api/auth/verify-2fa
      const expiredChallenge = createTwoFactorChallengeToken(
        TEST_ADMIN_USERNAME,
        TEST_SESSION_SECRET,
        60,
        Date.now() - 120_000,
      );
      const expiredRes = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken: expiredChallenge, code: validCode },
      });
      assert.equal(expiredRes.statusCode, 401);

      const regularSession = createSessionToken(TEST_ADMIN_USERNAME, TEST_SESSION_SECRET, 3600);
      const sessionAsChallenge = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken: regularSession, code: validCode },
      });
      assert.equal(sessionAsChallenge.statusCode, 401);

      // Step 2 with valid code -> 200 + HttpOnly SameSite=Strict session cookie
      const goodStep2 = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken: step1Body.challengeToken, code: validCode },
      });
      assert.equal(goodStep2.statusCode, 200);
      assert.equal(goodStep2.json().authenticated, true);
      assert.equal(goodStep2.json().username, TEST_ADMIN_USERNAME);
      const rawCookie = String(goodStep2.headers['set-cookie']);
      assert.match(rawCookie, /HttpOnly/i);
      assert.match(rawCookie, /SameSite=Strict/i);
      const sessionCookie = extractSessionCookie(goodStep2.headers['set-cookie']);

      const meOk = await twoFactorApp.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { cookie: sessionCookie },
      });
      assert.equal(meOk.statusCode, 200);

      // Replaying the consumed challengeToken must fail (401)
      const replayChallenge = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken: step1Body.challengeToken, code: validCode },
      });
      assert.equal(replayChallenge.statusCode, 401);

      // New challenge + replaying the same TOTP code within the same 30s step must fail (401)
      const secondLogin = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASSWORD },
      });
      assert.equal(secondLogin.statusCode, 200);
      const replayTotp = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken: secondLogin.json().challengeToken, code: validCode },
      });
      assert.equal(replayTotp.statusCode, 401);

      // 5th call to /api/auth/verify-2fa within window hits rate limit (429)
      const rateLimited = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken: secondLogin.json().challengeToken, code: wrongCode },
      });
      assert.equal(rateLimited.statusCode, 429);
    } finally {
      await twoFactorApp.close();
    }
  });

  it('sets Cache-Control: no-store on /api/auth/* and /api/admin/* without affecting public routes', async () => {
    const unauthAdmin = await app.inject({ method: 'GET', url: '/api/admin/posts' });
    assert.equal(unauthAdmin.statusCode, 401);
    assert.equal(unauthAdmin.headers['cache-control'], 'no-store');

    const unauthMe = await app.inject({ method: 'GET', url: '/api/auth/me' });
    assert.equal(unauthMe.statusCode, 401);
    assert.equal(unauthMe.headers['cache-control'], 'no-store');

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASSWORD },
    });
    assert.equal(loginRes.statusCode, 200);
    assert.equal(loginRes.headers['cache-control'], 'no-store');
    const cookie = extractSessionCookie(loginRes.headers['set-cookie']);

    const authAdmin = await app.inject({
      method: 'GET',
      url: '/api/admin/posts',
      headers: { cookie },
    });
    assert.equal(authAdmin.statusCode, 200);
    assert.equal(authAdmin.headers['cache-control'], 'no-store');

    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    });
    assert.equal(logoutRes.statusCode, 200);
    assert.equal(logoutRes.headers['cache-control'], 'no-store');

    const badPayload = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {},
    });
    assert.equal(badPayload.statusCode, 400);
    assert.equal(badPayload.headers['cache-control'], 'no-store');

    const crossOrigin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { host: 'example.com', origin: 'https://evil.example' },
      payload: { username: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASSWORD },
    });
    assert.equal(crossOrigin.statusCode, 403);
    assert.equal(crossOrigin.headers['cache-control'], 'no-store');

    const publicPosts = await app.inject({ method: 'GET', url: '/api/posts' });
    assert.equal(publicPosts.statusCode, 200);
    assert.equal(publicPosts.headers['cache-control'], 'no-cache');
  });

  it('enforces requireSameOrigin on /api/auth/login and /api/auth/verify-2fa', async () => {
    const totpSecret = generateTotpSecret();
    const twoFactorApp = await buildApp(
      createTestConfig({ adminTotpSecret: totpSecret, rateLimitMax: 20 }),
    );
    try {
      const crossOriginLogin = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: {
          host: 'example.com',
          origin: 'https://evil.example',
        },
        payload: { username: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASSWORD },
      });
      assert.equal(crossOriginLogin.statusCode, 403);

      const sameOriginLogin = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: {
          host: 'example.com',
          origin: 'https://example.com',
        },
        payload: { username: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASSWORD },
      });
      assert.equal(sameOriginLogin.statusCode, 200);
      const { challengeToken } = sameOriginLogin.json() as { challengeToken: string };
      const validCode = generateTotpCode(totpSecret);

      const crossOrigin2fa = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        headers: {
          host: 'example.com',
          origin: 'https://evil.example',
        },
        payload: { challengeToken, code: validCode },
      });
      assert.equal(crossOrigin2fa.statusCode, 403);

      const sameOrigin2fa = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        headers: {
          host: 'example.com',
          origin: 'https://example.com',
        },
        payload: { challengeToken, code: validCode },
      });
      assert.equal(sameOrigin2fa.statusCode, 200);
    } finally {
      await twoFactorApp.close();
    }
  });

  it('logs structured warnings on auth/2FA failures without leaking secrets', async () => {
    const totpSecret = generateTotpSecret();
    const twoFactorApp = await buildApp(
      createTestConfig({ adminTotpSecret: totpSecret, rateLimitMax: 20 }),
    );
    const warnings: Array<{ obj: Record<string, unknown>; msg?: string }> = [];
    twoFactorApp.addHook('onRequest', async (request) => {
      request.log.warn = ((obj: Record<string, unknown>, msg?: string) => {
        warnings.push({ obj, msg });
      }) as typeof request.log.warn;
    });

    try {
      const secretPassword = 'WrongSecretPassword!999';
      const badLogin = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: TEST_ADMIN_USERNAME, password: secretPassword },
      });
      assert.equal(badLogin.statusCode, 401);

      const step1 = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASSWORD },
      });
      assert.equal(step1.statusCode, 200);
      const { challengeToken } = step1.json() as { challengeToken: string };

      const badChallenge = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken: 'fake-token-secret-123', code: '123456' },
      });
      assert.equal(badChallenge.statusCode, 401);

      const validCode = generateTotpCode(totpSecret);
      const wrongCode = validCode === '000000' ? '999999' : '000000';
      const badTotp = await twoFactorApp.inject({
        method: 'POST',
        url: '/api/auth/verify-2fa',
        payload: { challengeToken, code: wrongCode },
      });
      assert.equal(badTotp.statusCode, 401);

      assert.equal(warnings.length, 3);
      assert.equal(warnings[0].obj.event, 'auth_login_failed');
      assert.equal(warnings[0].obj.reason, 'invalid_credentials');
      assert.equal(typeof warnings[0].obj.ip, 'string');

      assert.equal(warnings[1].obj.event, 'auth_2fa_failed');
      assert.equal(warnings[1].obj.reason, 'invalid_challenge');

      assert.equal(warnings[2].obj.event, 'auth_2fa_failed');
      assert.equal(warnings[2].obj.reason, 'invalid_totp');

      const serialized = JSON.stringify(warnings);
      assert.equal(serialized.includes(secretPassword), false);
      assert.equal(serialized.includes(challengeToken), false);
      assert.equal(serialized.includes('fake-token-secret-123'), false);
      assert.equal(serialized.includes(wrongCode), false);
    } finally {
      await twoFactorApp.close();
    }
  });

  it('masks unexpected 5xx errors via global error handler while preserving 4xx responses', async () => {
    const isolatedApp = await buildApp(createTestConfig());
    const loggedErrors: Array<{ obj: Record<string, unknown>; msg?: string }> = [];
    isolatedApp.addHook('onRequest', async (request) => {
      request.log.error = ((obj: Record<string, unknown>, msg?: string) => {
        loggedErrors.push({ obj, msg });
      }) as typeof request.log.error;
    });
    isolatedApp.get('/api/test-internal-boom', async () => {
      throw new Error('SQLITE_CORRUPT: internal database detail');
    });
    isolatedApp.get('/api/test-service-unavailable', async () => {
      const err = new Error('Upstream secret detail') as Error & { statusCode?: number };
      err.statusCode = 503;
      throw err;
    });

    try {
      const boomRes = await isolatedApp.inject({
        method: 'GET',
        url: '/api/test-internal-boom',
      });
      assert.equal(boomRes.statusCode, 500);
      assert.deepEqual(boomRes.json(), { error: 'Internal server error' });
      assert.equal(boomRes.body.includes('SQLITE_CORRUPT'), false);

      const upstreamRes = await isolatedApp.inject({
        method: 'GET',
        url: '/api/test-service-unavailable',
      });
      assert.equal(upstreamRes.statusCode, 500);
      assert.deepEqual(upstreamRes.json(), { error: 'Internal server error' });
      assert.equal(upstreamRes.body.includes('Upstream secret detail'), false);
      assert.equal(loggedErrors.length, 2);

      const badJsonRes = await isolatedApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { 'content-type': 'application/json' },
        payload: '{"broken":',
      });
      assert.equal(badJsonRes.statusCode, 400);
      assert.equal(typeof badJsonRes.json().error, 'string');
      assert.equal(badJsonRes.json().stack, undefined);
      assert.equal(badJsonRes.headers['cache-control'], 'no-store');
    } finally {
      await isolatedApp.close();
    }
  });

  it('enforces strict scheme + missing-Origin rules in production and exempts /api/health from global rate limit', async () => {
    const prodApp = await buildApp(
      createTestConfig({
        isProduction: true,
        publicOrigin: 'https://example.com',
        rateLimitMax: 20,
        globalRateLimitMax: 2,
        globalRateLimitWindowMs: 60000,
      }),
    );

    try {
      // /api/health must be exempt from global rate limit
      for (let i = 0; i < 4; i++) {
        const h = await prodApp.inject({ method: 'GET', url: '/api/health' });
        assert.equal(h.statusCode, 200);
      }

      // 1. http:// Origin on production https endpoint -> 403
      const httpOrigin = await prodApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { host: 'example.com', origin: 'http://example.com' },
        payload: { username: 'wrong', password: 'wrong' },
      });
      assert.equal(httpOrigin.statusCode, 403);

      // 2. Missing Origin + no Sec-Fetch-Site/Referer in production -> 403
      const missingOrigin = await prodApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { host: 'example.com' },
        payload: { username: 'wrong', password: 'wrong' },
      });
      assert.equal(missingOrigin.statusCode, 403);

      // 3. Missing Origin with Sec-Fetch-Site: same-origin -> passes origin check (reaches 401 auth)
      const secFetchSame = await prodApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { host: 'example.com', 'sec-fetch-site': 'same-origin' },
        payload: { username: 'wrong', password: 'wrong' },
      });
      assert.equal(secFetchSame.statusCode, 401);

      // 4. Missing Origin with same-origin Referer -> passes origin check (reaches 401 auth)
      const validReferer = await prodApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { host: 'example.com', referer: 'https://example.com/admin/login' },
        payload: { username: 'wrong', password: 'wrong' },
      });
      assert.equal(validReferer.statusCode, 401);

      // 5. Matching https:// Origin -> passes origin check (reaches 401 auth)
      const httpsOrigin = await prodApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { host: 'example.com', origin: 'https://example.com' },
        payload: { username: 'wrong', password: 'wrong' },
      });
      assert.equal(httpsOrigin.statusCode, 401);

      // 6. Spoofed Host + matching spoofed Origin must still be rejected when publicOrigin is pinned
      const spoofedPinned = await prodApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { host: 'evil.example.org', origin: 'https://evil.example.org' },
        payload: { username: 'wrong', password: 'wrong' },
      });
      assert.equal(spoofedPinned.statusCode, 403);

      // 7. Explicit Sec-Fetch-Site: cross-site fails closed even if Referer is present
      const crossSiteSecFetch = await prodApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: {
          host: 'example.com',
          'sec-fetch-site': 'cross-site',
          referer: 'https://example.com/admin/login',
        },
        payload: { username: 'wrong', password: 'wrong' },
      });
      assert.equal(crossSiteSecFetch.statusCode, 403);
    } finally {
      await prodApp.close();
    }
  });
});
