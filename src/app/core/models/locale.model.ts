export type SupportedLocale = 'fr-CA' | 'pt-BR' | 'en';

export const DEFAULT_LOCALE: SupportedLocale = 'en';

export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['fr-CA', 'pt-BR', 'en'] as const;

export type LocalizedText = Partial<Record<SupportedLocale, string>>;

export function isSupportedLocale(value: unknown): value is SupportedLocale {
  return typeof value === 'string' && SUPPORTED_LOCALES.includes(value as SupportedLocale);
}

export function matchSupportedLocale(tag: string | undefined): SupportedLocale | null {
  if (!tag) {
    return null;
  }
  const normalized = tag.trim().toLowerCase();
  if (normalized === 'pt' || normalized.startsWith('pt-')) {
    return 'pt-BR';
  }
  if (normalized === 'fr' || normalized.startsWith('fr-')) {
    return 'fr-CA';
  }
  if (normalized === 'en' || normalized.startsWith('en-')) {
    return 'en';
  }
  return null;
}

export function detectBrowserLocale(languages?: readonly string[]): SupportedLocale {
  const candidates =
    languages ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : []);

  for (const tag of candidates) {
    const matched = matchSupportedLocale(tag);
    if (matched) {
      return matched;
    }
  }
  return DEFAULT_LOCALE;
}
