import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function sanitizeString(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim();
}

function sanitizeHttpUrl(value) {
  const trimmed = sanitizeString(value);
  if (!trimmed) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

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

export function buildRuntimeConfig(env = {}) {
  const socialLinks = {};
  const linkedin = sanitizeHttpUrl(env.APP_LINKEDIN_URL);
  const github = sanitizeHttpUrl(env.APP_GITHUB_URL);

  if (linkedin) {
    socialLinks.linkedin = linkedin;
  }
  if (github) {
    socialLinks.github = github;
  }

  return {
    displayName: sanitizeString(env.APP_DISPLAY_NAME),
    role: {
      'fr-CA': sanitizeString(env.APP_ROLE_FR_CA),
      'pt-BR': sanitizeString(env.APP_ROLE_PT_BR),
      en: sanitizeString(env.APP_ROLE_EN),
    },
    bio: {
      'fr-CA': sanitizeString(env.APP_BIO_FR_CA),
      'pt-BR': sanitizeString(env.APP_BIO_PT_BR),
      en: sanitizeString(env.APP_BIO_EN),
    },
    socialLinks,
  };
}

export function writeRuntimeConfig(outputPath, env = process.env) {
  const config = buildRuntimeConfig(env);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  return config;
}

const isDirectExecution =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const envFilePath = resolve(rootDir, '.env');
  const fileEnv = existsSync(envFilePath)
    ? parseEnvFile(readFileSync(envFilePath, 'utf8'))
    : {};
  const mergedEnv = { ...fileEnv, ...process.env };
  const outputPath = process.argv[2]
    ? resolve(process.argv[2])
    : resolve(rootDir, 'public', 'config.json');

  writeRuntimeConfig(outputPath, mergedEnv);
  console.log(`Runtime config generated at ${outputPath}`);
}
