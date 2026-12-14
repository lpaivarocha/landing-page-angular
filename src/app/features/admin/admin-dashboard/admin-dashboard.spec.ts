import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
          useValue: { config: signal(EMPTY_PROFILE_CONFIG), refresh },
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

    const previewEl = fixture.nativeElement.querySelector('[data-testid="markdown-preview"]');
    expect(previewEl.querySelector('h2')?.textContent).toBe('Preview FR');

    const ptTabBtn = fixture.nativeElement.querySelector(
      '[data-testid="locale-tab-pt-BR"]',
    ) as HTMLButtonElement;
    ptTabBtn.click();
    fixture.detectChanges();
    expect(previewEl.querySelector('h2')?.textContent).toBe('Preview PT');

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
});
