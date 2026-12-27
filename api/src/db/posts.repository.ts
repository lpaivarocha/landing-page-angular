import type { DatabaseSync } from 'node:sqlite';
import type { PostStatus, PostUpsertInput, SupportedLocale } from '../schemas/cms.schemas.js';

export interface LocalizedPostContentDto {
  title: string;
  summary: string;
  content: string;
}

export interface PostDto {
  id: number;
  slug: string;
  status: PostStatus;
  publishedAt: string;
  tags: string[];
  translations: Partial<Record<SupportedLocale, LocalizedPostContentDto>>;
  createdAt: string;
  updatedAt: string;
}

interface PostRow {
  id: number;
  slug: string;
  status: PostStatus;
  published_at: string;
  tags_json: string;
  translations_json: string;
  created_at: string;
  updated_at: string;
}

export class SlugConflictError extends Error {
  constructor(slug: string) {
    super(`Post with slug "${slug}" already exists`);
    this.name = 'SlugConflictError';
  }
}

function mapRow(row: PostRow): PostDto {
  return {
    id: row.id,
    slug: row.slug,
    status: row.status,
    publishedAt: row.published_at,
    tags: JSON.parse(row.tags_json) as string[],
    translations: JSON.parse(row.translations_json) as Partial<
      Record<SupportedLocale, LocalizedPostContentDto>
    >,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Error && /UNIQUE constraint failed/i.test(err.message);
}

export class PostsRepository {
  constructor(private readonly db: DatabaseSync) {}

  listPublished(pagination?: { limit?: number; offset?: number }): PostDto[] {
    if (pagination?.limit !== undefined) {
      const stmt = this.db.prepare(
        `SELECT id, slug, status, published_at, tags_json, translations_json, created_at, updated_at
         FROM posts
         WHERE status = 'published'
         ORDER BY published_at DESC, id DESC
         LIMIT ? OFFSET ?`,
      );
      return (stmt.all(pagination.limit, pagination.offset ?? 0) as unknown as PostRow[]).map(mapRow);
    }
    const stmt = this.db.prepare(
      `SELECT id, slug, status, published_at, tags_json, translations_json, created_at, updated_at
       FROM posts
       WHERE status = 'published'
       ORDER BY published_at DESC, id DESC`,
    );
    return (stmt.all() as unknown as PostRow[]).map(mapRow);
  }

  listPublishedSitemapEntries(): Array<{ slug: string; publishedAt: string; updatedAt: string }> {
    const stmt = this.db.prepare(
      `SELECT slug, published_at, updated_at
       FROM posts
       WHERE status = 'published'
       ORDER BY published_at DESC, id DESC`,
    );
    return (
      stmt.all() as unknown as Array<{ slug: string; published_at: string; updated_at: string }>
    ).map((row) => ({
      slug: row.slug,
      publishedAt: row.published_at,
      updatedAt: row.updated_at,
    }));
  }

  getPublishedBySlug(slug: string): PostDto | null {
    const stmt = this.db.prepare(
      `SELECT id, slug, status, published_at, tags_json, translations_json, created_at, updated_at
       FROM posts
       WHERE slug = ? AND status = 'published'`,
    );
    const row = stmt.get(slug) as unknown as PostRow | undefined;
    return row ? mapRow(row) : null;
  }

  listAll(): PostDto[] {
    const stmt = this.db.prepare(
      `SELECT id, slug, status, published_at, tags_json, translations_json, created_at, updated_at
       FROM posts
       ORDER BY published_at DESC, id DESC`,
    );
    return (stmt.all() as unknown as PostRow[]).map(mapRow);
  }

  getById(id: number): PostDto | null {
    const stmt = this.db.prepare(
      `SELECT id, slug, status, published_at, tags_json, translations_json, created_at, updated_at
       FROM posts
       WHERE id = ?`,
    );
    const row = stmt.get(id) as unknown as PostRow | undefined;
    return row ? mapRow(row) : null;
  }

  create(input: PostUpsertInput): PostDto {
    const now = new Date().toISOString();
    try {
      const stmt = this.db.prepare(
        `INSERT INTO posts (slug, status, published_at, tags_json, translations_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      const result = stmt.run(
        input.slug,
        input.status,
        input.publishedAt,
        JSON.stringify(input.tags),
        JSON.stringify(input.translations),
        now,
        now,
      );
      const created = this.getById(Number(result.lastInsertRowid));
      if (!created) {
        throw new Error('Failed to load created post');
      }
      return created;
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new SlugConflictError(input.slug);
      }
      throw err;
    }
  }

  update(id: number, input: PostUpsertInput): PostDto | null {
    const existing = this.getById(id);
    if (!existing) {
      return null;
    }

    const now = new Date().toISOString();
    try {
      const stmt = this.db.prepare(
        `UPDATE posts
         SET slug = ?, status = ?, published_at = ?, tags_json = ?, translations_json = ?, updated_at = ?
         WHERE id = ?`,
      );
      stmt.run(
        input.slug,
        input.status,
        input.publishedAt,
        JSON.stringify(input.tags),
        JSON.stringify(input.translations),
        now,
        id,
      );
      return this.getById(id);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new SlugConflictError(input.slug);
      }
      throw err;
    }
  }

  delete(id: number): boolean {
    const stmt = this.db.prepare('DELETE FROM posts WHERE id = ?');
    const result = stmt.run(id);
    return Number(result.changes) > 0;
  }
}
