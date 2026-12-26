import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { AdminDashboardComponent } from './admin-dashboard';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AuthService } from '../../../core/services/auth.service';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { AdminPostRecord } from '../../../core/models/post.model';
import { AdminProjectRecord } from '../../../core/models/project.model';
import { EMPTY_PROFILE_CONFIG } from '../../../core/models/profile-config.model';

describe('AdminDashboardComponent (AC-07)', () => {
  const samplePosts: AdminPostRecord[] = [
    {
      id: 1,
      slug: 'draft-post',
      status: 'draft',
      publishedAt: '2026-12-13',
      tags: ['AI'],
      translations: {
        'fr-CA': { title: 'Brouillon', summary: 'Resume', content: '## Preview FR' },
        'pt-BR': { title: 'Rascunho', summary: 'Resumo', content: '## Preview PT' },
      },
      createdAt: '2026-12-13T00:00:00Z',
      updatedAt: '2026-12-13T00:00:00Z',
    },
  ];

  it('loads admin posts, updates Markdown preview when switching locale tabs, and requires confirmation to delete', async () => {
    const listPosts = vi.fn().mockResolvedValue(samplePosts);
    const deletePost = vi.fn().mockResolvedValue(undefined);
    const updateProfile = vi.fn().mockResolvedValue(EMPTY_PROFILE_CONFIG);
    const refresh = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AdminApiService,
          useValue: {
            listPosts,
            createPost: vi.fn(),
            updatePost: vi.fn(),
            deletePost,
            listProjects: vi.fn().mockResolvedValue([]),
            createProject: vi.fn(),
            updateProject: vi.fn(),
            deleteProject: vi.fn(),
            updateProfile,
          },
        },
        {
          provide: AuthService,
          useValue: { logout: vi.fn().mockResolvedValue(undefined) },
        },
        {
          provide: RuntimeConfigService,
          useValue: {
            config: signal({
              displayName: 'Initial Name',
              avatarUrl: 'https://github.com/initial.png',
              role: { 'fr-CA': 'Dev FR' },
              bio: { 'fr-CA': 'Bio FR' },
              socialLinks: { github: 'https://github.com/initial' },
            }),
            refresh,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(listPosts).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();

    // Click Edit to populate FR-CA & PT-BR content, then switch locale tab via DOM click
    const editBtn = fixture.nativeElement.querySelector(
      '[data-testid="admin-posts-list"] .btn-secondary',
    ) as HTMLButtonElement;
    editBtn.click();
    fixture.detectChanges();

    const frTabBtn = fixture.nativeElement.querySelector(
      '[data-testid="locale-tab-fr-CA"]',
    ) as HTMLButtonElement;
    frTabBtn.click();
    fixture.detectChanges();

    const previewEl = fixture.nativeElement.querySelector('[data-testid="markdown-preview"]');
    expect(previewEl.querySelector('h2')?.textContent).toBe('Preview FR');

    // Regression test: editing a field and switching locale tabs must NOT wipe unsaved edits
    const titleInput = fixture.nativeElement.querySelector('input[name="postTitle"]') as HTMLInputElement;
    titleInput.value = 'Brouillon Modifie';
    titleInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const ptTabBtn = fixture.nativeElement.querySelector(
      '[data-testid="locale-tab-pt-BR"]',
    ) as HTMLButtonElement;
    ptTabBtn.click();
    fixture.detectChanges();
    expect(previewEl.querySelector('h2')?.textContent).toBe('Preview PT');

    frTabBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(
      (fixture.nativeElement.querySelector('input[name="postTitle"]') as HTMLInputElement).value,
    ).toBe('Brouillon Modifie');

    // Delete requires two-step confirmation: Cancel must not call API, Confirm must call API
    const reqDelBtn = fixture.nativeElement.querySelector(
      '[data-testid="request-delete-btn"]',
    ) as HTMLButtonElement;
    reqDelBtn.click();
    fixture.detectChanges();
    expect(deletePost).not.toHaveBeenCalled();

    const cancelBtn = fixture.nativeElement.querySelector(
      '[data-testid="cancel-delete-btn"]',
    ) as HTMLButtonElement;
    cancelBtn.click();
    fixture.detectChanges();
    expect(deletePost).not.toHaveBeenCalled();

    const reqDelBtnAgain = fixture.nativeElement.querySelector(
      '[data-testid="request-delete-btn"]',
    ) as HTMLButtonElement;
    reqDelBtnAgain.click();
    fixture.detectChanges();

    const confirmBtn = fixture.nativeElement.querySelector(
      '[data-testid="confirm-delete-btn"]',
    ) as HTMLButtonElement;
    confirmBtn.click();
    await fixture.whenStable();
    expect(deletePost).toHaveBeenCalledWith(1);
  });

  it('AC-03: shows specific error messages for 409 slug conflict and 400 validation details, and redirects to /admin/login on 401', async () => {
    const createPost = vi
      .fn()
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error: { error: 'Post with slug already exists' } }))
      .mockRejectedValueOnce(
        new HttpErrorResponse({
          status: 400,
          error: {
            error: 'Validation failed',
            details: { fieldErrors: { slug: ['Slug must contain only lowercase letters'] } },
          },
        }),
      )
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 401, error: { error: 'Unauthorized' } }));

    const clearSession = vi.fn();

    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AdminApiService,
          useValue: {
            listPosts: vi.fn().mockResolvedValue([]),
            createPost,
            updatePost: vi.fn(),
            deletePost: vi.fn(),
            listProjects: vi.fn().mockResolvedValue([]),
            createProject: vi.fn(),
            updateProject: vi.fn(),
            deleteProject: vi.fn(),
            updateProfile: vi.fn().mockResolvedValue(EMPTY_PROFILE_CONFIG),
          },
        },
        {
          provide: AuthService,
          useValue: { logout: vi.fn().mockResolvedValue(undefined), clearSession },
        },
        {
          provide: RuntimeConfigService,
          useValue: { config: signal(EMPTY_PROFILE_CONFIG), refresh: vi.fn().mockResolvedValue(true) },
        },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const fillAndSubmitPost = async () => {
      const slugInput = fixture.nativeElement.querySelector('input[name="slug"]') as HTMLInputElement;
      const titleInput = fixture.nativeElement.querySelector('input[name="postTitle"]') as HTMLInputElement;
      const contentInput = fixture.nativeElement.querySelector('textarea[name="postContent"]') as HTMLTextAreaElement;
      const form = fixture.nativeElement.querySelector('form.admin-form') as HTMLFormElement;

      slugInput.value = 'duplicate-slug';
      slugInput.dispatchEvent(new Event('input'));
      titleInput.value = 'Test Title';
      titleInput.dispatchEvent(new Event('input'));
      contentInput.value = 'Test Content';
      contentInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      form.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      fixture.detectChanges();
    };

    // 1. 409 Conflict -> specific slug conflict message (contains 'slug')
    await fillAndSubmitPost();
    const err409 = fixture.nativeElement.querySelector('[data-testid="admin-error"]')?.textContent ?? '';
    expect(err409.toLowerCase()).toContain('slug');

    // 2. 400 Validation -> includes backend field error detail
    await fillAndSubmitPost();
    const err400 = fixture.nativeElement.querySelector('[data-testid="admin-error"]')?.textContent ?? '';
    expect(err400).toContain('Slug must contain only lowercase letters');

    // 3. 401 Unauthorized -> clears session and redirects to /admin/login
    await fillAndSubmitPost();
    expect(clearSession).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith('/admin/login');
  });

  it('AC-01: saves profile through AdminProfileFormComponent and refreshes runtime config', async () => {
    const updateProfile = vi.fn().mockResolvedValue({
      displayName: 'Dev Name',
      role: { 'fr-CA': 'Dev FR' },
      bio: { 'fr-CA': 'Bio FR' },
      socialLinks: { github: 'https://github.com/example' },
    });
    const refresh = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AdminApiService,
          useValue: {
            listPosts: vi.fn().mockResolvedValue([]),
            createPost: vi.fn(),
            updatePost: vi.fn(),
            deletePost: vi.fn(),
            listProjects: vi.fn().mockResolvedValue([]),
            createProject: vi.fn(),
            updateProject: vi.fn(),
            deleteProject: vi.fn(),
            updateProfile,
          },
        },
        {
          provide: AuthService,
          useValue: { logout: vi.fn().mockResolvedValue(undefined) },
        },
        {
          provide: RuntimeConfigService,
          useValue: {
            config: signal({
              displayName: 'Initial Name',
              avatarUrl: 'https://github.com/initial.png',
              role: { 'fr-CA': 'Dev FR' },
              bio: { 'fr-CA': 'Bio FR' },
              socialLinks: { github: 'https://github.com/initial' },
            }),
            refresh,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // Switch to Profile tab
    const profileTabBtn = fixture.nativeElement.querySelector(
      '[data-testid="tab-profile"]',
    ) as HTMLButtonElement;
    profileTabBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const displayNameInput = fixture.nativeElement.querySelector(
      '[data-testid="admin-profile-form"] input[name="displayName"]',
    ) as HTMLInputElement;
    const avatarUrlInput = fixture.nativeElement.querySelector(
      '[data-testid="admin-profile-form"] input[name="avatarUrl"]',
    ) as HTMLInputElement;
    expect(displayNameInput.value).toBe('Initial Name');
    expect(avatarUrlInput.value).toBe('https://github.com/initial.png');

    displayNameInput.value = 'Dev Name';
    displayNameInput.dispatchEvent(new Event('input'));
    avatarUrlInput.value = 'https://github.com/dev.png';
    avatarUrlInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const profileForm = fixture.nativeElement.querySelector('[data-testid="admin-profile-form"]') as HTMLFormElement;
    profileForm.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: 'Dev Name',
        avatarUrl: 'https://github.com/dev.png',
      }),
    );

    // Clearing avatarUrl emits undefined
    avatarUrlInput.value = '   ';
    avatarUrlInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    profileForm.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(updateProfile).toHaveBeenLastCalledWith(
      expect.objectContaining({
        displayName: 'Dev Name',
        avatarUrl: undefined,
      }),
    );
    expect(refresh).toHaveBeenCalledTimes(3);
    expect(fixture.nativeElement.querySelector('[data-testid="admin-feedback"]')).toBeTruthy();
  });

  it('AC-07: manages projects via Projects tab (create with highlights, edit, and two-step delete)', async () => {
    const sampleProjects: AdminProjectRecord[] = [
      {
        id: 10,
        slug: 'existing-project',
        status: 'published',
        projectStatus: 'production',
        year: 2026,
        sortOrder: 1,
        repoUrl: 'https://github.com/example/existing-project',
        techStack: ['Angular 22', 'Fastify'],
        translations: {
          en: {
            title: 'Existing Project',
            summary: 'Summary EN',
            content: '## Overview',
            highlights: [{ label: 'Stack', value: 'Angular' }],
          },
        },
        createdAt: '2026-12-18T00:00:00Z',
        updatedAt: '2026-12-18T00:00:00Z',
      },
    ];

    const listProjects = vi.fn().mockResolvedValue(sampleProjects);
    const createProject = vi.fn().mockResolvedValue(sampleProjects[0]);
    const updateProject = vi.fn().mockResolvedValue(sampleProjects[0]);
    const deleteProject = vi.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AdminApiService,
          useValue: {
            listPosts: vi.fn().mockResolvedValue([]),
            createPost: vi.fn(),
            updatePost: vi.fn(),
            deletePost: vi.fn(),
            listProjects,
            createProject,
            updateProject,
            deleteProject,
            updateProfile: vi.fn().mockResolvedValue(EMPTY_PROFILE_CONFIG),
          },
        },
        {
          provide: AuthService,
          useValue: { logout: vi.fn().mockResolvedValue(undefined) },
        },
        {
          provide: RuntimeConfigService,
          useValue: { config: signal(EMPTY_PROFILE_CONFIG), refresh: vi.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const projectsTabBtn = fixture.nativeElement.querySelector(
      '[data-testid="tab-projects"]',
    ) as HTMLButtonElement;
    projectsTabBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(listProjects).toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector('[data-testid="admin-projects-list"]')?.textContent,
    ).toContain('existing-project');

    const slugInput = fixture.nativeElement.querySelector(
      'input[name="projectSlug"]',
    ) as HTMLInputElement;
    const repoInput = fixture.nativeElement.querySelector(
      'input[name="repoUrl"]',
    ) as HTMLInputElement;
    const stackInput = fixture.nativeElement.querySelector(
      'input[name="techStack"]',
    ) as HTMLInputElement;
    const titleInput = fixture.nativeElement.querySelector(
      'input[name="projectTitle"]',
    ) as HTMLInputElement;
    const highlightsInput = fixture.nativeElement.querySelector(
      'textarea[name="projectHighlights"]',
    ) as HTMLTextAreaElement;
    const contentInput = fixture.nativeElement.querySelector(
      'textarea[name="projectContent"]',
    ) as HTMLTextAreaElement;
    const form = fixture.nativeElement.querySelector(
      '[data-testid="admin-project-form"]',
    ) as HTMLFormElement;

    slugInput.value = 'new-project';
    slugInput.dispatchEvent(new Event('input'));
    repoInput.value = 'https://github.com/example/new-project';
    repoInput.dispatchEvent(new Event('input'));
    stackInput.value = 'Node.js, AI-TDD';
    stackInput.dispatchEvent(new Event('input'));
    titleInput.value = 'New Project';
    titleInput.dispatchEvent(new Event('input'));
    highlightsInput.value = 'Tracks: Fast / Light / Full\nQuality: AI-TDD';
    highlightsInput.dispatchEvent(new Event('input'));
    contentInput.value = '## Flow\n\nDetails';
    contentInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'new-project',
        repoUrl: 'https://github.com/example/new-project',
        techStack: ['Node.js', 'AI-TDD'],
        translations: expect.objectContaining({
          en: expect.objectContaining({
            title: 'New Project',
            highlights: [
              { label: 'Tracks', value: 'Fast / Light / Full' },
              { label: 'Quality', value: 'AI-TDD' },
            ],
          }),
        }),
      }),
    );

    // Invalid highlights format (missing ':') emits validation error and does not call API
    highlightsInput.value = 'Invalid line without colon';
    highlightsInput.dispatchEvent(new Event('input'));
    titleInput.value = 'Bad HL';
    titleInput.dispatchEvent(new Event('input'));
    contentInput.value = 'Body';
    contentInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(createProject).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[data-testid="admin-error"]')).toBeTruthy();

    // Edit existing project: hydrates fields and calls updateProject on submit
    const editProjBtn = fixture.nativeElement.querySelector(
      '[data-testid="admin-projects-list"] .btn-secondary',
    ) as HTMLButtonElement;
    editProjBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(slugInput.value).toBe('existing-project');
    expect(highlightsInput.value).toBe('Stack: Angular');

    titleInput.value = 'Updated Existing Project';
    titleInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(updateProject).toHaveBeenCalledWith(
      10,
      expect.objectContaining({
        slug: 'existing-project',
        translations: expect.objectContaining({
          en: expect.objectContaining({ title: 'Updated Existing Project' }),
        }),
      }),
    );

    // Two-step delete confirmation: Cancel must not call API, Confirm must call API
    const reqDelBtn = fixture.nativeElement.querySelector(
      '[data-testid="request-delete-project-btn"]',
    ) as HTMLButtonElement;
    reqDelBtn.click();
    fixture.detectChanges();
    expect(deleteProject).not.toHaveBeenCalled();

    const cancelDelBtn = fixture.nativeElement.querySelector(
      '[data-testid="cancel-delete-project-btn"]',
    ) as HTMLButtonElement;
    cancelDelBtn.click();
    fixture.detectChanges();
    expect(deleteProject).not.toHaveBeenCalled();

    const reqDelBtnAgain = fixture.nativeElement.querySelector(
      '[data-testid="request-delete-project-btn"]',
    ) as HTMLButtonElement;
    reqDelBtnAgain.click();
    fixture.detectChanges();

    const confirmDelBtn = fixture.nativeElement.querySelector(
      '[data-testid="confirm-delete-project-btn"]',
    ) as HTMLButtonElement;
    confirmDelBtn.click();
    await fixture.whenStable();
    expect(deleteProject).toHaveBeenCalledWith(10);
  });

  it('AC-03: navigates to /admin/login even if logout fails, and handles partial-failure on savePost and saveProfile', async () => {
    const createdPost: AdminPostRecord = {
      id: 99,
      slug: 'new-post',
      status: 'draft',
      publishedAt: '2026-12-26',
      tags: [],
      translations: { en: { title: 'New', summary: 'S', content: 'Body' } },
      createdAt: '2026-12-26T00:00:00Z',
      updatedAt: '2026-12-26T00:00:00Z',
    };
    const listPosts = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 503, error: { error: 'Unavailable' } }));
    const createPost = vi.fn().mockResolvedValue(createdPost);
    const updateProfile = vi.fn().mockResolvedValue(EMPTY_PROFILE_CONFIG);
    const refresh = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const logout = vi.fn().mockRejectedValue(new Error('Network error'));
    const clearSession = vi.fn();

    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AdminApiService,
          useValue: {
            listPosts,
            createPost,
            updatePost: vi.fn(),
            deletePost: vi.fn(),
            listProjects: vi.fn().mockResolvedValue([]),
            createProject: vi.fn(),
            updateProject: vi.fn(),
            deleteProject: vi.fn(),
            updateProfile,
          },
        },
        {
          provide: AuthService,
          useValue: { logout, clearSession },
        },
        {
          provide: RuntimeConfigService,
          useValue: { config: signal(EMPTY_PROFILE_CONFIG), refresh },
        },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // 1. savePost succeeds (201) while listPosts reload fails (503) -> updates local posts list and shows error
    const slugInput = fixture.nativeElement.querySelector('input[name="slug"]') as HTMLInputElement;
    const titleInput = fixture.nativeElement.querySelector('input[name="postTitle"]') as HTMLInputElement;
    const contentInput = fixture.nativeElement.querySelector('textarea[name="postContent"]') as HTMLTextAreaElement;
    const form = fixture.nativeElement.querySelector('form.admin-form') as HTMLFormElement;

    slugInput.value = 'new-post';
    slugInput.dispatchEvent(new Event('input'));
    titleInput.value = 'New';
    titleInput.dispatchEvent(new Event('input'));
    contentInput.value = 'Body';
    contentInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(createPost).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[data-testid="admin-feedback"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="admin-error"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="admin-posts-list"]')?.textContent).toContain('new-post');

    // 2. saveProfile succeeds while refresh returns false -> shows error instead of adminSaved
    const profileTab = fixture.nativeElement.querySelector('[data-testid="tab-profile"]') as HTMLButtonElement;
    profileTab.click();
    fixture.detectChanges();

    const profileForm = fixture.nativeElement.querySelector('app-admin-profile-form form') as HTMLFormElement;
    profileForm.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(updateProfile).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[data-testid="admin-feedback"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="admin-error"]')).toBeTruthy();

    // 3. logout fails -> clears local session and still redirects to /admin/login
    const logoutBtn = fixture.nativeElement.querySelector('.admin-header button.btn-secondary') as HTMLButtonElement;
    logoutBtn.click();
    await fixture.whenStable();

    expect(logout).toHaveBeenCalledTimes(1);
    expect(clearSession).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith('/admin/login');
  });
});
