import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { StaticJsonContentProvider } from './static-json-content.provider';
import { PostRecord, resolvePostForLocale } from '../models/post.model';

describe('StaticJsonContentProvider (AC-01, AC-02, AC-04)', () => {
  let provider: StaticJsonContentProvider;
  let httpMock: HttpTestingController;

  const samplePosts: PostRecord[] = [
    {
      slug: 'older-post',
      publishedAt: '2026-10-01',
      tags: ['ai'],
      translations: {
        'fr-CA': { title: 'Ancien', summary: 'Resume', paragraphs: ['P1'] },
      },
    },
    {
      slug: 'newer-post',
      publishedAt: '2026-12-10',
      tags: ['ai', 'sdd'],
      translations: {
        'fr-CA': { title: 'Recent', summary: 'Resume', paragraphs: ['P1'] },
        en: { title: 'Recent EN', summary: 'Summary', paragraphs: ['P1 EN'] },
      },
    },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), StaticJsonContentProvider],
    });
    provider = TestBed.inject(StaticJsonContentProvider);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('returns posts sorted by publishedAt descending', async () => {
    const promise = firstValueFrom(provider.listPosts());

    const req = httpMock.expectOne('/content/posts.json');
    req.flush(samplePosts);

    const posts = await promise;
    expect(posts.map((p) => p.slug)).toEqual(['newer-post', 'older-post']);
  });

  it('returns matching post by slug or null when missing', async () => {
    const foundPromise = firstValueFrom(provider.getPostBySlug('newer-post'));
    httpMock.expectOne('/content/posts.json').flush(samplePosts);
    const found = await foundPromise;
    expect(found?.slug).toBe('newer-post');

    const missingPromise = firstValueFrom(provider.getPostBySlug('unknown-slug'));
    const missing = await missingPromise;
    expect(missing).toBeNull();
  });

  it('returns empty array gracefully when HTTP request fails', async () => {
    const promise = firstValueFrom(provider.listPosts());
    httpMock
      .expectOne('/content/posts.json')
      .flush('Server Error', { status: 500, statusText: 'Server Error' });
    const posts = await promise;
    expect(posts).toEqual([]);
  });

  it('resolves post translation with fallback to fr-CA or first available locale', () => {
    const resolved = resolvePostForLocale(samplePosts[0], 'en');
    expect(resolved?.title).toBe('Ancien');
    expect(resolved?.resolvedLocale).toBe('fr-CA');

    const resolvedEn = resolvePostForLocale(samplePosts[1], 'en');
    expect(resolvedEn?.title).toBe('Recent EN');
    expect(resolvedEn?.resolvedLocale).toBe('en');

    const onlyPtRecord: PostRecord = {
      slug: 'pt-only',
      publishedAt: '2026-12-01',
      tags: ['ai'],
      translations: {
        'pt-BR': { title: 'Apenas PT', summary: 'Resumo', paragraphs: ['P1'] },
      },
    };
    const resolvedPt = resolvePostForLocale(onlyPtRecord, 'en');
    expect(resolvedPt?.title).toBe('Apenas PT');
    expect(resolvedPt?.resolvedLocale).toBe('pt-BR');
  });
});
