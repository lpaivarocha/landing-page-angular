import { isValidPasswordHashFormat } from './auth/password.js';
import { isValidTotpSecret } from './auth/totp.js';

export interface ApiConfig {
  port: number;
  host: string;
  dbPath: string;
  adminUsername: string;
  adminPasswordHash: string;
  adminTotpSecret?: string;
  umamiWebsiteId?: string;
  umamiScriptUrl?: string;
  publicOrigin?: string;
  sessionSecret: string;
  sessionTtlSeconds: number;
  isProduction: boolean;
  rateLimitMax: number;
  rateLimitWindowMs: number;
  globalRateLimitMax: number;
  globalRateLimitWindowMs: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const portRaw = env.PORT?.trim() || '3000';
  const port = Number.parseInt(portRaw, 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT: ${portRaw}`);
  }

  const sessionSecret = (env.SESSION_SECRET ?? '').trim();
  if (sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters long.');
  }

  const adminUsername = (env.ADMIN_USERNAME ?? '').trim();
  const adminPasswordHash = (env.ADMIN_PASSWORD_HASH ?? '').trim();
  if (!adminUsername || !adminPasswordHash) {
    throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD_HASH are required.');
  }
  if (!isValidPasswordHashFormat(adminPasswordHash)) {
    throw new Error('ADMIN_PASSWORD_HASH must be a valid scrypt hash (scrypt:N:r:p:salt:key).');
  }

  const adminTotpSecretRaw = (env.ADMIN_TOTP_SECRET ?? '').trim();
  const adminTotpSecret = adminTotpSecretRaw || undefined;
  if (adminTotpSecret && !isValidTotpSecret(adminTotpSecret)) {
    throw new Error(
      'ADMIN_TOTP_SECRET must be a valid Base32 secret with at least 16 decoded bytes.',
    );
  }

  const umamiWebsiteId = (env.UMAMI_WEBSITE_ID ?? '').trim() || undefined;
  const umamiScriptUrl = (env.UMAMI_SCRIPT_URL ?? '').trim() || undefined;
  if (umamiScriptUrl) {
    let parsed: URL;
    try {
      parsed = new URL(umamiScriptUrl);
    } catch {
      throw new Error('UMAMI_SCRIPT_URL must be a valid https:// URL.');
    }
    if (parsed.protocol !== 'https:') {
      throw new Error('UMAMI_SCRIPT_URL must use https:// protocol.');
    }
  }

  const publicSiteUrlRaw = (env.PUBLIC_SITE_URL ?? '').trim();
  const appDomainRaw = (env.APP_DOMAIN ?? '').trim();
  let publicOrigin: string | undefined;
  if (publicSiteUrlRaw) {
    let parsed: URL;
    try {
      parsed = new URL(publicSiteUrlRaw);
    } catch {
      throw new Error('PUBLIC_SITE_URL must be a valid http:// or https:// URL.');
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('PUBLIC_SITE_URL must use http:// or https:// protocol.');
    }
    if (env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
      throw new Error('PUBLIC_SITE_URL must use https:// in production.');
    }
    publicOrigin = parsed.origin;
  } else if (appDomainRaw) {
    if (
      appDomainRaw.length > 253 ||
      !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/.test(
        appDomainRaw,
      )
    ) {
      throw new Error('APP_DOMAIN must be a valid bare hostname.');
    }
    publicOrigin = `https://${appDomainRaw.toLowerCase()}`;
  }

  const ttlRaw = env.SESSION_TTL_SECONDS?.trim() || '86400';
  const sessionTtlSeconds = Number.parseInt(ttlRaw, 10);
  if (!Number.isInteger(sessionTtlSeconds) || sessionTtlSeconds < 60) {
    throw new Error(`Invalid SESSION_TTL_SECONDS: ${ttlRaw}`);
  }

  const rateLimitMax = Number.parseInt(env.RATE_LIMIT_MAX?.trim() || '5', 10);
  const rateLimitWindowMs = Number.parseInt(env.RATE_LIMIT_WINDOW_MS?.trim() || '60000', 10);
  const globalRateLimitMax = Number.parseInt(env.GLOBAL_RATE_LIMIT_MAX?.trim() || '120', 10);
  const globalRateLimitWindowMs = Number.parseInt(
    env.GLOBAL_RATE_LIMIT_WINDOW_MS?.trim() || '60000',
    10,
  );

  return {
    port,
    host: env.HOST?.trim() || '0.0.0.0',
    dbPath: env.DB_PATH?.trim() || './data/cms.sqlite',
    adminUsername,
    adminPasswordHash,
    ...(adminTotpSecret ? { adminTotpSecret } : {}),
    ...(umamiWebsiteId ? { umamiWebsiteId } : {}),
    ...(umamiScriptUrl ? { umamiScriptUrl } : {}),
    ...(publicOrigin ? { publicOrigin } : {}),
    sessionSecret,
    sessionTtlSeconds,
    isProduction: env.NODE_ENV === 'production',
    rateLimitMax: Number.isInteger(rateLimitMax) && rateLimitMax > 0 ? rateLimitMax : 5,
    rateLimitWindowMs:
      Number.isInteger(rateLimitWindowMs) && rateLimitWindowMs > 0 ? rateLimitWindowMs : 60000,
    globalRateLimitMax:
      Number.isInteger(globalRateLimitMax) && globalRateLimitMax > 0 ? globalRateLimitMax : 120,
    globalRateLimitWindowMs:
      Number.isInteger(globalRateLimitWindowMs) && globalRateLimitWindowMs > 0
        ? globalRateLimitWindowMs
        : 60000,
  };
}
