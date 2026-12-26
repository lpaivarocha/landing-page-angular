import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { ApiProjectProvider } from './api-project.provider';
import { ProjectRecord } from '../models/project.model';

describe('ApiProjectProvider', () => {
  let provider: ApiProjectProvider;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    provider = TestBed.inject(ApiProjectProvider);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('fetches published projects from /api/projects and handles non-array payloads safely', async () => {
    const mockProjects: ProjectRecord[] = [
      {
        slug: 'alpha',
        projectStatus: 'production',
        year: 2026,
        sortOrder: 1,
        techStack: ['Angular'],
        translations: { en: { title: 'Alpha', summary: 'S', content: 'C', highlights: [] } },
      },
    ];

    const p1 = firstValueFrom(provider.listProjects());
    const req1 = httpMock.expectOne('/api/projects');
    expect(req1.request.method).toBe('GET');
    req1.flush(mockProjects);
    expect(await p1).toEqual(mockProjects);

    const p2 = firstValueFrom(provider.listProjects());
    httpMock.expectOne('/api/projects').flush({ invalid: true });
    expect(await p2).toEqual([]);
  });

  it('propagates HTTP errors from listProjects instead of swallowing them', async () => {
    const promise = firstValueFrom(provider.listProjects());
    httpMock
      .expectOne('/api/projects')
      .flush({ error: 'Database unavailable' }, { status: 503, statusText: 'Service Unavailable' });

    await expect(promise).rejects.toMatchObject({ status: 503 });
  });

  it('fetches a single project on 200 OK, short-circuits empty slug, encodes slug, and returns null on 404', async () => {
    expect(await firstValueFrom(provider.getProjectBySlug('   '))).toBeNull();
    httpMock.expectNone('/api/projects/');

    const foundProject: ProjectRecord = {
      slug: 'alpha',
      projectStatus: 'production',
      year: 2026,
      sortOrder: 1,
      techStack: ['Angular'],
      translations: { en: { title: 'Alpha', summary: 'S', content: 'C', highlights: [] } },
    };
    const foundPromise = firstValueFrom(provider.getProjectBySlug('alpha'));
    const foundReq = httpMock.expectOne('/api/projects/alpha');
    expect(foundReq.request.method).toBe('GET');
    foundReq.flush(foundProject);
    expect(await foundPromise).toEqual(foundProject);

    const promise = firstValueFrom(provider.getProjectBySlug('my project/v1'));
    const req = httpMock.expectOne('/api/projects/my%20project%2Fv1');
    expect(req.request.method).toBe('GET');
    req.flush({ error: 'Not found' }, { status: 404, statusText: 'Not Found' });

    expect(await promise).toBeNull();
  });

  it('propagates non-404 errors from getProjectBySlug instead of masking them as not found', async () => {
    const promise = firstValueFrom(provider.getProjectBySlug('demo-app'));
    httpMock
      .expectOne('/api/projects/demo-app')
      .flush({ error: 'Internal error' }, { status: 500, statusText: 'Internal Server Error' });

    await expect(promise).rejects.toMatchObject({ status: 500 });
  });
});
