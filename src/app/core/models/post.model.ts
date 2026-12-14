import { DEFAULT_LOCALE, SUPPORTED_LOCALES, SupportedLocale } from './locale.model';

export type PostStatus = 'draft' | 'published';

export interface LocalizedPostContent {
  title: string;
  summary: string;
  content?: string;
  paragraphs?: string[];
}

export interface PostRecord {
  id?: number;
  slug: string;
  status?: PostStatus;
  publishedAt: string;
  tags: string[];
  translations: Partial<Record<SupportedLocale, LocalizedPostContent>>;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminPostRecord extends PostRecord {
  id: number;
  status: PostStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedPost {
  slug: string;
  publishedAt: string;
  tags: string[];
  title: string;
  summary: string;
  content: string;
  paragraphs: string[];
  resolvedLocale: SupportedLocale;
}

function extractMarkdownContent(content: LocalizedPostContent): string {
  if (typeof content.content === 'string' && content.content.trim()) {
    return content.content;
  }
  if (Array.isArray(content.paragraphs) && content.paragraphs.length > 0) {
    return content.paragraphs.join('\n\n');
  }
  return '';
}

export function resolvePostForLocale(
  record: PostRecord,
  preferredLocale: SupportedLocale,
): ResolvedPost | null {
  if (!record?.translations) {
    return null;
  }

  const candidates: SupportedLocale[] = [
    preferredLocale,
    DEFAULT_LOCALE,
    ...SUPPORTED_LOCALES,
  ];

  for (const locale of candidates) {
    const content = record.translations[locale];
    if (content && content.title?.trim()) {
      const markdown = extractMarkdownContent(content);
      const paragraphs = Array.isArray(content.paragraphs)
        ? content.paragraphs
        : markdown
          ? markdown.split(/\n{2,}/)
          : [];

      return {
        slug: record.slug,
        publishedAt: record.publishedAt ?? '',
        tags: Array.isArray(record.tags) ? record.tags : [],
        title: content.title,
        summary: content.summary ?? '',
        content: markdown,
        paragraphs,
        resolvedLocale: locale,
      };
    }
  }
  return null;
}
