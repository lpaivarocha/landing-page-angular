import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';

describe('I18nService (AC-04)', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('defaults to fr-CA when no locale is stored', () => {
    const service = TestBed.inject(I18nService);
    expect(service.locale()).toBe('fr-CA');
    expect(service.t().navAbout).toBe('À propos');
  });

  it('switches locale, updates UI translations, and persists preference', () => {
    const service = TestBed.inject(I18nService);

    service.setLocale('pt-BR');
    expect(service.locale()).toBe('pt-BR');
    expect(service.t().navAbout).toBe('Sobre mim');
    expect(localStorage.getItem('landing.locale')).toBe('pt-BR');

    service.setLocale('en');
    expect(service.locale()).toBe('en');
    expect(service.t().navAbout).toBe('About');
  });

  it('falls back to fr-CA when stored locale is invalid and syncs document lang', () => {
    localStorage.setItem('landing.locale', 'es-ES');
    const service = TestBed.inject(I18nService);
    expect(service.locale()).toBe('fr-CA');
    expect(document.documentElement.lang).toBe('fr-CA');

    service.setLocale('invalid' as never);
    expect(service.locale()).toBe('fr-CA');
  });

  it('syncs document lang on init when valid locale is stored', () => {
    localStorage.setItem('landing.locale', 'pt-BR');
    const service = TestBed.inject(I18nService);
    expect(service.locale()).toBe('pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
  });

  it('falls back to fr-CA silently when localStorage throws', () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });

    try {
      const service = TestBed.inject(I18nService);
      expect(service.locale()).toBe('fr-CA');
      expect(() => service.setLocale('en')).not.toThrow();
      expect(service.locale()).toBe('en');
    } finally {
      getItemSpy.mockRestore();
      setItemSpy.mockRestore();
    }
  });

  it('resolves localized text with fallback to fr-CA and first available value', () => {
    const service = TestBed.inject(I18nService);
    service.setLocale('en');

    expect(service.resolveLocalizedText({ 'fr-CA': 'Bonjour', 'pt-BR': 'Olá' })).toBe('Bonjour');
    expect(service.resolveLocalizedText({ 'pt-BR': 'Olá' })).toBe('Olá');
    expect(service.resolveLocalizedText({})).toBe('');
  });
});
