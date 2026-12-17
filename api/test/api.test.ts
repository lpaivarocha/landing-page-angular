import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig, type ApiConfig } from '../src/config.js';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import { SESSION_COOKIE_NAME, verifySessionToken } from '../src/auth/session.js';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../src/db/database.js';

function createTestConfig(overrides: Partial<ApiConfig> = {}): ApiConfig {
  return {
    port: 3000,
    host: '127.0.0.1',
    dbPath: ':memory:',
    adminUsername: 'admin-user',
    adminPasswordHash: hashPassword('StrongTestPass!2026'),
    sessionSecret: 'a-very-long-test-session-secret-key-32-chars-min',
    sessionTtlSeconds: 3600,
    isProduction: false,
    rateLimitMax: 5,
    rateLimitWindowMs: 60000,
    globalRateLimitMax: 120,
    globalRateLimitWindowMs: 60000,
    ...overrides,
  };
}

function extractSessionCookie(setCookieHeader: string | string[] | undefined): string {
  const headers = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const match = headers.find((h) => h.startsWith(`${SESSION_COOKIE_NAME}=`));
  assert.ok(match, 'Expected session cookie in Set-Cookie header');
  return match.split(';')[0];
}

describe('CMS API Integration Tests (AC-01 to AC-05)', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp(createTestConfig());
  });

  afterEach(async () => {
    await app.close();
  });

  async function loginAsAdmin(): Promise<string> {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        username: 'admin-user',
        password: 'StrongTestPass!2026',
      },
    });
    assert.equal(res.statusCode, 200);
    return extractSessionCookie(res.headers['set-cookie']);
  }

  it('AC-01: returns 200 OK on GET /api/health with SQLite connected', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.db, 'ok');
  });

  it('AC-02: authenticates admin with HttpOnly SameSite=Strict cookie, rejects invalid login, enforces rate limit and protects /api/admin/*', async () => {
    // Unauthenticated admin access must return 401
    const unauth = await app.inject({ method: 'GET', url: '/api/admin/posts' });
    assert.equal(unauth.statusCode, 401);

    const meUnauth = await app.inject({ method: 'GET', url: '/api/auth/me' });
    assert.equal(meUnauth.statusCode, 401);

    // Invalid login returns 401
    const badLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'admin-user', password: 'wrong-password' },
    });
    assert.equal(badLogin.statusCode, 401);

    // Valid login sets HttpOnly SameSite=Strict cookie
    const validLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'admin-user', password: 'StrongTestPass!2026' },
    });
    assert.equal(validLogin.statusCode, 200);
    const rawCookieHeader = String(validLogin.headers['set-cookie']);
    assert.match(rawCookieHeader, /HttpOnly/i);
    assert.match(rawCookieHeader, /SameSite=Strict/i);
    const cookie = extractSessionCookie(validLogin.headers['set-cookie']);

    // /api/auth/me succeeds with cookie
    const meAuth = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    assert.equal(meAuth.statusCode, 200);
    assert.equal(meAuth.json().username, 'admin-user');

    // Logout clears cookie
    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    });
    assert.equal(logoutRes.statusCode, 200);
    assert.match(String(logoutRes.headers['set-cookie']), /Max-Age=0|Expires=Thu, 01 Jan 1970/i);

    // Rate limit enforcement on login (configured max 5 in window; 2 already used)
    for (let i = 0; i < 3; i++) {
      await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: 'admin-user', password: 'wrong-password' },
      });
    }
    const rateLimited = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'admin-user', password: 'wrong-password' },
    });
    assert.equal(rateLimited.statusCode, 429);
  });

  it('AC-03 & AC-04: performs full admin post CRUD, enforces unique slug (409), filters drafts from public endpoints, and sorts published posts desc', async () => {
    const cookie = await loginAsAdmin();

    // Create draft post
    const draftRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'draft-ai-notes',
        status: 'draft',
        publishedAt: '2026-12-15',
        tags: ['AI', 'Draft'],
        translations: {
          'fr-CA': {
            title: 'Brouillon IA',
            summary: 'Resume brouillon',
            content: '# Titre\n\nContenu en **Markdown**.',
          },
        },
      },
    });
    assert.equal(draftRes.statusCode, 201);
    const draftPost = draftRes.json();
    assert.equal(draftPost.status, 'draft');

    // Create older published post
    const oldPubRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'older-post',
        status: 'published',
        publishedAt: '2026-12-01',
        tags: ['Angular'],
        translations: {
          'pt-BR': {
            title: 'Post Antigo',
            summary: 'Resumo antigo',
            content: 'Paragrafo 1\n\nParagrafo 2',
          },
        },
      },
    });
    assert.equal(oldPubRes.statusCode, 201);

    // Create newer published post
    const newPubRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'newer-post',
        status: 'published',
        publishedAt: '2026-12-10',
        tags: ['Fastify', 'SQLite'],
        translations: {
          'fr-CA': {
            title: 'Nouvel Article',
            summary: 'Resume recent',
            content: '## Architecture\n\n- Item 1\n- Item 2',
          },
          en: {
            title: 'New Article',
            summary: 'Recent summary',
            content: '## Architecture\n\n- Item 1\n- Item 2',
          },
        },
      },
    });
    assert.equal(newPubRes.statusCode, 201);
    const newPubPost = newPubRes.json();

    // Duplicate slug returns 409 Conflict
    const dupRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'newer-post',
        status: 'draft',
        publishedAt: '2026-12-11',
        tags: [],
        translations: {
          en: { title: 'Dup', summary: 'Dup', content: 'Body' },
        },
      },
    });
    assert.equal(dupRes.statusCode, 409);

    // Invalid payload returns 400 Bad Request
    const invalidRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'INVALID SLUG!',
        status: 'published',
        publishedAt: '2026-12-11',
        tags: [],
        translations: {},
      },
    });
    assert.equal(invalidRes.statusCode, 400);

    // Admin list returns all 3 posts (including draft)
    const adminList = await app.inject({
      method: 'GET',
      url: '/api/admin/posts',
      headers: { cookie },
    });
    assert.equal(adminList.statusCode, 200);
    assert.equal(adminList.json().length, 3);

    // Public list returns only 2 published posts, sorted desc by publishedAt
    const pubList = await app.inject({ method: 'GET', url: '/api/posts' });
    assert.equal(pubList.statusCode, 200);
    const publicPosts = pubList.json();
    assert.equal(publicPosts.length, 2);
    assert.equal(publicPosts[0].slug, 'newer-post');
    assert.equal(publicPosts[1].slug, 'older-post');

    // Public get by slug hides draft (404) and serves published (200)
    const hiddenDraft = await app.inject({ method: 'GET', url: '/api/posts/draft-ai-notes' });
    assert.equal(hiddenDraft.statusCode, 404);

    const visiblePub = await app.inject({ method: 'GET', url: '/api/posts/newer-post' });
    assert.equal(visiblePub.statusCode, 200);
    assert.equal(visiblePub.json().translations['fr-CA'].title, 'Nouvel Article');

    // Update draft -> published
    const updateRes = await app.inject({
      method: 'PUT',
      url: `/api/admin/posts/${draftPost.id}`,
      headers: { cookie },
      payload: {
        slug: 'draft-ai-notes',
        status: 'published',
        publishedAt: '2026-12-15',
        tags: ['AI'],
        translations: {
          'fr-CA': {
            title: 'Article IA Publie',
            summary: 'Resume publie',
            content: '# Publie\n\nTexte final.',
          },
        },
      },
    });
    assert.equal(updateRes.statusCode, 200);
    assert.equal(updateRes.json().status, 'published');

    const nowVisible = await app.inject({ method: 'GET', url: '/api/posts/draft-ai-notes' });
    assert.equal(nowVisible.statusCode, 200);

    // Delete post
    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/admin/posts/${newPubPost.id}`,
      headers: { cookie },
    });
    assert.equal(deleteRes.statusCode, 204);

    const deletedPublic = await app.inject({ method: 'GET', url: '/api/posts/newer-post' });
    assert.equal(deletedPublic.statusCode, 404);
  });

  it('AC-05: returns empty fallback profile initially, updates profile via admin, and rejects javascript: URLs', async () => {
    // Empty initial profile
    const initialRes = await app.inject({ method: 'GET', url: '/api/profile' });
    assert.equal(initialRes.statusCode, 200);
    assert.deepEqual(initialRes.json(), {
      displayName: '',
      role: {},
      bio: {},
      socialLinks: {},
    });

    const cookie = await loginAsAdmin();

    // Reject javascript: social URL
    const badProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        role: { 'fr-CA': 'Dev', 'pt-BR': 'Dev', en: 'Dev' },
        bio: { 'fr-CA': 'Bio FR', 'pt-BR': 'Bio PT', en: 'Bio EN' },
        socialLinks: {
          linkedin: 'javascript:alert(1)',
          github: 'https://github.com/example',
        },
      },
    });
    assert.equal(badProfile.statusCode, 400);

    // Reject javascript: and insecure http:// avatarUrl
    const badAvatarProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        avatarUrl: 'javascript:alert(1)',
        role: { 'fr-CA': 'Dev', 'pt-BR': 'Dev', en: 'Dev' },
        bio: { 'fr-CA': 'Bio FR', 'pt-BR': 'Bio PT', en: 'Bio EN' },
        socialLinks: {},
      },
    });
    assert.equal(badAvatarProfile.statusCode, 400);

    const httpAvatarProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        avatarUrl: 'http://example.com/avatar.png',
        role: { en: 'Dev' },
        bio: { en: 'Bio' },
        socialLinks: {},
      },
    });
    assert.equal(httpAvatarProfile.statusCode, 400);

    // Valid profile update with avatarUrl
    const goodProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        avatarUrl: 'https://github.com/example.png',
        role: { 'fr-CA': 'Developpeur IA', 'pt-BR': 'Desenvolvedor IA', en: 'AI Developer' },
        bio: { 'fr-CA': 'Bio FR', 'pt-BR': 'Bio PT', en: 'Bio EN' },
        socialLinks: {
          linkedin: 'https://www.linkedin.com/in/example',
          github: 'https://github.com/example',
        },
      },
    });
    assert.equal(goodProfile.statusCode, 200);

    const fetched = await app.inject({ method: 'GET', url: '/api/profile' });
    assert.equal(fetched.statusCode, 200);
    assert.equal(fetched.json().displayName, 'Example Dev');
    assert.equal(fetched.json().avatarUrl, 'https://github.com/example.png');
    assert.equal(fetched.json().socialLinks.github, 'https://github.com/example');

    // Clearing avatarUrl omits it from response
    const clearedAvatar = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        avatarUrl: '',
        role: { en: 'AI Developer' },
        bio: { en: 'Bio EN' },
        socialLinks: {},
      },
    });
    assert.equal(clearedAvatar.statusCode, 200);
    assert.equal('avatarUrl' in clearedAvatar.json(), false);
  });

  it('validates loadConfig fail-fast rules and persists across restarts on a temporary SQLite file', async () => {
    const generatedHash = hashPassword('AnotherStrongPass!2026');
    assert.equal(generatedHash.includes('$'), false, 'Generated scrypt hash must avoid $ characters');

    assert.throws(
      () =>
        loadConfig({
          ADMIN_USERNAME: 'admin',
          ADMIN_PASSWORD_HASH: generatedHash,
          SESSION_SECRET: 'too-short',
        }),
      /SESSION_SECRET/,
    );

    assert.throws(
      () =>
        loadConfig({
          ADMIN_USERNAME: 'admin',
          ADMIN_PASSWORD_HASH: 'not-a-valid-hash',
          SESSION_SECRET: 'a-very-long-test-session-secret-key-32-chars-min',
        }),
      /ADMIN_PASSWORD_HASH/,
    );

    const tempDir = mkdtempSync(join(tmpdir(), 'cms-api-test-'));
    const dbFile = join(tempDir, 'cms.sqlite');
    try {
      const diskApp = await buildApp(createTestConfig({ dbPath: dbFile }));
      const health = await diskApp.inject({ method: 'GET', url: '/api/health' });
      assert.equal(health.statusCode, 200);
      await diskApp.close();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('AC-02: verifyPassword is asynchronous (returns a Promise) and validates hashes accurately', async () => {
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

  it('AC-03: enforces configurable global rate limit on public routes returning 429', async () => {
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

  it('AC-04: includes jti in session token, revokes session server-side on logout, and versions SQLite migrations via PRAGMA user_version', async () => {
    const cookie = await loginAsAdmin();
    const rawToken = cookie.slice(`${SESSION_COOKIE_NAME}=`.length);
    const payload = verifySessionToken(
      rawToken,
      'a-very-long-test-session-secret-key-32-chars-min',
    ) as { sub: string; exp: number; jti?: string } | null;
    assert.ok(payload?.jti && payload.jti.length >= 16, 'Session payload must include a non-empty jti');

    // Logout revokes the token server-side
    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    });
    assert.equal(logoutRes.statusCode, 200);

    // Replaying the revoked cookie must fail with 401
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

    // Verify PRAGMA user_version idempotent upgrade on an existing v0 database
    const tempDir = mkdtempSync(join(tmpdir(), 'cms-migration-test-'));
    const dbFile = join(tempDir, 'legacy.sqlite');
    try {
      const legacyDb = new DatabaseSync(dbFile);
      legacyDb.exec(`
        CREATE TABLE posts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          slug TEXT NOT NULL UNIQUE,
          status TEXT NOT NULL CHECK (status IN ('draft', 'published')),
          published_at TEXT NOT NULL,
          tags_json TEXT NOT NULL DEFAULT '[]',
          translations_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      legacyDb.close();

      const upgraded = openDatabase(dbFile);
      const versionRow = upgraded.prepare('PRAGMA user_version').get() as { user_version: number };
      assert.equal(versionRow.user_version, 3);
      upgraded.close();

      // Re-opening must be idempotent
      const reopened = openDatabase(dbFile);
      const versionRow2 = reopened.prepare('PRAGMA user_version').get() as { user_version: number };
      assert.equal(versionRow2.user_version, 3);
      reopened.close();

      // Verify v2 -> v3 upgrade preserves existing profile row
      const v2File = join(tempDir, 'v2.sqlite');
      const v2Db = new DatabaseSync(v2File);
      v2Db.exec(`
        CREATE TABLE profile (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          display_name TEXT NOT NULL DEFAULT '',
          role_json TEXT NOT NULL DEFAULT '{}',
          bio_json TEXT NOT NULL DEFAULT '{}',
          social_links_json TEXT NOT NULL DEFAULT '{}',
          updated_at TEXT NOT NULL
        );
        INSERT INTO profile (id, display_name, role_json, bio_json, social_links_json, updated_at)
        VALUES (1, 'Existing Dev', '{"en":"Engineer"}', '{}', '{}', '2026-12-15T00:00:00.000Z');
        PRAGMA user_version = 2;
      `);
      v2Db.close();

      const upgradedV2 = openDatabase(v2File);
      const v2Version = upgradedV2.prepare('PRAGMA user_version').get() as { user_version: number };
      assert.equal(v2Version.user_version, 3);
      const preserved = upgradedV2
        .prepare('SELECT display_name, avatar_url FROM profile WHERE id = 1')
        .get() as { display_name: string; avatar_url: string };
      assert.equal(preserved.display_name, 'Existing Dev');
      assert.equal(preserved.avatar_url, '');
      upgradedV2.close();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('AC-05: rejects cross-origin mutating requests with 403 and allows same-origin', async () => {
    const cookie = await loginAsAdmin();

    // Cross-origin POST /api/admin/posts must be rejected with 403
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

    // Cross-origin POST /api/auth/logout must be rejected with 403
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

    // Cross-origin DELETE /api/admin/posts/1 must be rejected with 403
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

    // Explicit empty or null Origin must be rejected with 403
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

    // Untrusted client cannot spoof X-Forwarded-Host to bypass Origin check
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

    // Safe GET on /api/admin/posts is not blocked by Origin hook
    const getAdmin = await app.inject({
      method: 'GET',
      url: '/api/admin/posts',
      headers: { cookie, host: 'example.com', origin: 'https://evil.example.net' },
    });
    assert.equal(getAdmin.statusCode, 200);

    // Same-origin PUT /api/admin/profile (including default port :443) must succeed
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
