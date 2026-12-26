import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { ApiContentProvider } from './api-content.provider';
import { PostRecord } from '../models/post.model';

describe('ApiContentProvider (AC-06)', () => {
  let provider: ApiContentProvider;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    provider = TestBed.inject(ApiContentProvider);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('fetches published posts from /api/posts preserving API order and guarding non-array payloads', async () => {
    const promise = firstValueFrom(provider.listPosts());

    const req = httpMock.expectOne('/api/posts');
    expect(req.request.method).toBe('GET');
    const mockPosts: PostRecord[] = [
      {
        slug: 'older',
        publishedAt: '2026-12-01',
        tags: ['ai'],
        translations: { 'fr-CA': { title: 'Old', summary: 'Old', content: 'Old body' } },
      },
      {
        slug: 'newer',
        publishedAt: '2026-12-13',
        tags: ['ai'],
        translations: { 'fr-CA': { title: 'New', summary: 'New', content: 'New body' } },
      },
    ];
    req.flush(mockPosts);

    const posts = await promise;
    expect(posts.map((p) => p.slug)).toEqual(['older', 'newer']);

    const nonArrayPromise = firstValueFrom(provider.listPosts());
    httpMock.expectOne('/api/posts').flush({ invalid: true });
    expect(await nonArrayPromise).toEqual([]);
  });

  it('propagates HTTP errors from listPosts instead of returning an empty array', async () => {
    const promise = firstValueFrom(provider.listPosts());

    httpMock
      .expectOne('/api/posts')
      .flush({ error: 'Unavailable' }, { status: 503, statusText: 'Service Unavailable' });

    await expect(promise).rejects.toMatchObject({ status: 503 });
  });

  it('fetches a single post from /api/posts/:slug on 200 OK, encodes slug, short-circuits empty slug, and returns null on 404', async () => {
    expect(await firstValueFrom(provider.getPostBySlug('   '))).toBeNull();
    httpMock.expectNone('/api/posts/');

    const foundPost: PostRecord = {
      slug: 'ai-post',
      publishedAt: '2026-12-26',
      tags: ['ai'],
      translations: { en: { title: 'AI Post', summary: 'Summary', content: 'Body' } },
    };
    const foundPromise = firstValueFrom(provider.getPostBySlug('ai-post'));
    const foundReq = httpMock.expectOne('/api/posts/ai-post');
    expect(foundReq.request.method).toBe('GET');
    foundReq.flush(foundPost);
    expect(await foundPromise).toEqual(foundPost);

    const promise = firstValueFrom(provider.getPostBySlug('missing post/1'));

    const req = httpMock.expectOne('/api/posts/missing%20post%2F1');
    expect(req.request.method).toBe('GET');
    req.flush({ error: 'Post not found' }, { status: 404, statusText: 'Not Found' });

    const post = await promise;
    expect(post).toBeNull();
  });

  it('propagates non-404 errors from getPostBySlug instead of masking them as not found', async () => {
    const promise = firstValueFrom(provider.getPostBySlug('ai-post'));

    httpMock
      .expectOne('/api/posts/ai-post')
      .flush({ error: 'Internal Server Error' }, { status: 500, statusText: 'Internal Server Error' });

    await expect(promise).rejects.toMatchObject({ status: 500 });
  });
});
