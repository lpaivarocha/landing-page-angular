import { DEFAULT_LOCALE, SUPPORTED_LOCALES, SupportedLocale } from './locale.model';

export type PostStatus = 'draft' | 'published';

export interface LocalizedPostContent {
  title: string;
  summary: string;
  content: string;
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
  resolvedLocale: SupportedLocale;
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
      const markdown = typeof content.content === 'string' ? content.content.trim() : '';

      return {
        slug: record.slug,
        publishedAt: record.publishedAt ?? '',
        tags: Array.isArray(record.tags) ? record.tags : [],
        title: content.title,
        summary: content.summary ?? '',
        content: markdown,
        resolvedLocale: locale,
      };
    }
  }
  return null;
}
