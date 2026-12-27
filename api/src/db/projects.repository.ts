import type { DatabaseSync } from 'node:sqlite';
import { SlugConflictError } from './posts.repository.js';
import type {
  PostStatus,
  ProjectHighlightInput,
  ProjectLifecycleStatus,
  ProjectUpsertInput,
  SupportedLocale,
} from '../schemas/cms.schemas.js';

export interface LocalizedProjectContentDto {
  title: string;
  summary: string;
  content: string;
  highlights: ProjectHighlightInput[];
}

export interface ProjectDto {
  id: number;
  slug: string;
  status: PostStatus;
  projectStatus: ProjectLifecycleStatus;
  year: number;
  sortOrder: number;
  repoUrl?: string;
  demoUrl?: string;
  coverImageUrl?: string;
  techStack: string[];
  translations: Partial<Record<SupportedLocale, LocalizedProjectContentDto>>;
  createdAt: string;
  updatedAt: string;
}

interface ProjectRow {
  id: number;
  slug: string;
  status: PostStatus;
  project_status: ProjectLifecycleStatus;
  year: number;
  sort_order: number;
  repo_url: string;
  demo_url: string;
  cover_image_url: string;
  tech_stack_json: string;
  translations_json: string;
  created_at: string;
  updated_at: string;
}

const SELECT_COLUMNS = `id, slug, status, project_status, year, sort_order, repo_url, demo_url, cover_image_url, tech_stack_json, translations_json, created_at, updated_at`;

function mapRow(row: ProjectRow): ProjectDto {
  return {
    id: row.id,
    slug: row.slug,
    status: row.status,
    projectStatus: row.project_status,
    year: row.year,
    sortOrder: row.sort_order,
    ...(row.repo_url ? { repoUrl: row.repo_url } : {}),
    ...(row.demo_url ? { demoUrl: row.demo_url } : {}),
    ...(row.cover_image_url ? { coverImageUrl: row.cover_image_url } : {}),
    techStack: JSON.parse(row.tech_stack_json) as string[],
    translations: JSON.parse(row.translations_json) as Partial<
      Record<SupportedLocale, LocalizedProjectContentDto>
    >,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Error && /UNIQUE constraint failed/i.test(err.message);
}

export class ProjectSlugConflictError extends SlugConflictError {
  constructor(slug: string) {
    super(slug);
    this.message = `Project with slug "${slug}" already exists`;
    this.name = 'ProjectSlugConflictError';
  }
}

export class ProjectsRepository {
  constructor(private readonly db: DatabaseSync) {}

  listPublished(pagination?: { limit?: number; offset?: number }): ProjectDto[] {
    if (pagination?.limit !== undefined) {
      const stmt = this.db.prepare(
        `SELECT ${SELECT_COLUMNS}
         FROM projects
         WHERE status = 'published'
         ORDER BY sort_order ASC, updated_at DESC, id DESC
         LIMIT ? OFFSET ?`,
      );
      return (stmt.all(pagination.limit, pagination.offset ?? 0) as unknown as ProjectRow[]).map(
        mapRow,
      );
    }
    const stmt = this.db.prepare(
      `SELECT ${SELECT_COLUMNS}
       FROM projects
       WHERE status = 'published'
       ORDER BY sort_order ASC, updated_at DESC, id DESC`,
    );
    return (stmt.all() as unknown as ProjectRow[]).map(mapRow);
  }

  listPublishedSitemapEntries(): Array<{ slug: string; updatedAt: string }> {
    const stmt = this.db.prepare(
      `SELECT slug, updated_at
       FROM projects
       WHERE status = 'published'
       ORDER BY sort_order ASC, updated_at DESC, id DESC`,
    );
    return (stmt.all() as unknown as Array<{ slug: string; updated_at: string }>).map((row) => ({
      slug: row.slug,
      updatedAt: row.updated_at,
    }));
  }

  getPublishedBySlug(slug: string): ProjectDto | null {
    const stmt = this.db.prepare(
      `SELECT ${SELECT_COLUMNS}
       FROM projects
       WHERE slug = ? AND status = 'published'`,
    );
    const row = stmt.get(slug) as unknown as ProjectRow | undefined;
    return row ? mapRow(row) : null;
  }

  listAll(): ProjectDto[] {
    const stmt = this.db.prepare(
      `SELECT ${SELECT_COLUMNS}
       FROM projects
       ORDER BY sort_order ASC, updated_at DESC, id DESC`,
    );
    return (stmt.all() as unknown as ProjectRow[]).map(mapRow);
  }

  getById(id: number): ProjectDto | null {
    const stmt = this.db.prepare(
      `SELECT ${SELECT_COLUMNS}
       FROM projects
       WHERE id = ?`,
    );
    const row = stmt.get(id) as unknown as ProjectRow | undefined;
    return row ? mapRow(row) : null;
  }

  create(input: ProjectUpsertInput): ProjectDto {
    const now = new Date().toISOString();
    try {
      const stmt = this.db.prepare(
        `INSERT INTO projects (
           slug, status, project_status, year, sort_order,
           repo_url, demo_url, cover_image_url,
           tech_stack_json, translations_json, created_at, updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      const result = stmt.run(
        input.slug,
        input.status,
        input.projectStatus,
        input.year,
        input.sortOrder,
        input.repoUrl ?? '',
        input.demoUrl ?? '',
        input.coverImageUrl ?? '',
        JSON.stringify(input.techStack),
        JSON.stringify(input.translations),
        now,
        now,
      );
      const created = this.getById(Number(result.lastInsertRowid));
      if (!created) {
        throw new Error('Failed to load created project');
      }
      return created;
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ProjectSlugConflictError(input.slug);
      }
      throw err;
    }
  }

  update(id: number, input: ProjectUpsertInput): ProjectDto | null {
    const existing = this.getById(id);
    if (!existing) {
      return null;
    }

    const now = new Date().toISOString();
    try {
      const stmt = this.db.prepare(
        `UPDATE projects
         SET slug = ?, status = ?, project_status = ?, year = ?, sort_order = ?,
             repo_url = ?, demo_url = ?, cover_image_url = ?,
             tech_stack_json = ?, translations_json = ?, updated_at = ?
         WHERE id = ?`,
      );
      stmt.run(
        input.slug,
        input.status,
        input.projectStatus,
        input.year,
        input.sortOrder,
        input.repoUrl ?? '',
        input.demoUrl ?? '',
        input.coverImageUrl ?? '',
        JSON.stringify(input.techStack),
        JSON.stringify(input.translations),
        now,
        id,
      );
      return this.getById(id);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ProjectSlugConflictError(input.slug);
      }
      throw err;
    }
  }

  delete(id: number): boolean {
    const stmt = this.db.prepare('DELETE FROM projects WHERE id = ?');
    const result = stmt.run(id);
    return Number(result.changes) > 0;
  }
}
