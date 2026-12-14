import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractSessionCookie,
  parseEnvFile,
  publishPost,
  validatePostPayload,
} from './publish-post.mjs';

describe('publish-post CLI helpers', () => {
  it('parses .env.publish.local ignoring comments and stripping quotes', () => {
    const parsed = parseEnvFile(`
      # Comment
      CMS_URL=https://example.com
      ADMIN_USERNAME='admin'
      ADMIN_PASSWORD="my-local-value"
    `);

    assert.deepEqual(parsed, {
      CMS_URL: 'https://example.com',
      ADMIN_USERNAME: 'admin',
      ADMIN_PASSWORD: 'my-local-value',
    });
  });

  it('extracts cms_session cookie from Headers', () => {
    const headers = new Headers();
    headers.append('set-cookie', 'cms_session=abc.def; Path=/; HttpOnly; SameSite=Strict');
    assert.equal(extractSessionCookie(headers), 'cms_session=abc.def');
  });

  it('rejects invalid post payloads before making network calls', () => {
    assert.throws(
      () => validatePostPayload({ slug: 'BAD SLUG', status: 'draft', publishedAt: '2026-12-13', translations: {} }),
      /Invalid slug/,
    );
    assert.throws(
      () => validatePostPayload({ slug: 'good-slug', status: 'draft', publishedAt: '2026-12-13', translations: {} }),
      /At least one locale/,
    );
  });

  it('authenticates, publishes a draft post with cookie, and logs out cleanly', async () => {
    const calls = [];
    const fakeFetch = async (url, options = {}) => {
      calls.push({ url, method: options.method, headers: options.headers });

      if (url.endsWith('/api/auth/login')) {
        const headers = new Headers();
        headers.append('set-cookie', 'cms_session=tok123.sig456; HttpOnly; SameSite=Strict');
        return { ok: true, status: 200, headers, json: async () => ({ authenticated: true }) };
      }
      if (url.endsWith('/api/admin/posts')) {
        assert.equal(options.headers.Cookie, 'cms_session=tok123.sig456');
        return {
          ok: true,
          status: 201,
          json: async () => ({ id: 42, slug: 'my-first-post', status: 'draft' }),
        };
      }
      if (url.endsWith('/api/auth/logout')) {
        return { ok: true, status: 200, json: async () => ({ authenticated: false }) };
      }
      throw new Error(`Unexpected URL: ${url}`);
    };

    const result = await publishPost({
      cmsUrl: 'https://example.com/',
      username: 'admin',
      password: 'test-value-only',
      payload: {
        slug: 'my-first-post',
        status: 'draft',
        publishedAt: '2026-12-13',
        tags: ['AI'],
        translations: {
          'pt-BR': { title: 'Titulo', summary: 'Resumo', content: '## Conteudo' },
          'fr-CA': { title: 'Titre', summary: 'Resume', content: '## Contenu' },
          en: { title: 'Title', summary: 'Summary', content: '## Content' },
        },
      },
      fetchImpl: fakeFetch,
    });

    assert.deepEqual(result, {
      id: 42,
      slug: 'my-first-post',
      status: 'draft',
      url: 'https://example.com/admin',
    });
    assert.deepEqual(
      calls.map((c) => c.url),
      [
        'https://example.com/api/auth/login',
        'https://example.com/api/admin/posts',
        'https://example.com/api/auth/logout',
      ],
    );
  });
});
