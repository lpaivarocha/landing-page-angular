import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PostListComponent } from './post-list';
import { CONTENT_PROVIDER, ContentProvider } from '../../../core/ports/content-provider.port';
import { PostRecord } from '../../../core/models/post.model';

describe('PostListComponent (AC-01)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders posts sorted by publishedAt descending', async () => {
    const unsortedPosts: PostRecord[] = [
      {
        slug: 'first-old',
        publishedAt: '2026-01-10',
        tags: ['ai'],
        translations: {
          'fr-CA': { title: 'Ancien article', summary: 'S1', paragraphs: ['P1'] },
        },
      },
      {
        slug: 'second-new',
        publishedAt: '2026-12-10',
        tags: ['sdd'],
        translations: {
          'fr-CA': { title: 'Nouvel article', summary: 'S2', paragraphs: ['P2'] },
        },
      },
    ];

    const providerMock: ContentProvider = {
      listPosts: () => of(unsortedPosts),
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

    expect(titles).toEqual(['Nouvel article', 'Ancien article']);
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
});
