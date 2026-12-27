const VALID_HOSTNAME_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/;
const LOOPBACK_HOST_REGEX = /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i;

export function isValidHostHeader(candidate: string): boolean {
  const colonIdx = candidate.lastIndexOf(':');
  let hostname = candidate;
  if (colonIdx !== -1) {
    hostname = candidate.slice(0, colonIdx);
    const portStr = candidate.slice(colonIdx + 1);
    if (!/^\d{1,5}$/.test(portStr)) {
      return false;
    }
    const port = Number.parseInt(portStr, 10);
    if (port < 1 || port > 65535) {
      return false;
    }
  }
  return hostname.length <= 253 && VALID_HOSTNAME_REGEX.test(hostname);
}

export function resolveOrigin(rawHostHeader: string | undefined, pinnedOrigin?: string): string {
  const pinned = pinnedOrigin?.trim();
  if (pinned) {
    return pinned.replace(/\/+$/, '');
  }
  const rawHost = (rawHostHeader ?? '').trim();
  const host = isValidHostHeader(rawHost) ? rawHost : 'localhost:3000';
  const isLocal = LOOPBACK_HOST_REGEX.test(host);
  return `${isLocal ? 'http' : 'https'}://${host}`;
}
