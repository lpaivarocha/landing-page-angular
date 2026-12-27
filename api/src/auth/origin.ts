import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ApiConfig } from '../config.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function normalizeHost(rawHost: string, protocol: string): string {
  const lower = rawHost.trim().toLowerCase();
  if (protocol === 'http:' && lower.endsWith(':80')) {
    return lower.slice(0, -3);
  }
  if (protocol === 'https:' && lower.endsWith(':443')) {
    return lower.slice(0, -4);
  }
  return lower;
}

export interface OriginCheckOptions {
  isProduction?: boolean;
  publicOrigin?: string;
}

function normalizeOrigin(rawUrl: string): { protocol: string; host: string } | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return { protocol: parsed.protocol, host: normalizeHost(parsed.host, parsed.protocol) };
  } catch {
    return null;
  }
}

export function isAllowedOrigin(
  originHeader: string | undefined,
  hostHeader: string | undefined,
  options: OriginCheckOptions = {},
): boolean {
  if (originHeader === undefined) {
    return !options.isProduction;
  }

  const origin = originHeader.trim();
  if (!origin) {
    return false;
  }

  const parsedOrigin = normalizeOrigin(origin);
  if (!parsedOrigin) {
    return false;
  }

  if (options.isProduction && parsedOrigin.protocol !== 'https:') {
    return false;
  }

  if (options.publicOrigin) {
    const pinned = normalizeOrigin(options.publicOrigin);
    if (!pinned) {
      return false;
    }
    return parsedOrigin.protocol === pinned.protocol && parsedOrigin.host === pinned.host;
  }

  const host = hostHeader?.trim();
  if (!host) {
    return false;
  }

  return parsedOrigin.host === normalizeHost(host, parsedOrigin.protocol);
}

function getHeaderSingle(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function createRequireSameOrigin(
  config: Pick<ApiConfig, 'isProduction' | 'publicOrigin'>,
) {
  const options: OriginCheckOptions = {
    isProduction: config.isProduction,
    publicOrigin: config.publicOrigin,
  };

  return async function requireSameOriginHook(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
      return;
    }

    const origin = getHeaderSingle(request.headers.origin);
    if (origin !== undefined) {
      if (!isAllowedOrigin(origin, request.host, options)) {
        return reply.code(403).send({ error: 'Forbidden origin' });
      }
      return;
    }

    if (!config.isProduction) {
      return;
    }

    const secFetchSite = getHeaderSingle(request.headers['sec-fetch-site'])?.trim().toLowerCase();
    if (secFetchSite) {
      if (secFetchSite === 'same-origin') {
        return;
      }
      return reply.code(403).send({ error: 'Forbidden origin' });
    }

    const referer = getHeaderSingle(request.headers.referer);
    if (referer && isAllowedOrigin(referer, request.host, options)) {
      return;
    }

    return reply.code(403).send({ error: 'Forbidden origin' });
  };
}

export const requireSameOrigin = createRequireSameOrigin({ isProduction: false });
