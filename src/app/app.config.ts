import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { routes } from './app.routes';
import { RuntimeConfigService } from './core/services/runtime-config.service';
import { CONTENT_PROVIDER } from './core/ports/content-provider.port';
import { StaticJsonContentProvider } from './core/adapters/static-json-content.provider';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(),
    {
      provide: CONTENT_PROVIDER,
      useClass: StaticJsonContentProvider,
    },
    provideAppInitializer(() => inject(RuntimeConfigService).load()),
  ],
};
