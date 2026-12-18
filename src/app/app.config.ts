import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { routes } from './app.routes';
import { RuntimeConfigService } from './core/services/runtime-config.service';
import { CONTENT_PROVIDER } from './core/ports/content-provider.port';
import { ApiContentProvider } from './core/adapters/api-content.provider';
import { PROJECT_PROVIDER } from './core/ports/project-provider.port';
import { ApiProjectProvider } from './core/adapters/api-project.provider';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(),
    {
      provide: CONTENT_PROVIDER,
      useClass: ApiContentProvider,
    },
    {
      provide: PROJECT_PROVIDER,
      useClass: ApiProjectProvider,
    },
    provideAppInitializer(() => inject(RuntimeConfigService).load()),
  ],
};
