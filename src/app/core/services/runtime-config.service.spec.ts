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
      role: { 'fr-CA': 'Dev IA' },
      bio: { 'fr-CA': 'Bio FR' },
      socialLinks: {
        linkedin: 'https://www.linkedin.com/in/example',
        github: 'javascript:alert(1)',
      },
    });

    await loadPromise;

    expect(service.config().displayName).toBe('Dev User');
    expect(service.config().socialLinks.linkedin).toBe('https://www.linkedin.com/in/example');
    expect(service.config().socialLinks.github).toBeUndefined();
  });

  it('falls back safely to empty config when /api/profile is unavailable (503)', async () => {
    const loadPromise = service.load();

    const req = httpMock.expectOne('/api/profile');
    req.flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });

    await loadPromise;

    expect(service.config().displayName).toBe('');
    expect(service.config().socialLinks).toEqual({});
  });
});
