import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../../core/services/i18n.service';
import { SUPPORTED_LOCALES, SupportedLocale } from '../../../core/models/locale.model';
import { ProfileConfig } from '../../../core/models/profile-config.model';

@Component({
  selector: 'app-admin-profile-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-profile-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminProfileFormComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly i18n = inject(I18nService);
  protected readonly locales = SUPPORTED_LOCALES;

  readonly profile = input.required<ProfileConfig>();
  readonly saving = input(false);
  readonly save = output<ProfileConfig>();

  protected displayName = '';
  protected avatarUrl = '';
  protected linkedin = '';
  protected github = '';
  protected role: Record<SupportedLocale, string> = {
    'fr-CA': '',
    'pt-BR': '',
    en: '',
  };
  protected bio: Record<SupportedLocale, string> = {
    'fr-CA': '',
    'pt-BR': '',
    en: '',
  };

  constructor() {
    effect(() => {
      const cfg = this.profile();
      this.displayName = cfg.displayName;
      this.avatarUrl = cfg.avatarUrl ?? '';
      this.linkedin = cfg.socialLinks.linkedin ?? '';
      this.github = cfg.socialLinks.github ?? '';
      for (const loc of SUPPORTED_LOCALES) {
        this.role[loc] = cfg.role[loc] ?? '';
        this.bio[loc] = cfg.bio[loc] ?? '';
      }
      this.cdr.markForCheck();
    });
  }

  protected submit(): void {
    this.save.emit({
      displayName: this.displayName.trim(),
      avatarUrl: this.avatarUrl.trim() || undefined,
      role: {
        'fr-CA': this.role['fr-CA'].trim(),
        'pt-BR': this.role['pt-BR'].trim(),
        en: this.role.en.trim(),
      },
      bio: {
        'fr-CA': this.bio['fr-CA'].trim(),
        'pt-BR': this.bio['pt-BR'].trim(),
        en: this.bio.en.trim(),
      },
      socialLinks: {
        linkedin: this.linkedin.trim() || undefined,
        github: this.github.trim() || undefined,
      },
    });
  }
}
