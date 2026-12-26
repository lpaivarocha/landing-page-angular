import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { PostListComponent } from './post-list';
import { CONTENT_PROVIDER, ContentProvider } from '../../../core/ports/content-provider.port';
import { PostRecord } from '../../../core/models/post.model';

describe('PostListComponent (AC-01)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders posts preserving provider order', async () => {
    const orderedPosts: PostRecord[] = [
      {
        slug: 'first-old',
        publishedAt: '2026-01-10',
        tags: ['ai'],
        translations: {
          'fr-CA': { title: 'Ancien article', summary: 'S1', content: 'P1' },
        },
      },
      {
        slug: 'second-new',
        publishedAt: '2026-12-10',
        tags: ['sdd'],
        translations: {
          'fr-CA': { title: 'Nouvel article', summary: 'S2', content: 'P2' },
        },
      },
    ];

    const providerMock: ContentProvider = {
      listPosts: () => of(orderedPosts),
      getPostBySlug: () => of(null),
    };

    await TestBed.configureTestingModule({
      imports: [PostListComponent],
      providers: [provideRouter([]), { provide: CONTENT_PROVIDER, useValue: providerMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostListComponent);
    fixture.detectChanges();

    const titles = Array.from(
      fixture.nativeElement.querySelectorAll('[data-testid="post-card"] h2'),
    ).map((el) => (el as HTMLElement).textContent?.trim());

    expect(titles).toEqual(['Ancien article', 'Nouvel article']);
  });

  it('renders loading state while posts are being fetched', async () => {
    const pendingProvider: ContentProvider = {
      listPosts: () => NEVER,
      getPostBySlug: () => of(null),
    };

    await TestBed.configureTestingModule({
      imports: [PostListComponent],
      providers: [provideRouter([]), { provide: CONTENT_PROVIDER, useValue: pendingProvider }],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostListComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="posts-loading"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="posts-empty"]')).toBeNull();
  });

  it('renders translated empty state when there are no posts', async () => {
    const emptyProvider: ContentProvider = {
      listPosts: () => of([]),
      getPostBySlug: () => of(null),
    };

    await TestBed.configureTestingModule({
      imports: [PostListComponent],
      providers: [provideRouter([]), { provide: CONTENT_PROVIDER, useValue: emptyProvider }],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostListComponent);
    fixture.detectChanges();

    const empty = fixture.nativeElement.querySelector('[data-testid="posts-empty"]');
    expect(empty).not.toBeNull();
  });

  it('renders error state instead of empty state when loading posts fails', async () => {
    const failingProvider: ContentProvider = {
      listPosts: () => throwError(() => new Error('Network error')),
      getPostBySlug: () => of(null),
    };

    await TestBed.configureTestingModule({
      imports: [PostListComponent],
      providers: [provideRouter([]), { provide: CONTENT_PROVIDER, useValue: failingProvider }],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostListComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="posts-error"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="posts-empty"]')).toBeNull();
  });
});
