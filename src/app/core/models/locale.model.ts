export type SupportedLocale = 'fr-CA' | 'pt-BR' | 'en';

export const DEFAULT_LOCALE: SupportedLocale = 'fr-CA';

export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['fr-CA', 'pt-BR', 'en'] as const;

export type LocalizedText = Partial<Record<SupportedLocale, string>>;

export function isSupportedLocale(value: unknown): value is SupportedLocale {
  return typeof value === 'string' && SUPPORTED_LOCALES.includes(value as SupportedLocale);
}
