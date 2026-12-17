import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { AdminDashboardComponent } from './admin-dashboard';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AuthService } from '../../../core/services/auth.service';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { AdminPostRecord } from '../../../core/models/post.model';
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
    const refresh = vi.fn().mockResolvedValue(undefined);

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

    // 3. 401 Unauthorized -> redirects to /admin/login
    await fillAndSubmitPost();
    expect(navSpy).toHaveBeenCalledWith('/admin/login');
  });

  it('AC-01: saves profile through AdminProfileFormComponent and refreshes runtime config', async () => {
    const updateProfile = vi.fn().mockResolvedValue({
      displayName: 'Dev Name',
      role: { 'fr-CA': 'Dev FR' },
      bio: { 'fr-CA': 'Bio FR' },
      socialLinks: { github: 'https://github.com/example' },
    });
    const refresh = vi.fn().mockResolvedValue(undefined);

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
    const tabButtons = fixture.nativeElement.querySelectorAll('.admin-tabs .tab-btn') as NodeListOf<HTMLButtonElement>;
    tabButtons[1].click();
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
});
