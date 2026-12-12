import { DEFAULT_LOCALE, SUPPORTED_LOCALES, SupportedLocale } from './locale.model';

export interface LocalizedPostContent {
  title: string;
  summary: string;
  paragraphs: string[];
}

export interface PostRecord {
  slug: string;
  publishedAt: string;
  tags: string[];
  translations: Partial<Record<SupportedLocale, LocalizedPostContent>>;
}

export interface ResolvedPost {
  slug: string;
  publishedAt: string;
  tags: string[];
  title: string;
  summary: string;
  paragraphs: string[];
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
      return {
        slug: record.slug,
        publishedAt: record.publishedAt ?? '',
        tags: Array.isArray(record.tags) ? record.tags : [],
        title: content.title,
        summary: content.summary ?? '',
        paragraphs: Array.isArray(content.paragraphs) ? content.paragraphs : [],
        resolvedLocale: locale,
      };
    }
  }
  return null;
}
