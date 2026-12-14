import { renderMarkdownToSafeHtml } from './markdown.util';

describe('renderMarkdownToSafeHtml (AC-06)', () => {
  it('renders headings, paragraphs, inline formatting, lists, blockquotes, and fenced code blocks', () => {
    const md = [
      '## Architecture',
      '',
      'Text with **bold**, *italic*, `inlineCode`, and [Docs](https://example.com).',
      '',
      '- First item',
      '- Second item',
      '',
      '> Important note',
      '',
      '```ts',
      'const x = 1 < 2;',
      '```',
    ].join('\n');

    const html = renderMarkdownToSafeHtml(md);

    expect(html).toContain('<h2>Architecture</h2>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>italic</em>');
    expect(html).toContain('<code>inlineCode</code>');
    expect(html).toContain('href="https://example.com/"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('<ul><li>First item</li><li>Second item</li></ul>');
    expect(html).toContain('<blockquote><p>Important note</p></blockquote>');
    expect(html).toContain('<pre><code class="language-ts">const x = 1 &lt; 2;</code></pre>');
  });

  it('neutralizes raw HTML script tags, event handlers, and javascript: links', () => {
    const xss = [
      '<script>alert("xss")</script>',
      '<img src=x onerror=alert(1)>',
      '[Click me](javascript:alert(1))',
      '[Data](data:text/html,<script>alert(1)</script>)',
      '[Backslash](/\\evil.com)',
      '[Asterisk](https://example.com/*foo*)',
    ].join('\n\n');

    const html = renderMarkdownToSafeHtml(xss);

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('data:text/html');
    expect(html).not.toContain('href="/\\evil.com"');
    expect(html).toContain('href="https://example.com/*foo*"');
    expect(html).not.toContain('<em>foo</em>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(html).toContain('Click me');
  });
});
