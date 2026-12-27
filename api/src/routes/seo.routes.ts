import type { FastifyInstance } from 'fastify';
import type { ApiConfig } from '../config.js';
import type { PostsRepository } from '../db/posts.repository.js';
import type { ProjectsRepository } from '../db/projects.repository.js';
import type { ProfileRepository } from '../db/profile.repository.js';
import { resolveOrigin } from '../seo/origin.util.js';
import {
  buildNotFoundMeta,
  normalizePath,
  pickLocalizedValue,
  pickTranslation,
  renderMetaHtml,
  renderSitemapXml,
  safeDecodeSegment,
  sanitizeHttpsImageUrl,
  type MetaPageData,
} from '../seo/meta-builder.js';

export function registerSeoRoutes(
  app: FastifyInstance,
  deps: {
    config: ApiConfig;
    postsRepo: PostsRepository;
    projectsRepo: ProjectsRepository;
    profileRepo: ProfileRepository;
  },
): void {
  app.get('/api/seo/robots.txt', async (request, reply) => {
    const origin = resolveOrigin(request.host, deps.config.publicOrigin);
    reply
      .header('Content-Type', 'text/plain; charset=utf-8')
      .header('Cache-Control', 'public, max-age=3600');
    return `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${origin}/sitemap.xml\n`;
  });

  app.get('/api/seo/sitemap.xml', async (request, reply) => {
    const origin = resolveOrigin(request.host, deps.config.publicOrigin);
    const posts = deps.postsRepo.listPublishedSitemapEntries();
    const projects = deps.projectsRepo.listPublishedSitemapEntries();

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

    reply
      .header('Content-Type', 'application/xml; charset=utf-8')
      .header('Cache-Control', 'public, max-age=300');
    return renderSitemapXml(entries);
  });

  app.get<{ Querystring: { path?: unknown } }>('/api/seo/meta', async (request, reply) => {
    const rawPath = request.query?.path;
    if (rawPath !== undefined && typeof rawPath !== 'string') {
      return reply.code(400).send({ error: 'Invalid path parameter' });
    }

    const origin = resolveOrigin(request.host, deps.config.publicOrigin);
    const path = normalizePath(rawPath);
    const profile = deps.profileRepo.get();
    const displayName = profile.displayName.trim();
    const siteName = displayName || 'Dev Log';
    const defaultTitle = displayName ? `${displayName} · Dev Log` : 'Dev Log';
    const defaultDescription =
      pickLocalizedValue(profile.role) ||
      'Minimal developer landing page sharing software engineering notes and technical projects.';
    const defaultImage = sanitizeHttpsImageUrl(profile.avatarUrl);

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
      const tr = post ? pickTranslation(post.translations) : null;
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
      const tr = project ? pickTranslation(project.translations) : null;
      const projectCover = sanitizeHttpsImageUrl(project?.coverImageUrl);
      pageData =
        project && tr
          ? {
              statusCode: 200,
              title: `${tr.title} · ${siteName}`,
              description: tr.summary || defaultDescription,
              canonicalUrl: `${origin}/projects/${encodeURIComponent(project.slug)}`,
              ogType: 'article',
              siteName,
              imageUrl: projectCover || defaultImage,
              twitterCard: projectCover ? 'summary_large_image' : 'summary',
            }
          : buildNotFoundMeta(siteName, defaultDescription);
    } else {
      pageData = buildNotFoundMeta(siteName, defaultDescription);
    }

    reply
      .code(pageData.statusCode)
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Cache-Control', pageData.statusCode === 404 ? 'no-cache' : 'public, max-age=300');
    return renderMetaHtml(pageData);
  });
}
