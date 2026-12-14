import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import type { PostsRepository } from '../db/posts.repository.js';
import type { ProfileRepository } from '../db/profile.repository.js';

export function registerPublicRoutes(
  app: FastifyInstance,
  deps: {
    db: DatabaseSync;
    postsRepo: PostsRepository;
    profileRepo: ProfileRepository;
  },
): void {
  app.get('/api/health', async (_request, reply) => {
    try {
      deps.db.prepare('SELECT 1').get();
      return reply.code(200).send({ status: 'ok', db: 'ok' });
    } catch {
      return reply.code(503).send({ status: 'error', db: 'error' });
    }
  });

  app.get('/api/posts', async (_request, reply) => {
    reply.header('Cache-Control', 'no-cache');
    return deps.postsRepo.listPublished();
  });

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
    return deps.profileRepo.get();
  });
}
