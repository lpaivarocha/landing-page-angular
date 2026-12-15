import type { FastifyInstance } from 'fastify';
import type { ApiConfig } from '../config.js';
import { loginSchema } from '../schemas/cms.schemas.js';
import { timingSafeStringEqual, verifyPassword } from '../auth/password.js';
import { requireSameOrigin } from '../auth/origin.js';
import type { RevokedSessionsRepository } from '../db/revoked-sessions.repository.js';
import {
  SESSION_COOKIE_NAME,
  authenticateSession,
  createSessionToken,
  getSessionCookieOptions,
  verifySessionToken,
} from '../auth/session.js';

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: {
    config: ApiConfig;
    revokedSessionsRepo: RevokedSessionsRepository;
  },
): void {
  const { config, revokedSessionsRepo } = deps;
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
      const validPass = await verifyPassword(password, config.adminPasswordHash);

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

  app.post(
    '/api/auth/logout',
    { preHandler: requireSameOrigin },
    async (request, reply) => {
      const token = request.cookies[SESSION_COOKIE_NAME];
      const session = verifySessionToken(token, config.sessionSecret);
      if (session && session.sub === config.adminUsername) {
        revokedSessionsRepo.revoke(session.jti, session.exp);
      }
      reply.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        sameSite: 'strict',
        secure: config.isProduction,
        path: '/',
      });
      return reply.code(200).send({ authenticated: false });
    },
  );

  app.get('/api/auth/me', async (request, reply) => {
    const session = authenticateSession(request, config, revokedSessionsRepo);
    if (!session) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    return reply.code(200).send({ authenticated: true, username: session.sub });
  });
}
