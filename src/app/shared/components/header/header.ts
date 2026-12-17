import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from '../../../core/services/i18n.service';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeMode, ThemeService } from '../../../core/services/theme.service';
import { SupportedLocale } from '../../../core/models/locale.model';

export interface LocaleOption {
  locale: SupportedLocale;
  label: string;
  flag: 'br' | 'fr' | 'ca';
}

const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { locale: 'pt-BR', label: 'Português', flag: 'br' },
  { locale: 'fr-CA', label: 'Français', flag: 'fr' },
  { locale: 'en', label: 'English', flag: 'ca' },
];

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, NgTemplateOutlet],
  templateUrl: './header.html',
  styleUrl: './header.css',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class HeaderComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly auth = inject(AuthService);
  protected readonly themeService = inject(ThemeService);
  private readonly runtimeConfig = inject(RuntimeConfigService);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  private readonly localeTrigger = viewChild<ElementRef<HTMLButtonElement>>('localeTrigger');

  protected readonly localeOptions = LOCALE_OPTIONS;
  protected readonly localeMenuOpen = signal(false);

  protected readonly brandName = computed(
    () => this.runtimeConfig.config().displayName.trim() || 'dev.log',
  );

  protected readonly activeLocaleOption = computed<LocaleOption>(() => {
    const current = this.i18n.locale();
    return LOCALE_OPTIONS.find((opt) => opt.locale === current) ?? LOCALE_OPTIONS[1];
  });

  protected toggleLocaleMenu(): void {
    this.localeMenuOpen.update((open) => !open);
  }

  protected onEscape(): void {
    if (!this.localeMenuOpen()) {
      return;
    }
    this.localeMenuOpen.set(false);
    this.localeTrigger()?.nativeElement.focus();
  }

  protected selectLocale(locale: SupportedLocale): void {
    this.i18n.setLocale(locale);
    this.localeMenuOpen.set(false);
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

  protected onDocumentClick(event: Event): void {
    if (!this.localeMenuOpen()) {
      return;
    }
    const target = event.target as Node | null;
    const dropdown = this.elementRef.nativeElement.querySelector('.locale-dropdown');
    if (dropdown && target && !dropdown.contains(target)) {
      this.localeMenuOpen.set(false);
    }
  }
}
