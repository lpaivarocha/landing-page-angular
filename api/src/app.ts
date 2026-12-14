import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import type { ApiConfig } from './config.js';
import { openDatabase } from './db/database.js';
import { PostsRepository } from './db/posts.repository.js';
import { ProfileRepository } from './db/profile.repository.js';
import { registerPublicRoutes } from './routes/public.routes.js';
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
  const profileRepo = new ProfileRepository(db);

  await app.register(cookie);
  await app.register(rateLimit, {
    global: false,
  });

  registerPublicRoutes(app, { db, postsRepo, profileRepo });
  registerAuthRoutes(app, config);
  registerAdminRoutes(app, { config, postsRepo, profileRepo });

  app.addHook('onClose', async () => {
    db.close();
  });

  return app;
}
