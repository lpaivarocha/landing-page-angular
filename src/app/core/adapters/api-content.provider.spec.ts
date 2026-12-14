import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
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

  it('fetches published posts from /api/posts sorted descending by publishedAt', async () => {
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
    expect(posts.map((p) => p.slug)).toEqual(['newer', 'older']);
  });

  it('fetches a single post from /api/posts/:slug and returns null on 404', async () => {
    const promise = firstValueFrom(provider.getPostBySlug('missing-post'));

    const req = httpMock.expectOne('/api/posts/missing-post');
    expect(req.request.method).toBe('GET');
    req.flush({ error: 'Post not found' }, { status: 404, statusText: 'Not Found' });

    const post = await promise;
    expect(post).toBeNull();
  });
});
