import { SUPPORTED_LOCALES, type SupportedLocale } from '../schemas/cms.schemas.js';

const LOCALE_PRIORITY: readonly SupportedLocale[] = [
  'en',
  ...SUPPORTED_LOCALES.filter((loc) => loc !== 'en'),
];

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeDecodeSegment(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export function normalizePath(rawPath: string | undefined): string {
  const trimmed = (rawPath ?? '/').trim();
  const withoutQuery = trimmed.split(/[?#]/)[0] || '/';
  const withLeadingSlash = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  return withLeadingSlash.replace(/\/+$/, '') || '/';
}

export function sanitizeHttpsImageUrl(rawUrl: string | undefined): string | undefined {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return undefined;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function pickLocalizedValue(
  record: Partial<Record<SupportedLocale, string>> | undefined,
): string {
  if (!record) {
    return '';
  }
  for (const loc of LOCALE_PRIORITY) {
    const val = record[loc]?.trim();
    if (val) {
      return val;
    }
  }
  return '';
}

export function pickTranslation(
  translations: Partial<Record<SupportedLocale, { title?: string; summary?: string }>>,
): { title: string; summary: string } | null {
  for (const loc of LOCALE_PRIORITY) {
    const tr = translations[loc];
    if (tr?.title?.trim()) {
      return { title: tr.title.trim(), summary: (tr.summary ?? '').trim() };
    }
  }
  return null;
}

export interface MetaPageData {
  statusCode: number;
  title: string;
  description: string;
  canonicalUrl?: string;
  ogType: 'website' | 'article' | 'profile';
  siteName: string;
  imageUrl?: string;
  twitterCard: 'summary' | 'summary_large_image';
  noindex?: boolean;
}

export function buildNotFoundMeta(siteName: string, description: string): MetaPageData {
  return {
    statusCode: 404,
    title: `Not Found · ${siteName}`,
    description,
    ogType: 'website',
    siteName,
    twitterCard: 'summary',
    noindex: true,
  };
}

export function renderMetaHtml(data: MetaPageData): string {
  const title = escapeHtml(data.title);
  const description = escapeHtml(data.description);
  const siteName = escapeHtml(data.siteName);
  const safeImage = sanitizeHttpsImageUrl(data.imageUrl);
  const canonicalMeta =
    !data.noindex && data.canonicalUrl
      ? `\n  <link rel="canonical" href="${escapeHtml(data.canonicalUrl)}" />`
      : '';
  const ogUrlMeta =
    !data.noindex && data.canonicalUrl
      ? `\n  <meta property="og:url" content="${escapeHtml(data.canonicalUrl)}" />`
      : '';
  const imageMeta = safeImage
    ? `\n  <meta property="og:image" content="${escapeHtml(safeImage)}" />\n  <meta name="twitter:image" content="${escapeHtml(safeImage)}" />`
    : '';
  const robotsMeta = data.noindex ? '\n  <meta name="robots" content="noindex" />' : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <meta name="description" content="${description}" />${robotsMeta}${canonicalMeta}
  <meta property="og:site_name" content="${siteName}" />
  <meta property="og:type" content="${data.ogType}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />${ogUrlMeta}${imageMeta}
  <meta name="twitter:card" content="${data.twitterCard}" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${description}</p>
  </main>
</body>
</html>`;
}

export function renderSitemapXml(entries: Array<{ loc: string; lastmod?: string }>): string {
  const urlNodes = entries
    .map((entry) => {
      const lastmod = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `  <url><loc>${escapeXml(entry.loc)}</loc>${lastmod}</url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes}\n</urlset>\n`;
}
