import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { PostsRepository, PostDto } from '../db/posts.repository.js';
import type { ProjectsRepository, ProjectDto } from '../db/projects.repository.js';
import type { ProfileRepository } from '../db/profile.repository.js';
import type { SupportedLocale } from '../schemas/cms.schemas.js';

const VALID_HOSTNAME_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/;
const LOOPBACK_HOST_REGEX = /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i;
const LOCALE_PRIORITY: readonly SupportedLocale[] = ['en', 'pt-BR', 'fr-CA'];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isValidHostHeader(candidate: string): boolean {
  const colonIdx = candidate.lastIndexOf(':');
  let hostname = candidate;
  if (colonIdx !== -1) {
    hostname = candidate.slice(0, colonIdx);
    const portStr = candidate.slice(colonIdx + 1);
    if (!/^\d{1,5}$/.test(portStr)) {
      return false;
    }
    const port = Number.parseInt(portStr, 10);
    if (port < 1 || port > 65535) {
      return false;
    }
  }
  return hostname.length <= 253 && VALID_HOSTNAME_REGEX.test(hostname);
}

function resolveOrigin(request: FastifyRequest): string {
  const rawHost = (request.host ?? '').trim();
  const host = isValidHostHeader(rawHost) ? rawHost : 'localhost:3000';
  const isLocal = LOOPBACK_HOST_REGEX.test(host);
  return `${isLocal ? 'http' : 'https'}://${host}`;
}

function safeDecodeSegment(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

function normalizePath(rawPath: string | undefined): string {
  const trimmed = (rawPath ?? '/').trim();
  const withoutQuery = trimmed.split(/[?#]/)[0] || '/';
  const withLeadingSlash = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  return withLeadingSlash.replace(/\/+$/, '') || '/';
}

function pickLocalizedValue(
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

function pickPostTranslation(post: PostDto): { title: string; summary: string } | null {
  for (const loc of LOCALE_PRIORITY) {
    const tr = post.translations[loc];
    if (tr?.title?.trim()) {
      return { title: tr.title.trim(), summary: (tr.summary ?? '').trim() };
    }
  }
  return null;
}

function pickProjectTranslation(project: ProjectDto): { title: string; summary: string } | null {
  for (const loc of LOCALE_PRIORITY) {
    const tr = project.translations[loc];
    if (tr?.title?.trim()) {
      return { title: tr.title.trim(), summary: (tr.summary ?? '').trim() };
    }
  }
  return null;
}

interface MetaPageData {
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

function buildNotFoundMeta(siteName: string, description: string): MetaPageData {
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

function renderMetaHtml(data: MetaPageData): string {
  const title = escapeHtml(data.title);
  const description = escapeHtml(data.description);
  const siteName = escapeHtml(data.siteName);
  const canonicalMeta =
    !data.noindex && data.canonicalUrl
      ? `\n  <link rel="canonical" href="${escapeHtml(data.canonicalUrl)}" />`
      : '';
  const ogUrlMeta =
    !data.noindex && data.canonicalUrl
      ? `\n  <meta property="og:url" content="${escapeHtml(data.canonicalUrl)}" />`
      : '';
  const imageMeta = data.imageUrl
    ? `\n  <meta property="og:image" content="${escapeHtml(data.imageUrl)}" />\n  <meta name="twitter:image" content="${escapeHtml(data.imageUrl)}" />`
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

export function registerSeoRoutes(
  app: FastifyInstance,
  deps: {
    postsRepo: PostsRepository;
    projectsRepo: ProjectsRepository;
    profileRepo: ProfileRepository;
  },
): void {
  app.get('/api/seo/robots.txt', async (request, reply) => {
    const origin = resolveOrigin(request);
    reply
      .header('Content-Type', 'text/plain; charset=utf-8')
      .header('Cache-Control', 'public, max-age=3600');
    return `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${origin}/sitemap.xml\n`;
  });

  app.get('/api/seo/sitemap.xml', async (request, reply) => {
    const origin = resolveOrigin(request);
    const posts = deps.postsRepo.listPublished();
    const projects = deps.projectsRepo.listPublished();

    const entries: Array<{ loc: string; lastmod?: string }> = [
      { loc: `${origin}/` },
      { loc: `${origin}/projects` },
      { loc: `${origin}/about` },
      ...posts.map((post) => ({
        loc: `${origin}/posts/${encodeURIComponent(post.slug)}`,
        lastmod: (post.updatedAt || post.publishedAt).slice(0, 10),
      })),
      ...projects.map((project) => ({
        loc: `${origin}/projects/${encodeURIComponent(project.slug)}`,
        lastmod: project.updatedAt.slice(0, 10),
      })),
    ];

    const urlNodes = entries
      .map((entry) => {
        const lastmod = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
        return `  <url><loc>${escapeXml(entry.loc)}</loc>${lastmod}</url>`;
      })
      .join('\n');

    reply
      .header('Content-Type', 'application/xml; charset=utf-8')
      .header('Cache-Control', 'public, max-age=300');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes}\n</urlset>\n`;
  });

  app.get<{ Querystring: { path?: unknown } }>('/api/seo/meta', async (request, reply) => {
    const rawPath = request.query?.path;
    if (rawPath !== undefined && typeof rawPath !== 'string') {
      return reply.code(400).send({ error: 'Invalid path parameter' });
    }

    const origin = resolveOrigin(request);
    const path = normalizePath(rawPath);
    const profile = deps.profileRepo.get();
    const displayName = profile.displayName.trim();
    const siteName = displayName || 'Dev Log';
    const defaultTitle = displayName ? `${displayName} · Dev Log` : 'Dev Log';
    const defaultDescription =
      pickLocalizedValue(profile.role) ||
      'Minimal developer landing page sharing software engineering notes and technical projects.';
    const defaultImage = profile.avatarUrl;

    let pageData: MetaPageData;

    if (path === '/') {
      pageData = {
        statusCode: 200,
        title: defaultTitle,
        description: defaultDescription,
        canonicalUrl: `${origin}/`,
        ogType: 'website',
        siteName,
        imageUrl: defaultImage,
        twitterCard: 'summary',
      };
    } else if (path === '/about') {
      const bio = pickLocalizedValue(profile.bio) || defaultDescription;
      pageData = {
        statusCode: 200,
        title: `About · ${siteName}`,
        description: bio.slice(0, 200),
        canonicalUrl: `${origin}/about`,
        ogType: 'profile',
        siteName,
        imageUrl: defaultImage,
        twitterCard: 'summary',
      };
    } else if (path === '/projects') {
      pageData = {
        statusCode: 200,
        title: `Projects · ${siteName}`,
        description: 'Selected software systems, tools, and technical case studies.',
        canonicalUrl: `${origin}/projects`,
        ogType: 'website',
        siteName,
        imageUrl: defaultImage,
        twitterCard: 'summary',
      };
    } else if (path.startsWith('/posts/')) {
      const slug = safeDecodeSegment(path.slice('/posts/'.length));
      const post = slug ? deps.postsRepo.getPublishedBySlug(slug) : null;
      const tr = post ? pickPostTranslation(post) : null;
      pageData =
        post && tr
          ? {
              statusCode: 200,
              title: `${tr.title} · ${siteName}`,
              description: tr.summary || defaultDescription,
              canonicalUrl: `${origin}/posts/${encodeURIComponent(post.slug)}`,
              ogType: 'article',
              siteName,
              imageUrl: defaultImage,
              twitterCard: 'summary',
            }
          : buildNotFoundMeta(siteName, defaultDescription);
    } else if (path.startsWith('/projects/')) {
      const slug = safeDecodeSegment(path.slice('/projects/'.length));
      const project = slug ? deps.projectsRepo.getPublishedBySlug(slug) : null;
      const tr = project ? pickProjectTranslation(project) : null;
      pageData =
        project && tr
          ? {
              statusCode: 200,
              title: `${tr.title} · ${siteName}`,
              description: tr.summary || defaultDescription,
              canonicalUrl: `${origin}/projects/${encodeURIComponent(project.slug)}`,
              ogType: 'article',
              siteName,
              imageUrl: project.coverImageUrl || defaultImage,
              twitterCard: project.coverImageUrl ? 'summary_large_image' : 'summary',
            }
          : buildNotFoundMeta(siteName, defaultDescription);
    } else {
      pageData = buildNotFoundMeta(siteName, defaultDescription);
    }

    reply
      .code(pageData.statusCode)
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Cache-Control', 'public, max-age=300');
    return renderMetaHtml(pageData);
  });
}
