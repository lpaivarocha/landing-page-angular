import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parseEnvFile(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

export function extractSessionCookie(headers) {
  const getSetCookie = typeof headers.getSetCookie === 'function'
    ? headers.getSetCookie.bind(headers)
    : null;
  const cookies = getSetCookie
    ? getSetCookie()
    : headers.get('set-cookie')
      ? [headers.get('set-cookie')]
      : [];

  for (const raw of cookies) {
    const firstPart = raw.split(';')[0]?.trim() ?? '';
    if (firstPart.startsWith('cms_session=')) {
      return firstPart;
    }
  }
  return null;
}

export function validatePostPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Post payload must be a JSON object.');
  }
  if (typeof payload.slug !== 'string' || !SLUG_REGEX.test(payload.slug.trim())) {
    throw new Error('Invalid slug: use lowercase letters, numbers, and hyphens only.');
  }
  if (payload.status !== 'draft' && payload.status !== 'published') {
    throw new Error('Invalid status: must be "draft" or "published".');
  }
  if (typeof payload.publishedAt !== 'string' || !DATE_REGEX.test(payload.publishedAt.trim())) {
    throw new Error('Invalid publishedAt: must be YYYY-MM-DD.');
  }
  const translations = payload.translations;
  if (!translations || typeof translations !== 'object') {
    throw new Error('translations object is required.');
  }
  const hasAny = ['fr-CA', 'pt-BR', 'en'].some((loc) => {
    const item = translations[loc];
    return item && typeof item.title === 'string' && item.title.trim() && typeof item.content === 'string' && item.content.trim();
  });
  if (!hasAny) {
    throw new Error('At least one locale (fr-CA, pt-BR, or en) must have title and content.');
  }
}

export async function publishPost({
  cmsUrl,
  username,
  password,
  payload,
  fetchImpl = fetch,
}) {
  validatePostPayload(payload);

  const baseUrl = cmsUrl.replace(/\/+$/, '');
  const loginRes = await fetchImpl(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!loginRes.ok) {
    throw new Error(`Authentication failed (HTTP ${loginRes.status}). Check .env.publish.local credentials.`);
  }

  const cookie = extractSessionCookie(loginRes.headers);
  if (!cookie) {
    throw new Error('Authentication succeeded but no cms_session cookie was returned.');
  }

  try {
    const createRes = await fetchImpl(`${baseUrl}/api/admin/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
      },
      body: JSON.stringify(payload),
    });

    if (!createRes.ok) {
      const errorText = await createRes.text().catch(() => '');
      throw new Error(`Failed to publish post (HTTP ${createRes.status}): ${errorText}`);
    }

    const created = await createRes.json();
    return {
      id: created.id,
      slug: created.slug,
      status: created.status,
      url: created.status === 'published'
        ? `${baseUrl}/posts/${created.slug}`
        : `${baseUrl}/admin`,
    };
  } finally {
    await fetchImpl(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    }).catch(() => {});
  }
}

function parseCliArgs(argv) {
  let filePath = '';
  let envPath = resolve(process.cwd(), '.env.publish.local');

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--file' && argv[i + 1]) {
      filePath = argv[++i];
    } else if (argv[i] === '--env' && argv[i + 1]) {
      envPath = resolve(process.cwd(), argv[++i]);
    }
  }
  return { filePath, envPath };
}

async function main() {
  const { filePath, envPath } = parseCliArgs(process.argv.slice(2));
  if (!filePath) {
    console.error('Usage: node scripts/publish-post.mjs --file <post.json> [--env .env.publish.local]');
    process.exit(1);
  }

  let fileEnv = {};
  if (existsSync(envPath)) {
    fileEnv = parseEnvFile(readFileSync(envPath, 'utf8'));
  }

  const cmsUrl = (process.env.CMS_URL ?? fileEnv.CMS_URL ?? '').trim();
  const username = (process.env.ADMIN_USERNAME ?? fileEnv.ADMIN_USERNAME ?? '').trim();
  const password = (process.env.ADMIN_PASSWORD ?? fileEnv.ADMIN_PASSWORD ?? '').trim();

  if (!cmsUrl || !username || !password) {
    console.error(
      'Missing CMS_URL, ADMIN_USERNAME, or ADMIN_PASSWORD. Copy .env.publish.example to .env.publish.local and fill in your credentials locally.',
    );
    process.exit(1);
  }

  const payload = JSON.parse(readFileSync(resolve(filePath), 'utf8'));
  const result = await publishPost({ cmsUrl, username, password, payload });
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
