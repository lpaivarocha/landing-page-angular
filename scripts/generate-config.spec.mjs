import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { buildRuntimeConfig, parseEnvFile, writeRuntimeConfig } from './generate-config.mjs';

describe('generate-config (AC-05)', () => {
  it('builds sanitized runtime config only from whitelisted APP_* variables', () => {
    const config = buildRuntimeConfig({
      APP_DISPLAY_NAME: '  Jane Dev  ',
      APP_ROLE_FR_CA: 'Developpeuse IA',
      APP_ROLE_PT_BR: 'Desenvolvedora IA',
      APP_ROLE_EN: 'AI Developer',
      APP_BIO_FR_CA: 'Bio FR',
      APP_BIO_PT_BR: 'Bio PT',
      APP_BIO_EN: 'Bio EN',
      APP_LINKEDIN_URL: 'https://www.linkedin.com/in/example',
      APP_GITHUB_URL: 'https://github.com/example',
      SECRET_API_KEY: 'must-never-leak',
    });

    assert.deepEqual(config, {
      displayName: 'Jane Dev',
      role: {
        'fr-CA': 'Developpeuse IA',
        'pt-BR': 'Desenvolvedora IA',
        en: 'AI Developer',
      },
      bio: {
        'fr-CA': 'Bio FR',
        'pt-BR': 'Bio PT',
        en: 'Bio EN',
      },
      socialLinks: {
        linkedin: 'https://www.linkedin.com/in/example',
        github: 'https://github.com/example',
      },
    });
    assert.equal(JSON.stringify(config).includes('must-never-leak'), false);
  });

  it('omits empty or unsafe social URLs', () => {
    const config = buildRuntimeConfig({
      APP_LINKEDIN_URL: 'javascript:alert(1)',
      APP_GITHUB_URL: '   ',
    });

    assert.deepEqual(config.socialLinks, {});
    assert.equal(config.displayName, '');
  });

  it('parses .env content ignoring comments and blank lines', () => {
    const parsed = parseEnvFile(`
      # comment
      APP_DISPLAY_NAME="Quoted Name"
      APP_GITHUB_URL=https://github.com/example
    `);

    assert.equal(parsed.APP_DISPLAY_NAME, 'Quoted Name');
    assert.equal(parsed.APP_GITHUB_URL, 'https://github.com/example');
  });

  it('writes valid JSON file to target path', () => {
    const dir = mkdtempSync(join(tmpdir(), 'landing-config-'));
    try {
      const target = join(dir, 'config.json');
      writeRuntimeConfig(target, {
        APP_DISPLAY_NAME: 'Test User',
        APP_GITHUB_URL: 'https://github.com/test',
      });
      const content = JSON.parse(readFileSync(target, 'utf8'));
      assert.equal(content.displayName, 'Test User');
      assert.equal(content.socialLinks.github, 'https://github.com/test');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
