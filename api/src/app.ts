import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import type { ApiConfig } from './config.js';
import { openDatabase } from './db/database.js';
import { PostsRepository } from './db/posts.repository.js';
import { ProjectsRepository } from './db/projects.repository.js';
import { ProfileRepository } from './db/profile.repository.js';
import { RevokedSessionsRepository } from './db/revoked-sessions.repository.js';
import { registerPublicRoutes } from './routes/public.routes.js';
import { registerSeoRoutes } from './routes/seo.routes.js';
import { registerAuthRoutes } from './routes/auth.routes.js';
import { registerAdminRoutes } from './routes/admin.routes.js';

export async function buildApp(config: ApiConfig): Promise<FastifyInstance> {
  const app = Fastify({
    logger: config.isProduction,
    trustProxy: 'loopback, linklocal, uniquelocal',
    bodyLimit: 512 * 1024,
  });

  const db = openDatabase(config.dbPath);
  const postsRepo = new PostsRepository(db);
  const projectsRepo = new ProjectsRepository(db);
  const profileRepo = new ProfileRepository(db);
  const revokedSessionsRepo = new RevokedSessionsRepository(db);

  await app.register(cookie);
  await app.register(rateLimit, {
    global: true,
    max: config.globalRateLimitMax,
    timeWindow: config.globalRateLimitWindowMs,
  });

  registerPublicRoutes(app, { db, config, postsRepo, projectsRepo, profileRepo });
  registerSeoRoutes(app, { postsRepo, projectsRepo, profileRepo });
  registerAuthRoutes(app, { config, revokedSessionsRepo });
  registerAdminRoutes(app, { config, postsRepo, projectsRepo, profileRepo, revokedSessionsRepo });

  app.addHook('onClose', async () => {
    db.close();
  });

  return app;
}
