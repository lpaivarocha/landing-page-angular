import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { hashPassword } from '../src/auth/password.js';
import { generateTotpSecret } from '../src/auth/totp.js';
import { openDatabase } from '../src/db/database.js';
import { TEST_SESSION_SECRET, createTestConfig, loginAsAdmin } from './helpers.js';

describe('API Health, Config & Database Migrations Tests', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp(createTestConfig());
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns 200 OK on GET /api/health with SQLite connected', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.db, 'ok');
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
          SESSION_SECRET: TEST_SESSION_SECRET,
        }),
      /ADMIN_PASSWORD_HASH/,
    );

    // Optional ADMIN_TOTP_SECRET: absent -> undefined, valid -> accepted, invalid/short -> throws
    const withoutTotp = loadConfig({
      ADMIN_USERNAME: 'admin',
      ADMIN_PASSWORD_HASH: generatedHash,
      SESSION_SECRET: TEST_SESSION_SECRET,
    });
    assert.equal(withoutTotp.adminTotpSecret, undefined);

    const validTotp = generateTotpSecret();
    const withTotp = loadConfig({
      ADMIN_USERNAME: 'admin',
      ADMIN_PASSWORD_HASH: generatedHash,
      SESSION_SECRET: TEST_SESSION_SECRET,
      ADMIN_TOTP_SECRET: validTotp,
    });
    assert.equal(withTotp.adminTotpSecret, validTotp);

    assert.throws(
      () =>
        loadConfig({
          ADMIN_USERNAME: 'admin',
          ADMIN_PASSWORD_HASH: generatedHash,
          SESSION_SECRET: TEST_SESSION_SECRET,
          ADMIN_TOTP_SECRET: 'SHORT',
        }),
      /ADMIN_TOTP_SECRET/,
    );

    assert.throws(
      () =>
        loadConfig({
          ADMIN_USERNAME: 'admin',
          ADMIN_PASSWORD_HASH: generatedHash,
          SESSION_SECRET: TEST_SESSION_SECRET,
          ADMIN_TOTP_SECRET: 'INVALID!BASE32!SECRET!CHARS!',
        }),
      /ADMIN_TOTP_SECRET/,
    );

    const withDomain = loadConfig({
      ADMIN_USERNAME: 'admin',
      ADMIN_PASSWORD_HASH: generatedHash,
      SESSION_SECRET: TEST_SESSION_SECRET,
      APP_DOMAIN: 'example.com',
    });
    assert.equal(withDomain.publicOrigin, 'https://example.com');

    const withSiteUrl = loadConfig({
      ADMIN_USERNAME: 'admin',
      ADMIN_PASSWORD_HASH: generatedHash,
      SESSION_SECRET: TEST_SESSION_SECRET,
      PUBLIC_SITE_URL: 'https://blog.example.com/',
    });
    assert.equal(withSiteUrl.publicOrigin, 'https://blog.example.com');

    assert.throws(
      () =>
        loadConfig({
          ADMIN_USERNAME: 'admin',
          ADMIN_PASSWORD_HASH: generatedHash,
          SESSION_SECRET: TEST_SESSION_SECRET,
          PUBLIC_SITE_URL: 'javascript:alert(1)',
        }),
      /PUBLIC_SITE_URL/,
    );

    const tempDir = mkdtempSync(join(tmpdir(), 'cms-api-test-'));
    const dbFile = join(tempDir, 'cms.sqlite');
    try {
      const diskApp = await buildApp(createTestConfig({ dbPath: dbFile }));
      const cookie = await loginAsAdmin(diskApp);
      const created = await diskApp.inject({
        method: 'POST',
        url: '/api/admin/posts',
        headers: { cookie },
        payload: {
          slug: 'persisted-post',
          status: 'published',
          publishedAt: '2026-12-27',
          tags: ['sqlite'],
          translations: {
            en: { title: 'Persisted Title', summary: 'Summary', content: 'Body' },
          },
        },
      });
      assert.equal(created.statusCode, 201);
      await diskApp.close();

      const reopenedApp = await buildApp(createTestConfig({ dbPath: dbFile }));
      const fetched = await reopenedApp.inject({
        method: 'GET',
        url: '/api/posts/persisted-post',
      });
      assert.equal(fetched.statusCode, 200);
      assert.equal(fetched.json().translations.en.title, 'Persisted Title');
      await reopenedApp.close();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('versions SQLite migrations idempotently via PRAGMA user_version (v0 -> v4 and v2 -> v4)', () => {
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
      assert.equal(versionRow.user_version, 4);
      const projectsTable = upgraded
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'projects'")
        .get() as { name: string } | undefined;
      assert.equal(projectsTable?.name, 'projects');
      upgraded.close();

      const reopened = openDatabase(dbFile);
      const versionRow2 = reopened.prepare('PRAGMA user_version').get() as { user_version: number };
      assert.equal(versionRow2.user_version, 4);
      reopened.close();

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
      assert.equal(v2Version.user_version, 4);
      const preserved = upgradedV2
        .prepare('SELECT display_name, avatar_url FROM profile WHERE id = 1')
        .get() as { display_name: string; avatar_url: string };
      assert.equal(preserved.display_name, 'Existing Dev');
      assert.equal(preserved.avatar_url, '');
      const v2ProjectsTable = upgradedV2
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'projects'")
        .get() as { name: string } | undefined;
      assert.equal(v2ProjectsTable?.name, 'projects');
      upgradedV2.close();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
