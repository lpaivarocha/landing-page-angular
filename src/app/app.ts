import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './shared/components/header/header';
import { RuntimeConfigService } from './core/services/runtime-config.service';
import { AuthService } from './core/services/auth.service';
import { ThemeService } from './core/services/theme.service';

const BASE_PAGE_TITLE = 'Dev Log';

function isValidHttpsScriptUrl(raw: string): boolean {
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly runtimeConfig = inject(RuntimeConfigService);
  private readonly titleService = inject(Title);
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);

  protected readonly currentYear = new Date().getFullYear();
  protected readonly footerDisplayName = computed(
    () => this.runtimeConfig.config().displayName || 'dev.log',
  );

  constructor() {
    inject(ThemeService);

    effect(() => {
      const displayName = this.runtimeConfig.config().displayName.trim();
      this.titleService.setTitle(
        displayName ? `${displayName} · ${BASE_PAGE_TITLE}` : BASE_PAGE_TITLE,
      );
    });

    effect(() => {
      const analytics = this.runtimeConfig.config().analytics;
      const websiteId = analytics?.websiteId?.trim() ?? '';
      const scriptUrl = analytics?.scriptUrl?.trim() ?? '';
      if (!websiteId || !scriptUrl || !isValidHttpsScriptUrl(scriptUrl)) {
        return;
      }
      if (this.document.head.querySelector('script[data-umami-loader="true"]')) {
        return;
      }
      const script = this.document.createElement('script');
      script.defer = true;
      script.src = scriptUrl;
      script.setAttribute('data-website-id', websiteId);
      script.setAttribute('data-umami-loader', 'true');
      this.document.head.appendChild(script);
    });

    void this.auth.checkSession();
  }
}
