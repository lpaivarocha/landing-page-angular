import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isValidHostHeader, resolveOrigin } from '../src/seo/origin.util.js';
import {
  escapeHtml,
  escapeXml,
  normalizePath,
  renderMetaHtml,
  safeDecodeSegment,
  sanitizeHttpsImageUrl,
} from '../src/seo/meta-builder.js';

describe('SEO Pure Utils (origin.util & meta-builder)', () => {
  it('pins origin when configured and falls back safely on invalid Host headers', () => {
    assert.equal(resolveOrigin('evil.example.com', 'https://pinned.example.com'), 'https://pinned.example.com');
    assert.equal(resolveOrigin('localhost:3000'), 'http://localhost:3000');
    assert.equal(resolveOrigin('127.0.0.1:4200'), 'http://127.0.0.1:4200');
    assert.equal(resolveOrigin('example.com'), 'https://example.com');
    assert.equal(resolveOrigin('bad host!'), 'http://localhost:3000');
    assert.equal(resolveOrigin('example.com:99999'), 'http://localhost:3000');
    assert.equal(isValidHostHeader('example.com:443'), true);
    assert.equal(isValidHostHeader('example.com:0'), false);
  });

  it('normalizes paths, escapes HTML/XML, and enforces https:// on og:image', () => {
    assert.equal(normalizePath('about//?foo=1#bar'), '/about');
    assert.equal(normalizePath(undefined), '/');
    assert.equal(safeDecodeSegment('valid%20slug'), 'valid slug');
    assert.equal(safeDecodeSegment('%E0%A4%A'), null);
    assert.equal(escapeHtml(`<"&'>`), '&lt;&quot;&amp;&#39;&gt;');
    assert.equal(escapeXml(`<"&'>`), '&lt;&quot;&amp;&apos;&gt;');
    assert.equal(sanitizeHttpsImageUrl('https://cdn.example.com/img.png'), 'https://cdn.example.com/img.png');
    assert.equal(sanitizeHttpsImageUrl('http://cdn.example.com/img.png'), undefined);
    assert.equal(sanitizeHttpsImageUrl('javascript:alert(1)'), undefined);

    const html = renderMetaHtml({
      statusCode: 200,
      title: 'Title',
      description: 'Desc',
      canonicalUrl: 'https://example.com/',
      ogType: 'website',
      siteName: 'Site',
      imageUrl: 'javascript:alert(1)',
      twitterCard: 'summary_large_image',
    });
    assert.doesNotMatch(html, /og:image/);
    assert.doesNotMatch(html, /javascript:/);
  });
});
