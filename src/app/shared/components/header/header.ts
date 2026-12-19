import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from '../../../core/services/i18n.service';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeMode, ThemeService } from '../../../core/services/theme.service';
import { SupportedLocale } from '../../../core/models/locale.model';

export interface LocaleOption {
  locale: SupportedLocale;
  label: string;
}

const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { locale: 'pt-BR', label: 'PT' },
  { locale: 'fr-CA', label: 'FR' },
  { locale: 'en', label: 'EN' },
];

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
  host: {
    '(document:keydown.escape)': 'closeMobileMenu()',
  },
})
export class HeaderComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly auth = inject(AuthService);
  protected readonly themeService = inject(ThemeService);
  private readonly runtimeConfig = inject(RuntimeConfigService);

  protected readonly localeOptions = LOCALE_OPTIONS;
  protected readonly mobileMenuOpen = signal(false);

  protected readonly brandName = computed(
    () => this.runtimeConfig.config().displayName.trim() || 'dev.log',
  );

  protected toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  protected selectLocale(locale: SupportedLocale): void {
    this.i18n.setLocale(locale);
  }

  protected selectTheme(mode: ThemeMode): void {
    this.themeService.setTheme(mode);
  }

  protected themeLabel(mode: ThemeMode): string {
    const t = this.i18n.t();
    switch (mode) {
      case 'system':
        return t.themeSystem;
      case 'dark':
        return t.themeDark;
      case 'light':
        return t.themeLight;
    }
  }
}
