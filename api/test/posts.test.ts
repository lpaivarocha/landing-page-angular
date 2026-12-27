import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { createTestConfig, loginAsAdmin } from './helpers.js';

describe('API Posts CRUD & Public Visibility Tests', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp(createTestConfig());
  });

  afterEach(async () => {
    await app.close();
  });

  it('performs full admin post CRUD, enforces unique slug (409), filters drafts from public endpoints, and sorts published posts desc', async () => {
    const cookie = await loginAsAdmin(app);

    const draftRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'draft-ai-notes',
        status: 'draft',
        publishedAt: '2026-12-15',
        tags: ['AI', 'Draft'],
        translations: {
          'fr-CA': {
            title: 'Brouillon IA',
            summary: 'Resume brouillon',
            content: '# Titre\n\nContenu en **Markdown**.',
          },
        },
      },
    });
    assert.equal(draftRes.statusCode, 201);
    const draftPost = draftRes.json();
    assert.equal(draftPost.status, 'draft');

    const oldPubRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'older-post',
        status: 'published',
        publishedAt: '2026-12-01',
        tags: ['Angular'],
        translations: {
          'pt-BR': {
            title: 'Post Antigo',
            summary: 'Resumo antigo',
            content: 'Paragrafo 1\n\nParagrafo 2',
          },
        },
      },
    });
    assert.equal(oldPubRes.statusCode, 201);

    const newPubRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'newer-post',
        status: 'published',
        publishedAt: '2026-12-10',
        tags: ['Fastify', 'SQLite'],
        translations: {
          'fr-CA': {
            title: 'Nouvel Article',
            summary: 'Resume recent',
            content: '## Architecture\n\n- Item 1\n- Item 2',
          },
          en: {
            title: 'New Article',
            summary: 'Recent summary',
            content: '## Architecture\n\n- Item 1\n- Item 2',
          },
        },
      },
    });
    assert.equal(newPubRes.statusCode, 201);
    const newPubPost = newPubRes.json();

    const dupRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'newer-post',
        status: 'draft',
        publishedAt: '2026-12-11',
        tags: [],
        translations: {
          en: { title: 'Dup', summary: 'Dup', content: 'Body' },
        },
      },
    });
    assert.equal(dupRes.statusCode, 409);

    const invalidRes = await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'INVALID SLUG!',
        status: 'published',
        publishedAt: '2026-12-11',
        tags: [],
        translations: {},
      },
    });
    assert.equal(invalidRes.statusCode, 400);

    const adminList = await app.inject({
      method: 'GET',
      url: '/api/admin/posts',
      headers: { cookie },
    });
    assert.equal(adminList.statusCode, 200);
    assert.equal(adminList.json().length, 3);

    const pubList = await app.inject({ method: 'GET', url: '/api/posts' });
    assert.equal(pubList.statusCode, 200);
    const publicPosts = pubList.json();
    assert.equal(publicPosts.length, 2);
    assert.equal(publicPosts[0].slug, 'newer-post');
    assert.equal(publicPosts[1].slug, 'older-post');

    const paginatedPosts = await app.inject({ method: 'GET', url: '/api/posts?limit=1&offset=1' });
    assert.equal(paginatedPosts.statusCode, 200);
    assert.equal(paginatedPosts.json().length, 1);
    assert.equal(paginatedPosts.json()[0].slug, 'older-post');

    const invalidPagination = await app.inject({ method: 'GET', url: '/api/posts?limit=0' });
    assert.equal(invalidPagination.statusCode, 400);

    const hiddenDraft = await app.inject({ method: 'GET', url: '/api/posts/draft-ai-notes' });
    assert.equal(hiddenDraft.statusCode, 404);

    const visiblePub = await app.inject({ method: 'GET', url: '/api/posts/newer-post' });
    assert.equal(visiblePub.statusCode, 200);
    assert.equal(visiblePub.json().translations['fr-CA'].title, 'Nouvel Article');

    const updateRes = await app.inject({
      method: 'PUT',
      url: `/api/admin/posts/${draftPost.id}`,
      headers: { cookie },
      payload: {
        slug: 'draft-ai-notes',
        status: 'published',
        publishedAt: '2026-12-15',
        tags: ['AI'],
        translations: {
          'fr-CA': {
            title: 'Article IA Publie',
            summary: 'Resume publie',
            content: '# Publie\n\nTexte final.',
          },
        },
      },
    });
    assert.equal(updateRes.statusCode, 200);
    assert.equal(updateRes.json().status, 'published');

    const nowVisible = await app.inject({ method: 'GET', url: '/api/posts/draft-ai-notes' });
    assert.equal(nowVisible.statusCode, 200);

    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/admin/posts/${newPubPost.id}`,
      headers: { cookie },
    });
    assert.equal(deleteRes.statusCode, 204);

    const deletedPublic = await app.inject({ method: 'GET', url: '/api/posts/newer-post' });
    assert.equal(deletedPublic.statusCode, 404);
  });
});
