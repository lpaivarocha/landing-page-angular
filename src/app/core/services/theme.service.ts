import { Injectable, signal } from '@angular/core';

export const THEME_MODES = ['system', 'dark', 'light'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export const DEFAULT_THEME: ThemeMode = 'system';

const STORAGE_KEY = 'landing.theme';

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'dark' || value === 'light';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly supportedThemes = THEME_MODES;
  private readonly activeTheme = signal<ThemeMode>(this.readStoredTheme());

  readonly theme = this.activeTheme.asReadonly();

  constructor() {
    this.applyTheme(this.activeTheme());
  }

  setTheme(mode: ThemeMode): void {
    const nextTheme = isThemeMode(mode) ? mode : DEFAULT_THEME;
    this.activeTheme.set(nextTheme);
    this.writeStoredTheme(nextTheme);
    this.applyTheme(nextTheme);
  }

  private applyTheme(mode: ThemeMode): void {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.documentElement;
    if (mode === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', mode);
    }
  }

  private readStoredTheme(): ThemeMode {
    try {
      const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
      return isThemeMode(stored) ? stored : DEFAULT_THEME;
    } catch {
      return DEFAULT_THEME;
    }
  }

  private writeStoredTheme(mode: ThemeMode): void {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
}
