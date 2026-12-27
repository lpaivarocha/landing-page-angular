import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import type { ApiConfig } from '../config.js';
import type { PostsRepository } from '../db/posts.repository.js';
import type { ProjectsRepository } from '../db/projects.repository.js';
import type { ProfileRepository } from '../db/profile.repository.js';

function parsePaginationQuery(query: {
  limit?: unknown;
  offset?: unknown;
}): { ok: true; pagination?: { limit?: number; offset?: number } } | { ok: false } {
  const { limit: rawLimit, offset: rawOffset } = query;
  if (rawLimit === undefined && rawOffset === undefined) {
    return { ok: true };
  }
  if (
    (rawLimit !== undefined && typeof rawLimit !== 'string') ||
    (rawOffset !== undefined && typeof rawOffset !== 'string')
  ) {
    return { ok: false };
  }

  let limit: number | undefined;
  let offset = 0;

  if (rawLimit !== undefined) {
    if (!/^\d+$/.test(rawLimit)) {
      return { ok: false };
    }
    limit = Number.parseInt(rawLimit, 10);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      return { ok: false };
    }
  }

  if (rawOffset !== undefined) {
    if (!/^\d+$/.test(rawOffset)) {
      return { ok: false };
    }
    offset = Number.parseInt(rawOffset, 10);
    if (!Number.isSafeInteger(offset) || offset < 0) {
      return { ok: false };
    }
  }

  return { ok: true, pagination: { limit: limit ?? 100, offset } };
}

export function registerPublicRoutes(
  app: FastifyInstance,
  deps: {
    db: DatabaseSync;
    config: ApiConfig;
    postsRepo: PostsRepository;
    projectsRepo: ProjectsRepository;
    profileRepo: ProfileRepository;
  },
): void {
  app.get('/api/health', { config: { rateLimit: false } }, async (_request, reply) => {
    try {
      deps.db.prepare('SELECT 1').get();
      return reply.code(200).send({ status: 'ok', db: 'ok' });
    } catch {
      return reply.code(503).send({ status: 'error', db: 'error' });
    }
  });

  app.get<{ Querystring: { limit?: unknown; offset?: unknown } }>(
    '/api/posts',
    async (request, reply) => {
      const parsed = parsePaginationQuery(request.query ?? {});
      if (!parsed.ok) {
        return reply.code(400).send({ error: 'Invalid pagination parameters' });
      }
      reply.header('Cache-Control', 'no-cache');
      return deps.postsRepo.listPublished(parsed.pagination);
    },
  );

  app.get<{ Params: { slug: string } }>('/api/posts/:slug', async (request, reply) => {
    const post = deps.postsRepo.getPublishedBySlug(request.params.slug);
    if (!post) {
      return reply.code(404).send({ error: 'Post not found' });
    }
    reply.header('Cache-Control', 'no-cache');
    return post;
  });

  app.get('/api/profile', async (_request, reply) => {
    reply.header('Cache-Control', 'no-cache');
    const profile = deps.profileRepo.get();
    if (deps.config.umamiWebsiteId && deps.config.umamiScriptUrl) {
      return {
        ...profile,
        analytics: {
          websiteId: deps.config.umamiWebsiteId,
          scriptUrl: deps.config.umamiScriptUrl,
        },
      };
    }
    return profile;
  });

  app.get<{ Querystring: { limit?: unknown; offset?: unknown } }>(
    '/api/projects',
    async (request, reply) => {
      const parsed = parsePaginationQuery(request.query ?? {});
      if (!parsed.ok) {
        return reply.code(400).send({ error: 'Invalid pagination parameters' });
      }
      reply.header('Cache-Control', 'no-cache');
      return deps.projectsRepo.listPublished(parsed.pagination);
    },
  );

  app.get<{ Params: { slug: string } }>('/api/projects/:slug', async (request, reply) => {
    const project = deps.projectsRepo.getPublishedBySlug(request.params.slug);
    if (!project) {
      return reply.code(404).send({ error: 'Project not found' });
    }
    reply.header('Cache-Control', 'no-cache');
    return project;
  });
}
