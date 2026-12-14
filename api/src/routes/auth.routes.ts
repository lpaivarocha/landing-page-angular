import type { FastifyInstance } from 'fastify';
import type { ApiConfig } from '../config.js';
import { loginSchema } from '../schemas/cms.schemas.js';
import { timingSafeStringEqual, verifyPassword } from '../auth/password.js';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  verifySessionToken,
} from '../auth/session.js';

export function registerAuthRoutes(app: FastifyInstance, config: ApiConfig): void {
  app.post(
    '/api/auth/login',
    {
      config: {
        rateLimit: {
          max: config.rateLimitMax,
          timeWindow: config.rateLimitWindowMs,
        },
      },
    },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid credentials payload' });
      }

      const { username, password } = parsed.data;
      const validUser = timingSafeStringEqual(username, config.adminUsername);
      const validPass = verifyPassword(password, config.adminPasswordHash);

      if (!validUser || !validPass) {
        return reply.code(401).send({ error: 'Invalid username or password' });
      }

      const token = createSessionToken(
        config.adminUsername,
        config.sessionSecret,
        config.sessionTtlSeconds,
      );

      reply.setCookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(config));
      return reply.code(200).send({ authenticated: true, username: config.adminUsername });
    },
  );

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.isProduction,
      path: '/',
    });
    return reply.code(200).send({ authenticated: false });
  });

  app.get('/api/auth/me', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE_NAME];
    const session = verifySessionToken(token, config.sessionSecret);
    if (!session || session.sub !== config.adminUsername) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    return reply.code(200).send({ authenticated: true, username: session.sub });
  });
}
