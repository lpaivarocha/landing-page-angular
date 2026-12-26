import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RuntimeConfigService } from './runtime-config.service';

describe('RuntimeConfigService (AC-03, AC-05)', () => {
  let service: RuntimeConfigService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RuntimeConfigService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads and sanitizes valid profile config from /api/profile', async () => {
    const loadPromise = service.load();

    const req = httpMock.expectOne('/api/profile');
    expect(req.request.method).toBe('GET');
    req.flush({
      displayName: '  Dev User  ',
      avatarUrl: 'https://github.com/example.png',
      role: { 'fr-CA': 'Dev IA' },
      bio: { 'fr-CA': 'Bio FR' },
      socialLinks: {
        linkedin: 'https://www.linkedin.com/in/example',
        github: 'javascript:alert(1)',
      },
    });

    await loadPromise;

    expect(service.config().displayName).toBe('Dev User');
    expect(service.config().avatarUrl).toBe('https://github.com/example.png');
    expect(service.config().socialLinks.linkedin).toBe('https://www.linkedin.com/in/example');
    expect(service.config().socialLinks.github).toBeUndefined();
  });

  it('discards unsafe and non-HTTPS avatarUrl protocols', async () => {
    const loadPromise = service.load();

    const req = httpMock.expectOne('/api/profile');
    req.flush({
      displayName: 'Dev User',
      avatarUrl: 'javascript:alert(1)',
      role: {},
      bio: {},
      socialLinks: {},
    });

    await loadPromise;
    expect(service.config().avatarUrl).toBeUndefined();

    const httpAvatarPromise = service.load();
    httpMock.expectOne('/api/profile').flush({
      displayName: 'Dev User',
      avatarUrl: 'http://example.com/avatar.png',
      role: {},
      bio: {},
      socialLinks: {},
    });
    await httpAvatarPromise;
    expect(service.config().avatarUrl).toBeUndefined();
  });

  it('falls back safely to empty config when /api/profile is unavailable (503)', async () => {
    const loadPromise = service.load();

    const req = httpMock.expectOne('/api/profile');
    req.flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });

    await loadPromise;

    expect(service.config().displayName).toBe('');
    expect(service.config().socialLinks).toEqual({});
  });

  it('preserves valid HTTPS Umami analytics config and discards non-HTTPS or incomplete analytics', async () => {
    const p1 = service.load();
    httpMock.expectOne('/api/profile').flush({
      displayName: 'Dev',
      role: {},
      bio: {},
      socialLinks: {},
      analytics: {
        websiteId: '00000000-0000-0000-0000-000000000000',
        scriptUrl: 'https://analytics.example.com/script.js',
      },
    });
    await p1;
    expect(service.config().analytics).toEqual({
      websiteId: '00000000-0000-0000-0000-000000000000',
      scriptUrl: 'https://analytics.example.com/script.js',
    });

    const p2 = service.load();
    httpMock.expectOne('/api/profile').flush({
      displayName: 'Dev',
      role: {},
      bio: {},
      socialLinks: {},
      analytics: {
        websiteId: '00000000-0000-0000-0000-000000000000',
        scriptUrl: 'http://analytics.example.com/script.js',
      },
    });
    await p2;
    expect(service.config().analytics).toBeUndefined();
  });

  it('refresh() returns true on success and false while preserving previous state on failure', async () => {
    const okPromise = service.refresh();
    httpMock.expectOne('/api/profile').flush({
      displayName: 'Saved Name',
      role: {},
      bio: {},
      socialLinks: {},
    });
    expect(await okPromise).toBe(true);
    expect(service.config().displayName).toBe('Saved Name');

    const failPromise = service.refresh();
    httpMock
      .expectOne('/api/profile')
      .flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });
    expect(await failPromise).toBe(false);
    expect(service.config().displayName).toBe('Saved Name');
  });
});
