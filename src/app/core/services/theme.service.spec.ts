import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService (AC-02)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to system theme with no data-theme attribute', () => {
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('system');
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
  });

  it('persists theme changes and updates documentElement data-theme attribute', () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme('light');
    expect(service.theme()).toBe('light');
    expect(localStorage.getItem('landing.theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    service.setTheme('dark');
    expect(service.theme()).toBe('dark');
    expect(localStorage.getItem('landing.theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    service.setTheme('system');
    expect(service.theme()).toBe('system');
    expect(localStorage.getItem('landing.theme')).toBe('system');
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
  });

  it('restores previously stored theme on initialization', () => {
    localStorage.setItem('landing.theme', 'light');
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('falls back to system when stored theme value is invalid', () => {
    localStorage.setItem('landing.theme', 'invalid-mode');
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('system');
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
  });
});
