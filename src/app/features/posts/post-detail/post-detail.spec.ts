import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, NEVER, of, throwError } from 'rxjs';
import { PostDetailComponent } from './post-detail';
import { CONTENT_PROVIDER, ContentProvider } from '../../../core/ports/content-provider.port';
import { PostRecord } from '../../../core/models/post.model';
import { I18nService } from '../../../core/services/i18n.service';

describe('PostDetailComponent (AC-02)', () => {
  const samplePost: PostRecord = {
    slug: 'ai-post',
    publishedAt: '2026-12-12',
    tags: ['ai'],
    translations: {
      'fr-CA': {
        title: 'Titre IA',
        summary: 'Resume',
        content: '## Section IA\n\nPremier paragraphe avec **gras**.\n\n<script>alert(1)</script>',
      },
    },
  };

  beforeEach(() => {
    localStorage.clear();
  });

  it('renders article content and fallback locale notice when active locale differs from resolved locale', async () => {
    const providerMock: ContentProvider = {
      listPosts: () => of([samplePost]),
      getPostBySlug: (slug) => of(slug === 'ai-post' ? samplePost : null),
    };

    await TestBed.configureTestingModule({
      imports: [PostDetailComponent],
      providers: [
        provideRouter([]),
        { provide: CONTENT_PROVIDER, useValue: providerMock },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'ai-post' })) },
        },
      ],
    }).compileComponents();

    const i18n = TestBed.inject(I18nService);
    i18n.setLocale('en');

    const fixture = TestBed.createComponent(PostDetailComponent);
    fixture.detectChanges();

    const article = fixture.nativeElement.querySelector('[data-testid="post-article"]');
    expect(article).not.toBeNull();
    expect(article.textContent).toContain('Titre IA');
    expect(article.textContent).toContain('Premier paragraphe');
    expect(article.querySelector('h2')?.textContent).toBe('Section IA');
    expect(article.querySelector('strong')?.textContent).toBe('gras');
    expect(article.querySelector('script')).toBeNull();
    expect(article.querySelector('.fallback-notice')).not.toBeNull();
  });

  it('renders loading state while fetching post', async () => {
    const providerMock: ContentProvider = {
      listPosts: () => of([]),
      getPostBySlug: () => NEVER,
    };

    await TestBed.configureTestingModule({
      imports: [PostDetailComponent],
      providers: [
        provideRouter([]),
        { provide: CONTENT_PROVIDER, useValue: providerMock },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'ai-post' })) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostDetailComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="post-loading"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="post-not-found"]')).toBeNull();
  });

  it('renders not found state when slug does not exist', async () => {
    const providerMock: ContentProvider = {
      listPosts: () => of([]),
      getPostBySlug: () => of(null),
    };

    await TestBed.configureTestingModule({
      imports: [PostDetailComponent],
      providers: [
        provideRouter([]),
        { provide: CONTENT_PROVIDER, useValue: providerMock },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'missing-slug' })) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostDetailComponent);
    fixture.detectChanges();

    const notFound = fixture.nativeElement.querySelector('[data-testid="post-not-found"]');
    expect(notFound).not.toBeNull();
  });

  it('renders error state instead of not-found when API fails', async () => {
    const providerMock: ContentProvider = {
      listPosts: () => of([]),
      getPostBySlug: () => throwError(() => new Error('500 Server Error')),
    };

    await TestBed.configureTestingModule({
      imports: [PostDetailComponent],
      providers: [
        provideRouter([]),
        { provide: CONTENT_PROVIDER, useValue: providerMock },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'ai-post' })) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostDetailComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="post-error"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="post-not-found"]')).toBeNull();
  });

  it('resets to loading state when route slug changes to prevent stale content flash', async () => {
    const paramMap$ = new BehaviorSubject<ParamMap>(convertToParamMap({ slug: 'ai-post' }));
    const providerMock: ContentProvider = {
      listPosts: () => of([]),
      getPostBySlug: (slug) => (slug === 'ai-post' ? of(samplePost) : NEVER),
    };

    await TestBed.configureTestingModule({
      imports: [PostDetailComponent],
      providers: [
        provideRouter([]),
        { provide: CONTENT_PROVIDER, useValue: providerMock },
        { provide: ActivatedRoute, useValue: { paramMap: paramMap$.asObservable() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostDetailComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="post-article"]')).not.toBeNull();

    paramMap$.next(convertToParamMap({ slug: 'next-post' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="post-loading"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="post-article"]')).toBeNull();
  });
});
