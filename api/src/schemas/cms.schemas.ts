import { z } from 'zod';

export const SUPPORTED_LOCALES = ['fr-CA', 'pt-BR', 'en'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export type PostStatus = 'draft' | 'published';
export const PROJECT_LIFECYCLE_STATUSES = [
  'production',
  'open-source',
  'in-progress',
  'archived',
] as const;
export type ProjectLifecycleStatus = (typeof PROJECT_LIFECYCLE_STATUSES)[number];

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .transform((val) => (val === undefined || val === '' ? undefined : val))
  .refine((val) => val === undefined || isSafeHttpUrl(val), {
    message: 'URL must use http:// or https:// protocol',
  });

const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .transform((val) => (val === undefined || val === '' ? undefined : val))
  .refine((val) => val === undefined || isHttpsUrl(val), {
    message: 'URL must use https:// protocol',
  });

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

export const verifyTwoFactorSchema = z.object({
  challengeToken: z.string().trim().min(1).max(2048),
  code: z.string().trim().regex(/^\d{6}$/, { message: 'Code must be a 6-digit number' }),
});

export const localizedPostContentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(500).default(''),
  content: z.string().trim().min(1).max(100_000),
});

export const postUpsertSchema = z
  .object({
    slug: z.string().trim().min(1).max(120).regex(SLUG_REGEX, {
      message: 'Slug must contain only lowercase letters, numbers, and hyphens',
    }),
    status: z.enum(['draft', 'published']),
    publishedAt: z.string().trim().regex(DATE_REGEX, {
      message: 'publishedAt must be YYYY-MM-DD',
    }),
    tags: z
      .array(z.string().trim().min(1).max(40))
      .max(12)
      .default([])
      .transform((items) => Array.from(new Set(items))),
    translations: z.object({
      'fr-CA': localizedPostContentSchema.optional(),
      'pt-BR': localizedPostContentSchema.optional(),
      en: localizedPostContentSchema.optional(),
    }),
  })
  .refine(
    (data) =>
      Boolean(data.translations['fr-CA']) ||
      Boolean(data.translations['pt-BR']) ||
      Boolean(data.translations.en),
    {
      message: 'At least one locale translation with title and content is required',
      path: ['translations'],
    },
  );

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().max(120).default(''),
  avatarUrl: optionalHttpsUrlSchema,
  role: z
    .object({
      'fr-CA': z.string().trim().max(200).optional(),
      'pt-BR': z.string().trim().max(200).optional(),
      en: z.string().trim().max(200).optional(),
    })
    .default({}),
  bio: z
    .object({
      'fr-CA': z.string().trim().max(2000).optional(),
      'pt-BR': z.string().trim().max(2000).optional(),
      en: z.string().trim().max(2000).optional(),
    })
    .default({}),
  socialLinks: z
    .object({
      linkedin: optionalSafeUrlSchema,
      github: optionalSafeUrlSchema,
    })
    .default({ linkedin: undefined, github: undefined }),
});

export const projectHighlightSchema = z.object({
  label: z.string().trim().min(1).max(40),
  value: z.string().trim().min(1).max(60),
});

export const localizedProjectContentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(500).default(''),
  content: z.string().trim().min(1).max(100_000),
  highlights: z.array(projectHighlightSchema).max(4).default([]),
});

export const projectUpsertSchema = z
  .object({
    slug: z.string().trim().min(1).max(120).regex(SLUG_REGEX, {
      message: 'Slug must contain only lowercase letters, numbers, and hyphens',
    }),
    status: z.enum(['draft', 'published']),
    projectStatus: z.enum(PROJECT_LIFECYCLE_STATUSES),
    year: z.number().int().min(2000).max(2100),
    sortOrder: z.number().int().min(-9999).max(9999).default(0),
    repoUrl: optionalHttpsUrlSchema,
    demoUrl: optionalHttpsUrlSchema,
    coverImageUrl: optionalHttpsUrlSchema,
    techStack: z
      .array(z.string().trim().min(1).max(32))
      .max(10)
      .default([])
      .transform((items) => Array.from(new Set(items))),
    translations: z.object({
      'fr-CA': localizedProjectContentSchema.optional(),
      'pt-BR': localizedProjectContentSchema.optional(),
      en: localizedProjectContentSchema.optional(),
    }),
  })
  .refine(
    (data) =>
      Boolean(data.translations['fr-CA']) ||
      Boolean(data.translations['pt-BR']) ||
      Boolean(data.translations.en),
    {
      message: 'At least one locale translation with title and content is required',
      path: ['translations'],
    },
  );

export type PostUpsertInput = z.infer<typeof postUpsertSchema>;
export type ProjectHighlightInput = z.infer<typeof projectHighlightSchema>;
export type ProjectUpsertInput = z.infer<typeof projectUpsertSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
