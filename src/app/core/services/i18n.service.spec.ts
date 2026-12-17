import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';
import { detectBrowserLocale } from '../models/locale.model';

describe('I18nService (AC-04)', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('detects browser locale for PT, FR, EN and falls back to EN for unsupported languages', () => {
    expect(detectBrowserLocale(['pt-BR', 'en-US'])).toBe('pt-BR');
    expect(detectBrowserLocale(['pt-PT'])).toBe('pt-BR');
    expect(detectBrowserLocale(['fr-CA'])).toBe('fr-CA');
    expect(detectBrowserLocale(['fr-FR'])).toBe('fr-CA');
    expect(detectBrowserLocale(['en-CA'])).toBe('en');
    expect(detectBrowserLocale(['es-ES', 'fr-FR'])).toBe('fr-CA');
    expect(detectBrowserLocale(['es-ES', 'de-DE'])).toBe('en');
    expect(detectBrowserLocale([])).toBe('en');
  });

  it('initializes from browser language when no locale is stored, falling back to en', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-ES']);
    const service = TestBed.inject(I18nService);
    expect(service.locale()).toBe('en');
    expect(service.t().navAbout).toBe('About');
  });

  it('initializes to pt-BR when browser prefers Portuguese and no locale is stored', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR', 'en-US']);
    const service = TestBed.inject(I18nService);
    expect(service.locale()).toBe('pt-BR');
    expect(service.t().navAbout).toBe('Sobre mim');
  });

  it('switches locale, updates UI translations, and persists preference', () => {
    const service = TestBed.inject(I18nService);

    service.setLocale('pt-BR');
    expect(service.locale()).toBe('pt-BR');
    expect(service.t().navAbout).toBe('Sobre mim');
    expect(localStorage.getItem('landing.locale')).toBe('pt-BR');

    service.setLocale('fr-CA');
    expect(service.locale()).toBe('fr-CA');
    expect(service.t().navAbout).toBe('À propos');
  });

  it('falls back to browser/en when stored locale is invalid and syncs document lang', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-DE']);
    localStorage.setItem('landing.locale', 'es-ES');
    const service = TestBed.inject(I18nService);
    expect(service.locale()).toBe('en');
    expect(document.documentElement.lang).toBe('en');

    service.setLocale('invalid' as never);
    expect(service.locale()).toBe('en');
  });

  it('syncs document lang on init when valid locale is stored (overrides browser language)', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    localStorage.setItem('landing.locale', 'pt-BR');
    const service = TestBed.inject(I18nService);
    expect(service.locale()).toBe('pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
  });

  it('falls back to detected/en silently when localStorage throws', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ja-JP']);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });

    const service = TestBed.inject(I18nService);
    expect(service.locale()).toBe('en');
    expect(() => service.setLocale('fr-CA')).not.toThrow();
    expect(service.locale()).toBe('fr-CA');
  });

  it('resolves localized text with fallback to en and first available value', () => {
    const service = TestBed.inject(I18nService);
    service.setLocale('fr-CA');

    expect(service.resolveLocalizedText({ en: 'Hello', 'pt-BR': 'Olá' })).toBe('Hello');
    expect(service.resolveLocalizedText({ 'pt-BR': 'Olá' })).toBe('Olá');
    expect(service.resolveLocalizedText({})).toBe('');
  });
});
