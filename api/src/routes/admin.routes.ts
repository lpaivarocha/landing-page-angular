import type { FastifyInstance } from 'fastify';
import type { ApiConfig } from '../config.js';
import { buildRequireAuth } from '../auth/session.js';
import { createRequireSameOrigin } from '../auth/origin.js';
import { PostsRepository, SlugConflictError } from '../db/posts.repository.js';
import type { ProjectsRepository } from '../db/projects.repository.js';
import type { ProfileRepository } from '../db/profile.repository.js';
import type { RevokedSessionsRepository } from '../db/revoked-sessions.repository.js';
import {
  postUpsertSchema,
  profileUpdateSchema,
  projectUpsertSchema,
} from '../schemas/cms.schemas.js';

function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) {
    return null;
  }
  const id = Number.parseInt(raw, 10);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function registerAdminRoutes(
  app: FastifyInstance,
  deps: {
    config: ApiConfig;
    postsRepo: PostsRepository;
    projectsRepo: ProjectsRepository;
    profileRepo: ProfileRepository;
    revokedSessionsRepo: RevokedSessionsRepository;
  },
): void {
  const requireAuth = buildRequireAuth(deps.config, deps.revokedSessionsRepo);
  const requireSameOrigin = createRequireSameOrigin(deps.config);

  app.register(async function adminScope(scoped) {
    scoped.addHook('onSend', async (_request, reply, payload) => {
      reply.header('Cache-Control', 'no-store');
      return payload;
    });
    scoped.addHook('preHandler', requireSameOrigin);
    scoped.addHook('preHandler', requireAuth);

    scoped.get('/api/admin/posts', async () => {
      return deps.postsRepo.listAll();
    });

    scoped.get<{ Params: { id: string } }>('/api/admin/posts/:id', async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) {
        return reply.code(400).send({ error: 'Invalid post id' });
      }
      const post = deps.postsRepo.getById(id);
      if (!post) {
        return reply.code(404).send({ error: 'Post not found' });
      }
      return post;
    });

    scoped.post('/api/admin/posts', async (request, reply) => {
      const parsed = postUpsertSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }

      try {
        const created = deps.postsRepo.create(parsed.data);
        return reply.code(201).send(created);
      } catch (err) {
        if (err instanceof SlugConflictError) {
          return reply.code(409).send({ error: err.message });
        }
        throw err;
      }
    });

    scoped.put<{ Params: { id: string } }>('/api/admin/posts/:id', async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) {
        return reply.code(400).send({ error: 'Invalid post id' });
      }

      const parsed = postUpsertSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }

      try {
        const updated = deps.postsRepo.update(id, parsed.data);
        if (!updated) {
          return reply.code(404).send({ error: 'Post not found' });
        }
        return updated;
      } catch (err) {
        if (err instanceof SlugConflictError) {
          return reply.code(409).send({ error: err.message });
        }
        throw err;
      }
    });

    scoped.delete<{ Params: { id: string } }>('/api/admin/posts/:id', async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) {
        return reply.code(400).send({ error: 'Invalid post id' });
      }
      const deleted = deps.postsRepo.delete(id);
      if (!deleted) {
        return reply.code(404).send({ error: 'Post not found' });
      }
      return reply.code(204).send();
    });

    scoped.put('/api/admin/profile', async (request, reply) => {
      const parsed = profileUpdateSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }

      return deps.profileRepo.upsert(parsed.data);
    });

    scoped.get('/api/admin/projects', async () => {
      return deps.projectsRepo.listAll();
    });

    scoped.get<{ Params: { id: string } }>('/api/admin/projects/:id', async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) {
        return reply.code(400).send({ error: 'Invalid project id' });
      }
      const project = deps.projectsRepo.getById(id);
      if (!project) {
        return reply.code(404).send({ error: 'Project not found' });
      }
      return project;
    });

    scoped.post('/api/admin/projects', async (request, reply) => {
      const parsed = projectUpsertSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }

      try {
        const created = deps.projectsRepo.create(parsed.data);
        return reply.code(201).send(created);
      } catch (err) {
        if (err instanceof SlugConflictError) {
          return reply.code(409).send({ error: err.message });
        }
        throw err;
      }
    });

    scoped.put<{ Params: { id: string } }>('/api/admin/projects/:id', async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) {
        return reply.code(400).send({ error: 'Invalid project id' });
      }

      const parsed = projectUpsertSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }

      try {
        const updated = deps.projectsRepo.update(id, parsed.data);
        if (!updated) {
          return reply.code(404).send({ error: 'Project not found' });
        }
        return updated;
      } catch (err) {
        if (err instanceof SlugConflictError) {
          return reply.code(409).send({ error: err.message });
        }
        throw err;
      }
    });

    scoped.delete<{ Params: { id: string } }>('/api/admin/projects/:id', async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) {
        return reply.code(400).send({ error: 'Invalid project id' });
      }
      const deleted = deps.projectsRepo.delete(id);
      if (!deleted) {
        return reply.code(404).send({ error: 'Project not found' });
      }
      return reply.code(204).send();
    });
  });
}
