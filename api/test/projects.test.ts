import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { createTestConfig, loginAsAdmin } from './helpers.js';

describe('API Projects CRUD & Public Visibility Tests (AC-02, AC-03)', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp(createTestConfig());
  });

  afterEach(async () => {
    await app.close();
  });

  it('requires authentication and same-origin for /api/admin/projects', async () => {
    const unauth = await app.inject({ method: 'GET', url: '/api/admin/projects' });
    assert.equal(unauth.statusCode, 401);

    const cookie = await loginAsAdmin(app);
    const crossOrigin = await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: {
        cookie,
        host: 'example.com',
        origin: 'https://evil.example.org',
      },
      payload: {
        slug: 'blocked-origin',
        status: 'draft',
        projectStatus: 'open-source',
        year: 2026,
        sortOrder: 1,
        techStack: ['Node.js'],
        translations: {
          en: { title: 'Blocked', summary: 'Summary', content: 'Body', highlights: [] },
        },
      },
    });
    assert.equal(crossOrigin.statusCode, 403);
  });

  it('performs full admin project CRUD, enforces unique slug (409), validates HTTPS/limits, filters drafts, and orders by sortOrder ASC', async () => {
    const cookie = await loginAsAdmin(app);

    const draftRes = await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: { cookie },
      payload: {
        slug: 'draft-project',
        status: 'draft',
        projectStatus: 'in-progress',
        year: 2026,
        sortOrder: 0,
        repoUrl: 'https://github.com/example/draft-project',
        techStack: ['TypeScript'],
        translations: {
          en: {
            title: 'Draft Project',
            summary: 'Hidden draft summary',
            content: '# Draft\n\nWork in progress.',
            highlights: [{ label: 'Stage', value: 'WIP' }],
          },
        },
      },
    });
    assert.equal(draftRes.statusCode, 201);
    const draftProject = draftRes.json();
    assert.equal(draftProject.status, 'draft');

    const secondOrderRes = await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: { cookie },
      payload: {
        slug: 'second-project',
        status: 'published',
        projectStatus: 'open-source',
        year: 2026,
        sortOrder: 2,
        repoUrl: 'https://github.com/example/second-project',
        techStack: ['Node.js', 'AI-TDD', 'Node.js'],
        translations: {
          'pt-BR': {
            title: 'Segundo Projeto',
            summary: 'Resumo do segundo projeto',
            content: '## Arquitetura\n\nDetalhes em Markdown.',
            highlights: [
              { label: 'Trilhas', value: 'Fast / Light / Full' },
              { label: 'Qualidade', value: 'AI-TDD' },
            ],
          },
          en: {
            title: 'Second Project',
            summary: 'Summary of second project',
            content: '## Architecture\n\nMarkdown details.',
            highlights: [{ label: 'Tracks', value: 'Fast / Light / Full' }],
          },
        },
      },
    });
    assert.equal(secondOrderRes.statusCode, 201);
    const secondProject = secondOrderRes.json();
    assert.deepEqual(secondProject.techStack, ['Node.js', 'AI-TDD']);

    const firstOrderRes = await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: { cookie },
      payload: {
        slug: 'first-project',
        status: 'published',
        projectStatus: 'production',
        year: 2026,
        sortOrder: 1,
        repoUrl: 'https://github.com/example/first-project',
        demoUrl: 'https://demo.example.com',
        coverImageUrl: 'https://raw.githubusercontent.com/example/first/main/cover.png',
        techStack: ['Angular 22', 'Fastify', 'SQLite'],
        translations: {
          en: {
            title: 'First Project',
            summary: 'Primary showcase project',
            content: '# Overview\n\n![Diagram](https://raw.githubusercontent.com/example/first/main/arch.svg)',
            highlights: [
              { label: 'Stack', value: 'Angular + Fastify' },
              { label: 'Security', value: 'CSP + 2FA' },
            ],
          },
        },
      },
    });
    assert.equal(firstOrderRes.statusCode, 201);
    const firstProject = firstOrderRes.json();

    // Duplicate slug -> 409
    const dupRes = await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: { cookie },
      payload: {
        slug: 'first-project',
        status: 'draft',
        projectStatus: 'archived',
        year: 2025,
        sortOrder: 10,
        techStack: [],
        translations: {
          en: { title: 'Dup', summary: '', content: 'Dup body', highlights: [] },
        },
      },
    });
    assert.equal(dupRes.statusCode, 409);
    assert.match(dupRes.json().error, /Project with slug/);

    // Non-HTTPS repoUrl, demoUrl, coverImageUrl -> 400
    for (const badPayload of [
      { repoUrl: 'http://insecure.example.com/repo' },
      { demoUrl: 'javascript:alert(1)' },
      { coverImageUrl: 'http://insecure.example.com/img.png' },
      { techStack: Array.from({ length: 11 }, (_, idx) => `Tech${idx}`) },
      { techStack: ['A'.repeat(33)] },
    ]) {
      const badRes = await app.inject({
        method: 'POST',
        url: '/api/admin/projects',
        headers: { cookie },
        payload: {
          slug: 'bad-project',
          status: 'draft',
          projectStatus: 'open-source',
          year: 2026,
          sortOrder: 3,
          techStack: [],
          ...badPayload,
          translations: {
            en: { title: 'Bad', summary: '', content: 'Body', highlights: [] },
          },
        },
      });
      assert.equal(badRes.statusCode, 400);
    }

    // More than 4 highlights or label/value exceeding max length -> 400
    for (const badHighlights of [
      [
        { label: '1', value: 'A' },
        { label: '2', value: 'B' },
        { label: '3', value: 'C' },
        { label: '4', value: 'D' },
        { label: '5', value: 'E' },
      ],
      [{ label: 'L'.repeat(41), value: 'OK' }],
      [{ label: 'OK', value: 'V'.repeat(61) }],
    ]) {
      const badHlRes = await app.inject({
        method: 'POST',
        url: '/api/admin/projects',
        headers: { cookie },
        payload: {
          slug: 'bad-highlights',
          status: 'draft',
          projectStatus: 'open-source',
          year: 2026,
          sortOrder: 4,
          techStack: [],
          translations: {
            en: {
              title: 'Bad Highlights',
              summary: '',
              content: 'Body',
              highlights: badHighlights,
            },
          },
        },
      });
      assert.equal(badHlRes.statusCode, 400);
    }

    // Admin GET by id (200, 404, 400)
    const adminGetOk = await app.inject({
      method: 'GET',
      url: `/api/admin/projects/${firstProject.id}`,
      headers: { cookie },
    });
    assert.equal(adminGetOk.statusCode, 200);
    assert.equal(adminGetOk.json().slug, 'first-project');

    const adminGetMissing = await app.inject({
      method: 'GET',
      url: '/api/admin/projects/99999',
      headers: { cookie },
    });
    assert.equal(adminGetMissing.statusCode, 404);

    const adminGetInvalid = await app.inject({
      method: 'GET',
      url: '/api/admin/projects/not-a-number',
      headers: { cookie },
    });
    assert.equal(adminGetInvalid.statusCode, 400);

    // Public 404 for unknown slug
    const missingPublic = await app.inject({ method: 'GET', url: '/api/projects/does-not-exist' });
    assert.equal(missingPublic.statusCode, 404);

    // PUT conflict (409), missing (404), invalid id (400)
    const putConflict = await app.inject({
      method: 'PUT',
      url: `/api/admin/projects/${secondProject.id}`,
      headers: { cookie },
      payload: {
        slug: 'first-project',
        status: 'published',
        projectStatus: 'open-source',
        year: 2026,
        sortOrder: 2,
        techStack: [],
        translations: { en: { title: 'Conflict', summary: '', content: 'Body', highlights: [] } },
      },
    });
    assert.equal(putConflict.statusCode, 409);

    const putMissing = await app.inject({
      method: 'PUT',
      url: '/api/admin/projects/99999',
      headers: { cookie },
      payload: {
        slug: 'missing-project',
        status: 'draft',
        projectStatus: 'archived',
        year: 2026,
        sortOrder: 9,
        techStack: [],
        translations: { en: { title: 'Missing', summary: '', content: 'Body', highlights: [] } },
      },
    });
    assert.equal(putMissing.statusCode, 404);

    const delMissing = await app.inject({
      method: 'DELETE',
      url: '/api/admin/projects/99999',
      headers: { cookie },
    });
    assert.equal(delMissing.statusCode, 404);

    const delInvalid = await app.inject({
      method: 'DELETE',
      url: '/api/admin/projects/invalid',
      headers: { cookie },
    });
    assert.equal(delInvalid.statusCode, 400);

    // Admin list returns all 3 (including draft)
    const adminList = await app.inject({
      method: 'GET',
      url: '/api/admin/projects',
      headers: { cookie },
    });
    assert.equal(adminList.statusCode, 200);
    assert.equal(adminList.json().length, 3);

    // Public list returns only published, sorted by sortOrder ASC
    const pubList = await app.inject({ method: 'GET', url: '/api/projects' });
    assert.equal(pubList.statusCode, 200);
    const publicProjects = pubList.json();
    assert.equal(publicProjects.length, 2);
    assert.equal(publicProjects[0].slug, 'first-project');
    assert.equal(publicProjects[1].slug, 'second-project');

    const paginatedProjects = await app.inject({
      method: 'GET',
      url: '/api/projects?limit=1&offset=1',
    });
    assert.equal(paginatedProjects.statusCode, 200);
    assert.equal(paginatedProjects.json().length, 1);
    assert.equal(paginatedProjects.json()[0].slug, 'second-project');

    const invalidPagination = await app.inject({ method: 'GET', url: '/api/projects?offset=-1' });
    assert.equal(invalidPagination.statusCode, 400);

    // Public detail hides draft (404) and serves published (200)
    const hiddenDraft = await app.inject({ method: 'GET', url: '/api/projects/draft-project' });
    assert.equal(hiddenDraft.statusCode, 404);

    const visiblePub = await app.inject({ method: 'GET', url: '/api/projects/first-project' });
    assert.equal(visiblePub.statusCode, 200);
    assert.equal(visiblePub.json().demoUrl, 'https://demo.example.com');
    assert.equal(visiblePub.json().translations.en.highlights.length, 2);

    // Update draft -> published
    const updateRes = await app.inject({
      method: 'PUT',
      url: `/api/admin/projects/${draftProject.id}`,
      headers: { cookie },
      payload: {
        slug: 'draft-project',
        status: 'published',
        projectStatus: 'production',
        year: 2026,
        sortOrder: 0,
        repoUrl: 'https://github.com/example/draft-project',
        techStack: ['TypeScript', 'SQLite'],
        translations: {
          en: {
            title: 'Published Project',
            summary: 'Now public',
            content: '# Published\n\nLive now.',
            highlights: [{ label: 'Status', value: 'Live' }],
          },
        },
      },
    });
    assert.equal(updateRes.statusCode, 200);
    assert.equal(updateRes.json().status, 'published');

    const nowVisible = await app.inject({ method: 'GET', url: '/api/projects/draft-project' });
    assert.equal(nowVisible.statusCode, 200);

    // Delete project -> 204 and gone from public
    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/admin/projects/${firstProject.id}`,
      headers: { cookie },
    });
    assert.equal(deleteRes.statusCode, 204);

    const deletedPublic = await app.inject({ method: 'GET', url: '/api/projects/first-project' });
    assert.equal(deletedPublic.statusCode, 404);
  });
});
