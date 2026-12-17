import { Injectable, computed, signal } from '@angular/core';
import {
  DEFAULT_LOCALE,
  LocalizedText,
  SUPPORTED_LOCALES,
  SupportedLocale,
  detectBrowserLocale,
  isSupportedLocale,
} from '../models/locale.model';
import { UI_TRANSLATIONS, UiTranslations } from '../i18n/translations';

const STORAGE_KEY = 'landing.locale';

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly supportedLocales = SUPPORTED_LOCALES;
  private readonly activeLocale = signal<SupportedLocale>(this.readStoredLocale());

  readonly locale = this.activeLocale.asReadonly();
  readonly t = computed<UiTranslations>(() => UI_TRANSLATIONS[this.activeLocale()]);

  constructor() {
    this.syncDocumentLang(this.activeLocale());
  }

  setLocale(locale: SupportedLocale): void {
    const nextLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
    this.activeLocale.set(nextLocale);
    this.writeStoredLocale(nextLocale);
    this.syncDocumentLang(nextLocale);
  }

  private syncDocumentLang(locale: SupportedLocale): void {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }

  resolveLocalizedText(text: LocalizedText | undefined, fallback = ''): string {
    if (!text) {
      return fallback;
    }
    const current = text[this.activeLocale()]?.trim();
    if (current) {
      return current;
    }
    const defaultVal = text[DEFAULT_LOCALE]?.trim();
    if (defaultVal) {
      return defaultVal;
    }
    for (const loc of SUPPORTED_LOCALES) {
      const candidate = text[loc]?.trim();
      if (candidate) {
        return candidate;
      }
    }
    return fallback;
  }

  private readStoredLocale(): SupportedLocale {
    try {
      const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
      return isSupportedLocale(stored) ? stored : detectBrowserLocale();
    } catch {
      return detectBrowserLocale();
    }
  }

  private writeStoredLocale(locale: SupportedLocale): void {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
}
