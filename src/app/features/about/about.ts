import { Component, computed, inject } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { RuntimeConfigService } from '../../core/services/runtime-config.service';
import { renderMarkdownToSafeHtml } from '../../core/utils/markdown.util';

@Component({
  selector: 'app-about',
  standalone: true,
  templateUrl: './about.html',
  styleUrl: './about.css',
})
export class AboutComponent {
  protected readonly i18n = inject(I18nService);
  private readonly runtimeConfig = inject(RuntimeConfigService);

  protected readonly displayName = computed(() => this.runtimeConfig.config().displayName);
  protected readonly avatarUrl = computed(() => this.runtimeConfig.config().avatarUrl);
  protected readonly role = computed(() =>
    this.i18n.resolveLocalizedText(this.runtimeConfig.config().role, this.i18n.t().aboutHeading),
  );
  protected readonly bio = computed(() =>
    this.i18n.resolveLocalizedText(this.runtimeConfig.config().bio, this.i18n.t().aboutDefaultBio),
  );
  protected readonly bioHtml = computed(() => renderMarkdownToSafeHtml(this.bio()));
  protected readonly linkedinUrl = computed(() => this.runtimeConfig.config().socialLinks.linkedin);
  protected readonly githubUrl = computed(() => this.runtimeConfig.config().socialLinks.github);
  protected readonly hasSocialLinks = computed(() =>
    Boolean(this.linkedinUrl() || this.githubUrl()),
  );
}
