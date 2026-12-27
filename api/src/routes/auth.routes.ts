import type { FastifyInstance } from 'fastify';
import type { ApiConfig } from '../config.js';
import { loginSchema, verifyTwoFactorSchema } from '../schemas/cms.schemas.js';
import { timingSafeStringEqual, verifyPassword } from '../auth/password.js';
import { createRequireSameOrigin } from '../auth/origin.js';
import { verifyTotpCode } from '../auth/totp.js';
import type { RevokedSessionsRepository } from '../db/revoked-sessions.repository.js';
import {
  SESSION_COOKIE_NAME,
  authenticateSession,
  createSessionToken,
  createTwoFactorChallengeToken,
  getSessionCookieOptions,
  verifySessionToken,
  verifyTwoFactorChallengeToken,
} from '../auth/session.js';

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: {
    config: ApiConfig;
    revokedSessionsRepo: RevokedSessionsRepository;
  },
): void {
  const { config, revokedSessionsRepo } = deps;
  const requireSameOrigin = createRequireSameOrigin(config);

  app.register(async function authScope(scoped) {
    scoped.addHook('onSend', async (_request, reply, payload) => {
      reply.header('Cache-Control', 'no-store');
      return payload;
    });

    scoped.post(
      '/api/auth/login',
      {
        preHandler: requireSameOrigin,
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
          request.log.warn(
            { event: 'auth_login_failed', ip: request.ip, reason: 'invalid_credentials' },
            'Admin login failed',
          );
          return reply.code(401).send({ error: 'Invalid username or password' });
        }

        if (config.adminTotpSecret) {
          const challengeToken = createTwoFactorChallengeToken(
            config.adminUsername,
            config.sessionSecret,
          );
          return reply.code(200).send({
            authenticated: false,
            requiresTwoFactor: true,
            challengeToken,
          });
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

    scoped.post(
      '/api/auth/verify-2fa',
      {
        preHandler: requireSameOrigin,
        config: {
          rateLimit: {
            max: config.rateLimitMax,
            timeWindow: config.rateLimitWindowMs,
          },
        },
      },
      async (request, reply) => {
        const parsed = verifyTwoFactorSchema.safeParse(request.body);
        if (!parsed.success) {
          return reply.code(400).send({ error: 'Invalid 2FA verification payload' });
        }

        if (!config.adminTotpSecret) {
          request.log.warn(
            { event: 'auth_2fa_failed', ip: request.ip, reason: 'invalid_challenge' },
            'Admin 2FA verification failed',
          );
          return reply.code(401).send({ error: 'Invalid or expired 2FA challenge' });
        }

        const { challengeToken, code } = parsed.data;
        const challenge = verifyTwoFactorChallengeToken(challengeToken, config.sessionSecret);
        if (
          !challenge ||
          challenge.sub !== config.adminUsername ||
          revokedSessionsRepo.isRevoked(challenge.jti)
        ) {
          request.log.warn(
            { event: 'auth_2fa_failed', ip: request.ip, reason: 'invalid_challenge' },
            'Admin 2FA verification failed',
          );
          return reply.code(401).send({ error: 'Invalid or expired 2FA challenge' });
        }

        const totpResult = verifyTotpCode(config.adminTotpSecret, code);
        const stepKey = totpResult.step !== undefined ? `totp-step:${totpResult.step}` : '';
        if (
          !totpResult.valid ||
          totpResult.step === undefined ||
          revokedSessionsRepo.isRevoked(stepKey)
        ) {
          request.log.warn(
            { event: 'auth_2fa_failed', ip: request.ip, reason: 'invalid_totp' },
            'Admin 2FA verification failed',
          );
          return reply.code(401).send({ error: 'Invalid 2FA code' });
        }

        // Persist used TOTP step in revoked_sessions so anti-replay survives restarts
        revokedSessionsRepo.revoke(stepKey, (totpResult.step + 3) * 30);
        revokedSessionsRepo.revoke(challenge.jti, challenge.exp);

        const token = createSessionToken(
          config.adminUsername,
          config.sessionSecret,
          config.sessionTtlSeconds,
        );

        reply.setCookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(config));
        return reply.code(200).send({ authenticated: true, username: config.adminUsername });
      },
    );

    scoped.post(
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

    scoped.get('/api/auth/me', async (request, reply) => {
      const session = authenticateSession(request, config, revokedSessionsRepo);
      if (!session) {
        return reply.code(401).send({ error: 'Unauthorized' });
      }
      return reply.code(200).send({ authenticated: true, username: session.sub });
    });
  });
}
