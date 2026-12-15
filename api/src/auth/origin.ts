import type { FastifyReply, FastifyRequest } from 'fastify';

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

export function isAllowedOrigin(
  originHeader: string | undefined,
  hostHeader: string | undefined,
): boolean {
  if (originHeader === undefined) {
    return true;
  }

  const origin = originHeader.trim();
  if (!origin) {
    return false;
  }

  const host = hostHeader?.trim();
  if (!host) {
    return false;
  }

  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return normalizeHost(parsed.host, parsed.protocol) === normalizeHost(host, parsed.protocol);
  } catch {
    return false;
  }
}

export async function requireSameOrigin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return;
  }

  const rawOrigin = request.headers.origin;
  const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;

  if (!isAllowedOrigin(origin, request.host)) {
    return reply.code(403).send({ error: 'Forbidden origin' });
  }
}
