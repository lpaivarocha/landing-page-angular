import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, NEVER, of, throwError } from 'rxjs';
import { ProjectDetailComponent } from './project-detail';
import { PROJECT_PROVIDER } from '../../../core/ports/project-provider.port';
import { ProjectRecord } from '../../../core/models/project.model';

const SAMPLE_PROJECT: ProjectRecord = {
  slug: 'demo-app',
  projectStatus: 'production',
  year: 2026,
  sortOrder: 1,
  repoUrl: 'https://github.com/example/demo-app',
  demoUrl: 'https://demo.example.com',
  techStack: ['Angular 22', 'Fastify', 'SQLite'],
  translations: {
    en: {
      title: 'Demo App',
      summary: 'A full-stack case study',
      content: [
        '## Architecture',
        '',
        '![System Diagram](https://example.com/diagram.svg)',
        '',
        'Built with **strict CSP**.',
      ].join('\n'),
      highlights: [
        { label: 'Stack', value: 'Angular + Fastify' },
        { label: 'Security', value: 'CSP + 2FA' },
      ],
    },
  },
};

describe('ProjectDetailComponent (AC-06)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders hero, highlighted GitHub CTA, highlights strip, and Markdown figure image', async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'demo-app' })) },
        },
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => of([]),
            getProjectBySlug: () => of(SAMPLE_PROJECT),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Demo App');
    expect(el.querySelector('[data-testid="detail-github"]')?.getAttribute('href')).toBe(
      'https://github.com/example/demo-app',
    );
    expect(el.querySelector('[data-testid="detail-demo"]')?.getAttribute('href')).toBe(
      'https://demo.example.com',
    );

    const highlights = el.querySelectorAll('[data-testid="project-highlights"] .highlight-card');
    expect(highlights.length).toBe(2);

    const figureImg = el.querySelector('.project-content figure.md-figure img');
    expect(figureImg?.getAttribute('src')).toBe('https://example.com/diagram.svg');
    expect(el.querySelector('.project-content figure.md-figure figcaption')?.textContent).toBe(
      'System Diagram',
    );
  });

  it('renders not-found state with back link to /projects when slug is missing', async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'non-existent' })) },
        },
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => of([]),
            getProjectBySlug: () => of(null),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="project-not-found"]')).not.toBeNull();
    expect(el.querySelector('a.back-link')?.getAttribute('href')).toBe('/projects');
  });

  it('omits highlights strip and external links when not provided', async () => {
    const minimalProject: ProjectRecord = {
      slug: 'minimal-project',
      projectStatus: 'open-source',
      year: 2026,
      sortOrder: 2,
      techStack: ['Node.js'],
      translations: {
        en: {
          title: 'Minimal Project',
          summary: '',
          content: 'Just markdown.',
          highlights: [],
        },
      },
    };

    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'minimal-project' })) },
        },
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => of([]),
            getProjectBySlug: () => of(minimalProject),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="project-highlights"]')).toBeNull();
    expect(el.querySelector('[data-testid="detail-github"]')).toBeNull();
    expect(el.querySelector('[data-testid="detail-demo"]')).toBeNull();
  });

  it('renders loading state while fetching project', async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'demo-app' })) },
        },
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => of([]),
            getProjectBySlug: () => NEVER,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="project-loading"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="project-not-found"]')).toBeNull();
  });

  it('renders error state instead of not-found when API fails', async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ slug: 'demo-app' })) },
        },
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => of([]),
            getProjectBySlug: () => throwError(() => new Error('500 Server Error')),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="project-error"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="project-not-found"]')).toBeNull();
  });

  it('resets to loading state when route slug changes to prevent stale content flash', async () => {
    const paramMap$ = new BehaviorSubject<ParamMap>(convertToParamMap({ slug: 'demo-app' }));

    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: paramMap$.asObservable() } },
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => of([]),
            getProjectBySlug: (slug: string) => (slug === 'demo-app' ? of(SAMPLE_PROJECT) : NEVER),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Demo App');

    paramMap$.next(convertToParamMap({ slug: 'other-app' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="project-loading"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.project-article')).toBeNull();
  });
});
