import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { ProjectListComponent } from './project-list';
import { PROJECT_PROVIDER } from '../../../core/ports/project-provider.port';
import { ProjectRecord } from '../../../core/models/project.model';

const SAMPLE_PROJECTS: ProjectRecord[] = [
  {
    slug: 'demo-app',
    projectStatus: 'production',
    year: 2026,
    sortOrder: 1,
    repoUrl: 'https://github.com/example/demo-app',
    demoUrl: 'https://demo.example.com',
    coverImageUrl: 'https://example.com/cover.png',
    techStack: ['Angular 22', 'Fastify'],
    translations: {
      en: {
        title: 'Demo App',
        summary: 'Full-stack sample showcase',
        content: '# Details',
        highlights: [],
      },
    },
  },
  {
    slug: 'cli-tool',
    projectStatus: 'open-source',
    year: 2026,
    sortOrder: 2,
    repoUrl: 'https://github.com/example/cli-tool',
    techStack: ['Node.js'],
    translations: {
      en: {
        title: 'CLI Tool',
        summary: 'Developer workflow tool',
        content: '# CLI',
        highlights: [],
      },
    },
  },
];

describe('ProjectListComponent (AC-05)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders loading state before stream emits and then renders project cards with highlighted GitHub CTA and optional cover', async () => {
    const subject = new Subject<ProjectRecord[]>();

    await TestBed.configureTestingModule({
      imports: [ProjectListComponent],
      providers: [
        provideRouter([]),
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => subject.asObservable(),
            getProjectBySlug: () => of(null),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectListComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="projects-loading"]')).not.toBeNull();

    subject.next(SAMPLE_PROJECTS);
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('.project-card');
    expect(cards.length).toBe(2);

    const firstCard = fixture.nativeElement.querySelector(
      '[data-testid="project-card-demo-app"]',
    ) as HTMLElement;
    expect(firstCard.querySelector('img.project-cover')?.getAttribute('src')).toBe(
      'https://example.com/cover.png',
    );
    const githubCta = firstCard.querySelector(
      '[data-testid="project-github-demo-app"]',
    ) as HTMLAnchorElement;
    expect(githubCta.getAttribute('href')).toBe('https://github.com/example/demo-app');
    expect(githubCta.querySelector('svg.github-icon')).not.toBeNull();
    expect(firstCard.querySelector('[data-testid="project-demo-demo-app"]')).not.toBeNull();

    const secondCard = fixture.nativeElement.querySelector(
      '[data-testid="project-card-cli-tool"]',
    ) as HTMLElement;
    expect(secondCard.querySelector('img.project-cover')).toBeNull();
    expect(secondCard.querySelector('[data-testid="project-demo-cli-tool"]')).toBeNull();
  });

  it('renders empty state when no projects are published', async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectListComponent],
      providers: [
        provideRouter([]),
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => of([]),
            getProjectBySlug: () => of(null),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectListComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="projects-empty"]')).not.toBeNull();
  });

  it('renders error state when project loading fails', async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectListComponent],
      providers: [
        provideRouter([]),
        {
          provide: PROJECT_PROVIDER,
          useValue: {
            listProjects: () => throwError(() => new Error('Network failure')),
            getProjectBySlug: () => of(null),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectListComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="projects-error"]')).not.toBeNull();
  });
});
