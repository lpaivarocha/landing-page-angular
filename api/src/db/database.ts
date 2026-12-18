import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA foreign_keys = ON;');
  runMigrations(db);
  return db;
}

function applyMigration(db: DatabaseSync, targetVersion: number, sql: string): void {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const versionRow = db.prepare('PRAGMA user_version').get() as
      | { user_version: number }
      | undefined;
    if ((versionRow?.user_version ?? 0) < targetVersion) {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${targetVersion};`);
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function runMigrations(db: DatabaseSync): void {
  applyMigration(
    db,
    1,
    `
      CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL CHECK (status IN ('draft', 'published')),
        published_at TEXT NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        translations_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_posts_status_published_at
        ON posts (status, published_at DESC);

      CREATE TABLE IF NOT EXISTS profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        display_name TEXT NOT NULL DEFAULT '',
        role_json TEXT NOT NULL DEFAULT '{}',
        bio_json TEXT NOT NULL DEFAULT '{}',
        social_links_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL
      );
    `,
  );

  applyMigration(
    db,
    2,
    `
      CREATE TABLE IF NOT EXISTS revoked_sessions (
        jti TEXT PRIMARY KEY,
        expires_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_revoked_sessions_expires_at
        ON revoked_sessions (expires_at);
    `,
  );

  applyMigration(
    db,
    3,
    `
      ALTER TABLE profile ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';
    `,
  );

  applyMigration(
    db,
    4,
    `
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL CHECK (status IN ('draft', 'published')),
        project_status TEXT NOT NULL CHECK (project_status IN ('production', 'open-source', 'in-progress', 'archived')),
        year INTEGER NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        repo_url TEXT NOT NULL DEFAULT '',
        demo_url TEXT NOT NULL DEFAULT '',
        cover_image_url TEXT NOT NULL DEFAULT '',
        tech_stack_json TEXT NOT NULL DEFAULT '[]',
        translations_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_projects_status_sort
        ON projects (status, sort_order ASC, updated_at DESC);
    `,
  );
}
