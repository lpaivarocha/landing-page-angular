import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { createTestConfig, loginAsAdmin } from './helpers.js';

describe('API SEO Routes (robots.txt, sitemap.xml, social meta preview) (AC-02, AC-03, AC-04)', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp(createTestConfig());
  });

  afterEach(async () => {
    await app.close();
  });

  it('serves robots.txt allowing public pages, disallowing /admin, and pointing to sitemap.xml', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/seo/robots.txt',
      headers: { host: 'example.com' },
    });

    assert.equal(res.statusCode, 200);
    assert.match(res.headers['content-type'] ?? '', /text\/plain/);
    assert.match(res.body, /User-agent: \*/);
    assert.match(res.body, /Allow: \//);
    assert.match(res.body, /Disallow: \/admin/);
    assert.match(res.body, /Sitemap: https:\/\/example\.com\/sitemap\.xml/);
  });

  it('serves dynamic sitemap.xml with static routes and only published posts/projects (excluding drafts)', async () => {
    const cookie = await loginAsAdmin(app);

    await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'published-post',
        status: 'published',
        publishedAt: '2026-12-20',
        tags: ['AI'],
        translations: { en: { title: 'Published Post', summary: 'Summary', content: 'Body' } },
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'secret-draft-post',
        status: 'draft',
        publishedAt: '2026-12-21',
        tags: [],
        translations: { en: { title: 'Draft Post', summary: '', content: 'Body' } },
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: { cookie },
      payload: {
        slug: 'published-project',
        status: 'published',
        projectStatus: 'production',
        year: 2026,
        sortOrder: 1,
        coverImageUrl: 'https://example.com/arch.svg',
        techStack: ['Angular 22'],
        translations: {
          en: { title: 'Published Project', summary: 'Project summary', content: 'Details', highlights: [] },
        },
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: { cookie },
      payload: {
        slug: 'hidden-draft-project',
        status: 'draft',
        projectStatus: 'in-progress',
        year: 2026,
        sortOrder: 2,
        techStack: [],
        translations: {
          en: { title: 'Hidden Draft', summary: '', content: 'WIP', highlights: [] },
        },
      },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/seo/sitemap.xml',
      headers: { host: 'example.com' },
    });

    assert.equal(res.statusCode, 200);
    assert.match(res.headers['content-type'] ?? '', /application\/xml/);
    assert.match(res.body, /<loc>https:\/\/example\.com\/<\/loc>/);
    assert.match(res.body, /<loc>https:\/\/example\.com\/projects<\/loc>/);
    assert.match(res.body, /<loc>https:\/\/example\.com\/about<\/loc>/);
    assert.match(res.body, /<loc>https:\/\/example\.com\/posts\/published-post<\/loc>/);
    assert.match(res.body, /<loc>https:\/\/example\.com\/projects\/published-project<\/loc>/);
    assert.doesNotMatch(res.body, /secret-draft-post/);
    assert.doesNotMatch(res.body, /hidden-draft-project/);
  });

  it('serves escaped Open Graph & Twitter meta HTML for home, posts, projects, and returns 404 noindex for drafts/missing', async () => {
    const cookie = await loginAsAdmin(app);

    await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example <Dev>',
        avatarUrl: 'https://example.com/avatar.png',
        role: { en: 'Software Engineer & Builder' },
        bio: { en: 'Building reliable systems.' },
        socialLinks: {},
      },
    });

    await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: { cookie },
      payload: {
        slug: 'case-study-one',
        status: 'published',
        projectStatus: 'production',
        year: 2026,
        sortOrder: 1,
        coverImageUrl: 'https://example.com/cover.png',
        techStack: ['Fastify'],
        translations: {
          en: {
            title: 'Case Study "One"',
            summary: 'Fast & secure <CMS>',
            content: 'Body',
            highlights: [],
          },
        },
      },
    });

    await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'draft-only-post',
        status: 'draft',
        publishedAt: '2026-12-22',
        tags: [],
        translations: { en: { title: 'Secret Draft', summary: 'Hidden', content: 'Body' } },
      },
    });

    const homeRes = await app.inject({
      method: 'GET',
      url: '/api/seo/meta?path=/',
      headers: { host: 'example.com' },
    });
    assert.equal(homeRes.statusCode, 200);
    assert.match(homeRes.headers['content-type'] ?? '', /text\/html/);
    assert.match(homeRes.body, /<title>Example &lt;Dev&gt; · Dev Log<\/title>/);
    assert.match(homeRes.body, /property="og:image" content="https:\/\/example\.com\/avatar\.png"/);
    assert.match(homeRes.body, /rel="canonical" href="https:\/\/example\.com\/"/);

    const projectRes = await app.inject({
      method: 'GET',
      url: '/api/seo/meta?path=/projects/case-study-one',
      headers: { host: 'example.com' },
    });
    assert.equal(projectRes.statusCode, 200);
    assert.match(projectRes.body, /property="og:title" content="Case Study &quot;One&quot; · Example &lt;Dev&gt;"/);
    assert.match(projectRes.body, /property="og:description" content="Fast &amp; secure &lt;CMS&gt;"/);
    assert.match(projectRes.body, /property="og:image" content="https:\/\/example\.com\/cover\.png"/);
    assert.match(projectRes.body, /name="twitter:card" content="summary_large_image"/);

    const draftRes = await app.inject({
      method: 'GET',
      url: '/api/seo/meta?path=/posts/draft-only-post',
      headers: { host: 'example.com' },
    });
    assert.equal(draftRes.statusCode, 404);
    assert.match(draftRes.body, /name="robots" content="noindex"/);
    assert.doesNotMatch(draftRes.body, /rel="canonical"/);
    assert.doesNotMatch(draftRes.body, /Secret Draft/);

    // Published post + /about + /projects + trailing slash normalization
    await app.inject({
      method: 'POST',
      url: '/api/admin/posts',
      headers: { cookie },
      payload: {
        slug: 'public-note',
        status: 'published',
        publishedAt: '2026-12-22',
        tags: [],
        translations: { en: { title: 'Public Note', summary: 'Note summary', content: 'Body' } },
      },
    });
    const postRes = await app.inject({
      method: 'GET',
      url: '/api/seo/meta?path=/posts/public-note',
      headers: { host: 'example.com' },
    });
    assert.equal(postRes.statusCode, 200);
    assert.match(postRes.body, /property="og:type" content="article"/);
    assert.match(postRes.body, /Public Note/);

    const aboutRes = await app.inject({
      method: 'GET',
      url: '/api/seo/meta?path=/about//',
      headers: { host: 'example.com' },
    });
    assert.equal(aboutRes.statusCode, 200);
    assert.match(aboutRes.body, /property="og:type" content="profile"/);

    // Edge cases: repeated ?path= -> 400, malformed encoding -> 404, localhost.evil.com -> https://
    const arrayPathRes = await app.inject({
      method: 'GET',
      url: '/api/seo/meta?path=/a&path=/b',
      headers: { host: 'example.com' },
    });
    assert.equal(arrayPathRes.statusCode, 400);

    const malformedEncodingRes = await app.inject({
      method: 'GET',
      url: '/api/seo/meta?path=/posts/%E0%A4%A',
      headers: { host: 'example.com' },
    });
    assert.equal(malformedEncodingRes.statusCode, 404);

    const trickyHostRes = await app.inject({
      method: 'GET',
      url: '/api/seo/robots.txt',
      headers: { host: 'localhost.evil.com' },
    });
    assert.match(trickyHostRes.body, /Sitemap: https:\/\/localhost\.evil\.com\/sitemap\.xml/);
  });

  it('pins canonical/sitemap origin to config.publicOrigin even when an arbitrary Host header is sent', async () => {
    const pinnedApp = await buildApp(createTestConfig({ publicOrigin: 'https://pinned.example.com' }));
    try {
      const robots = await pinnedApp.inject({
        method: 'GET',
        url: '/api/seo/robots.txt',
        headers: { host: 'attacker.example.org' },
      });
      assert.equal(robots.statusCode, 200);
      assert.match(robots.body, /Sitemap: https:\/\/pinned\.example\.com\/sitemap\.xml/);

      const meta = await pinnedApp.inject({
        method: 'GET',
        url: '/api/seo/meta?path=/',
        headers: { host: 'attacker.example.org' },
      });
      assert.equal(meta.statusCode, 200);
      assert.match(meta.body, /rel="canonical" href="https:\/\/pinned\.example\.com\/"/);

      const sitemap = await pinnedApp.inject({
        method: 'GET',
        url: '/api/seo/sitemap.xml',
        headers: { host: 'attacker.example.org' },
      });
      assert.equal(sitemap.statusCode, 200);
      assert.match(sitemap.body, /<loc>https:\/\/pinned\.example\.com\/<\/loc>/);
      assert.doesNotMatch(sitemap.body, /attacker\.example\.org/);
    } finally {
      await pinnedApp.close();
    }
  });
});
