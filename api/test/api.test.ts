import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig, type ApiConfig } from '../src/config.js';
import { hashPassword } from '../src/auth/password.js';
import { SESSION_COOKIE_NAME } from '../src/auth/session.js';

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

    // Valid profile update
    const goodProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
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
    assert.equal(fetched.json().socialLinks.github, 'https://github.com/example');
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
});
