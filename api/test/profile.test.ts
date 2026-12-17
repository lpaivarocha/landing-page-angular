import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { createTestConfig, loginAsAdmin } from './helpers.js';

describe('API Profile & Avatar Tests', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp(createTestConfig());
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns empty fallback profile initially, updates profile via admin, validates avatarUrl HTTPS, and rejects unsafe URLs', async () => {
    const initialRes = await app.inject({ method: 'GET', url: '/api/profile' });
    assert.equal(initialRes.statusCode, 200);
    assert.deepEqual(initialRes.json(), {
      displayName: '',
      role: {},
      bio: {},
      socialLinks: {},
    });

    const cookie = await loginAsAdmin(app);

    const badProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        role: { 'fr-CA': 'Dev', 'pt-BR': 'Dev', en: 'Dev' },
        bio: { 'fr-CA': 'Bio FR', 'pt-BR': 'Bio PT', en: 'Bio EN' },
        socialLinks: {
          linkedin: 'javascript:alert(1)',
          github: 'https://github.com/example',
        },
      },
    });
    assert.equal(badProfile.statusCode, 400);

    const badAvatarProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        avatarUrl: 'javascript:alert(1)',
        role: { 'fr-CA': 'Dev', 'pt-BR': 'Dev', en: 'Dev' },
        bio: { 'fr-CA': 'Bio FR', 'pt-BR': 'Bio PT', en: 'Bio EN' },
        socialLinks: {},
      },
    });
    assert.equal(badAvatarProfile.statusCode, 400);

    const httpAvatarProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        avatarUrl: 'http://example.com/avatar.png',
        role: { en: 'Dev' },
        bio: { en: 'Bio' },
        socialLinks: {},
      },
    });
    assert.equal(httpAvatarProfile.statusCode, 400);

    const goodProfile = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        avatarUrl: 'https://github.com/example.png',
        role: { 'fr-CA': 'Developpeur IA', 'pt-BR': 'Desenvolvedor IA', en: 'AI Developer' },
        bio: { 'fr-CA': 'Bio FR', 'pt-BR': 'Bio PT', en: 'Bio EN' },
        socialLinks: {
          linkedin: 'https://www.linkedin.com/in/example',
          github: 'https://github.com/example',
        },
      },
    });
    assert.equal(goodProfile.statusCode, 200);

    const fetched = await app.inject({ method: 'GET', url: '/api/profile' });
    assert.equal(fetched.statusCode, 200);
    assert.equal(fetched.json().displayName, 'Example Dev');
    assert.equal(fetched.json().avatarUrl, 'https://github.com/example.png');
    assert.equal(fetched.json().socialLinks.github, 'https://github.com/example');

    const clearedAvatar = await app.inject({
      method: 'PUT',
      url: '/api/admin/profile',
      headers: { cookie },
      payload: {
        displayName: 'Example Dev',
        avatarUrl: '',
        role: { en: 'AI Developer' },
        bio: { en: 'Bio EN' },
        socialLinks: {},
      },
    });
    assert.equal(clearedAvatar.statusCode, 200);
    assert.equal('avatarUrl' in clearedAvatar.json(), false);
  });
});
