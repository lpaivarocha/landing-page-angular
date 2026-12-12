import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from '../../../core/services/i18n.service';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { SupportedLocale } from '../../../core/models/locale.model';

const LOCALE_LABELS: Record<SupportedLocale, string> = {
  'fr-CA': 'FR-CA',
  'pt-BR': 'PT-BR',
  en: 'EN',
};

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class HeaderComponent {
  protected readonly i18n = inject(I18nService);
  private readonly runtimeConfig = inject(RuntimeConfigService);

  protected readonly brandName = computed(
    () => this.runtimeConfig.config().displayName || 'dev.log',
  );

  protected localeLabel(locale: SupportedLocale): string {
    return LOCALE_LABELS[locale];
  }

  protected selectLocale(locale: SupportedLocale): void {
    this.i18n.setLocale(locale);
  }
}
