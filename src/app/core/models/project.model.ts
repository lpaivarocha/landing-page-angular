import { DEFAULT_LOCALE, SUPPORTED_LOCALES, SupportedLocale } from './locale.model';
import { PostStatus } from './post.model';

export type ProjectLifecycleStatus = 'production' | 'open-source' | 'in-progress' | 'archived';

export interface ProjectHighlight {
  label: string;
  value: string;
}

export interface LocalizedProjectContent {
  title: string;
  summary: string;
  content: string;
  highlights: ProjectHighlight[];
}

export interface ProjectRecord {
  id?: number;
  slug: string;
  status?: PostStatus;
  projectStatus: ProjectLifecycleStatus;
  year: number;
  sortOrder: number;
  repoUrl?: string;
  demoUrl?: string;
  coverImageUrl?: string;
  techStack: string[];
  translations: Partial<Record<SupportedLocale, LocalizedProjectContent>>;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminProjectRecord extends ProjectRecord {
  id: number;
  status: PostStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedProject {
  slug: string;
  projectStatus: ProjectLifecycleStatus;
  year: number;
  sortOrder: number;
  repoUrl?: string;
  demoUrl?: string;
  coverImageUrl?: string;
  techStack: string[];
  title: string;
  summary: string;
  content: string;
  highlights: ProjectHighlight[];
  resolvedLocale: SupportedLocale;
}

export function resolveProjectForLocale(
  record: ProjectRecord,
  preferredLocale: SupportedLocale,
): ResolvedProject | null {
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
        projectStatus: record.projectStatus,
        year: record.year,
        sortOrder: record.sortOrder ?? 0,
        repoUrl: record.repoUrl,
        demoUrl: record.demoUrl,
        coverImageUrl: record.coverImageUrl,
        techStack: Array.isArray(record.techStack) ? record.techStack : [],
        title: content.title,
        summary: content.summary ?? '',
        content: content.content ?? '',
        highlights: Array.isArray(content.highlights) ? content.highlights : [],
        resolvedLocale: locale,
      };
    }
  }
  return null;
}
