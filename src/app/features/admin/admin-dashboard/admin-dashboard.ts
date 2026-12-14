import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminApiService, PostUpsertPayload } from '../../../core/services/admin-api.service';
import { AuthService } from '../../../core/services/auth.service';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { I18nService } from '../../../core/services/i18n.service';
import { AdminPostRecord, PostStatus } from '../../../core/models/post.model';
import { SUPPORTED_LOCALES, SupportedLocale } from '../../../core/models/locale.model';
import { renderMarkdownToSafeHtml } from '../../../core/utils/markdown.util';

type AdminTab = 'posts' | 'profile';

interface EditableTranslation {
  title: string;
  summary: string;
  content: string;
}

function emptyTranslations(): Record<SupportedLocale, EditableTranslation> {
  return {
    'fr-CA': { title: '', summary: '', content: '' },
    'pt-BR': { title: '', summary: '', content: '' },
    en: { title: '', summary: '', content: '' },
  };
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="admin-dashboard" data-testid="admin-dashboard">
      <header class="admin-header">
        <div>
          <p class="eyebrow">CMS Admin</p>
          <h1>{{ i18n.t().adminDashboardTitle }}</h1>
        </div>
        <button type="button" class="btn-secondary" (click)="logout()">
          {{ i18n.t().adminLogout }}
        </button>
      </header>

      <div class="admin-tabs" role="tablist">
        <button
          type="button"
          class="tab-btn"
          [class.active]="activeTab() === 'posts'"
          (click)="activeTab.set('posts')"
        >
          {{ i18n.t().adminTabPosts }}
        </button>
        <button
          type="button"
          class="tab-btn"
          [class.active]="activeTab() === 'profile'"
          (click)="activeTab.set('profile')"
        >
          {{ i18n.t().adminTabProfile }}
        </button>
      </div>

      @if (feedbackMessage()) {
        <p class="form-success" data-testid="admin-feedback">{{ feedbackMessage() }}</p>
      }
      @if (errorMessage()) {
        <p class="form-error" data-testid="admin-error">{{ errorMessage() }}</p>
      }

      @if (activeTab() === 'posts') {
        <div class="admin-section">
          <div class="section-bar">
            <h2>{{ editingPostId() ? i18n.t().adminEditPost : i18n.t().adminNewPost }}</h2>
            @if (editingPostId()) {
              <button type="button" class="btn-secondary" (click)="resetPostForm()">
                + {{ i18n.t().adminNewPost }}
              </button>
            }
          </div>

          <form class="admin-form card" (ngSubmit)="savePost()">
            <div class="form-row">
              <label class="field">
                <span>Slug</span>
                <input
                  type="text"
                  name="slug"
                  placeholder="my-ai-post"
                  required
                  [(ngModel)]="postSlug"
                />
              </label>

              <label class="field">
                <span>Status</span>
                <select name="status" [(ngModel)]="postStatus">
                  <option value="draft">draft</option>
                  <option value="published">published</option>
                </select>
              </label>

              <label class="field">
                <span>Date</span>
                <input type="date" name="publishedAt" required [(ngModel)]="postPublishedAt" />
              </label>
            </div>

            <label class="field">
              <span>Tags (comma-separated)</span>
              <input
                type="text"
                name="tags"
                placeholder="AI, Angular, Architecture"
                [(ngModel)]="postTagsText"
              />
            </label>

            <div class="locale-tabs">
              @for (loc of locales; track loc) {
                <button
                  type="button"
                  class="tab-btn"
                  [attr.data-testid]="'locale-tab-' + loc"
                  [class.active]="editorLocale() === loc"
                  (click)="selectEditorLocale(loc)"
                >
                  {{ loc.toUpperCase() }}
                </button>
              }
            </div>

            <label class="field">
              <span>Title ({{ editorLocale() }})</span>
              <input
                type="text"
                name="postTitle"
                [(ngModel)]="translations[editorLocale()].title"
              />
            </label>

            <label class="field">
              <span>Summary ({{ editorLocale() }})</span>
              <input
                type="text"
                name="postSummary"
                [(ngModel)]="translations[editorLocale()].summary"
              />
            </label>

            <div class="editor-grid">
              <label class="field">
                <span>Markdown ({{ editorLocale() }})</span>
                <textarea
                  name="postContent"
                  rows="10"
                  [ngModel]="translations[editorLocale()].content"
                  (ngModelChange)="updateCurrentContent($event)"
                ></textarea>
              </label>

              <div class="preview-box">
                <span class="preview-label">Preview</span>
                <div
                  class="markdown-content"
                  data-testid="markdown-preview"
                  [innerHTML]="previewHtml()"
                ></div>
              </div>
            </div>

            <button type="submit" class="btn-primary" [disabled]="saving()">
              {{ saving() ? '...' : i18n.t().adminSave }}
            </button>
          </form>

          <div class="posts-admin-list" data-testid="admin-posts-list">
            @for (post of posts(); track post.id) {
              <div class="card admin-post-row">
                <div>
                  <div class="post-row-title">
                    <strong>{{ post.slug }}</strong>
                    <span class="tag">{{ post.status }}</span>
                    <span class="muted">{{ post.publishedAt }}</span>
                  </div>
                </div>
                <div class="row-actions">
                  <button type="button" class="btn-secondary" (click)="editPost(post)">
                    {{ i18n.t().adminEdit }}
                  </button>
                  @if (confirmDeleteId() === post.id) {
                    <button
                      type="button"
                      class="btn-danger"
                      data-testid="confirm-delete-btn"
                      (click)="confirmDelete(post)"
                    >
                      Confirm?
                    </button>
                    <button
                      type="button"
                      class="btn-secondary"
                      data-testid="cancel-delete-btn"
                      (click)="cancelDelete()"
                    >
                      Cancel
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="btn-danger"
                      data-testid="request-delete-btn"
                      (click)="requestDelete(post.id)"
                    >
                      {{ i18n.t().adminDelete }}
                    </button>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      } @else {
        <form class="admin-form card" data-testid="admin-profile-form" (ngSubmit)="saveProfile()">
          <label class="field">
            <span>Display Name</span>
            <input type="text" name="displayName" [(ngModel)]="profileDisplayName" />
          </label>

          <div class="form-row">
            <label class="field">
              <span>LinkedIn URL</span>
              <input
                type="url"
                name="linkedin"
                placeholder="https://www.linkedin.com/in/..."
                [(ngModel)]="profileLinkedin"
              />
            </label>
            <label class="field">
              <span>GitHub URL</span>
              <input
                type="url"
                name="github"
                placeholder="https://github.com/..."
                [(ngModel)]="profileGithub"
              />
            </label>
          </div>

          @for (loc of locales; track loc) {
            <div class="locale-profile-group">
              <h3>{{ loc.toUpperCase() }}</h3>
              <label class="field">
                <span>Role ({{ loc }})</span>
                <input
                  type="text"
                  [name]="'role-' + loc"
                  [(ngModel)]="profileRole[loc]"
                />
              </label>
              <label class="field">
                <span>Bio ({{ loc }})</span>
                <textarea
                  rows="3"
                  [name]="'bio-' + loc"
                  [(ngModel)]="profileBio[loc]"
                ></textarea>
              </label>
            </div>
          }

          <button type="submit" class="btn-primary" [disabled]="saving()">
            {{ saving() ? '...' : i18n.t().adminSave }}
          </button>
        </form>
      }
    </section>
  `,
})
export class AdminDashboardComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly auth = inject(AuthService);
  private readonly runtimeConfig = inject(RuntimeConfigService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);

  protected readonly locales = SUPPORTED_LOCALES;
  protected readonly activeTab = signal<AdminTab>('posts');
  protected readonly editorLocale = signal<SupportedLocale>('fr-CA');
  protected readonly posts = signal<AdminPostRecord[]>([]);
  protected readonly editingPostId = signal<number | null>(null);
  protected readonly confirmDeleteId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly feedbackMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected postSlug = '';
  protected postStatus: PostStatus = 'draft';
  protected postPublishedAt = todayIsoDate();
  protected postTagsText = '';
  protected translations = emptyTranslations();
  private readonly previewSource = signal('');

  protected readonly previewHtml = computed(() =>
    renderMarkdownToSafeHtml(this.previewSource()),
  );

  protected profileDisplayName = '';
  protected profileLinkedin = '';
  protected profileGithub = '';
  protected profileRole: Record<SupportedLocale, string> = {
    'fr-CA': '',
    'pt-BR': '',
    en: '',
  };
  protected profileBio: Record<SupportedLocale, string> = {
    'fr-CA': '',
    'pt-BR': '',
    en: '',
  };

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadPosts(), this.runtimeConfig.refresh()]);
    this.hydrateProfileForm();
  }

  protected selectEditorLocale(loc: SupportedLocale): void {
    this.editorLocale.set(loc);
    this.previewSource.set(this.translations[loc].content);
  }

  protected updateCurrentContent(value: string): void {
    this.translations[this.editorLocale()].content = value;
    this.previewSource.set(value);
  }

  protected resetPostForm(): void {
    this.editingPostId.set(null);
    this.postSlug = '';
    this.postStatus = 'draft';
    this.postPublishedAt = todayIsoDate();
    this.postTagsText = '';
    this.translations = emptyTranslations();
    this.previewSource.set('');
  }

  protected editPost(post: AdminPostRecord): void {
    this.editingPostId.set(post.id);
    this.postSlug = post.slug;
    this.postStatus = post.status;
    this.postPublishedAt = post.publishedAt;
    this.postTagsText = post.tags.join(', ');
    const next = emptyTranslations();
    for (const loc of SUPPORTED_LOCALES) {
      const t = post.translations[loc];
      if (t) {
        next[loc] = {
          title: t.title ?? '',
          summary: t.summary ?? '',
          content: t.content ?? (t.paragraphs ? t.paragraphs.join('\n\n') : ''),
        };
      }
    }
    this.translations = next;
    this.previewSource.set(this.translations[this.editorLocale()].content);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);
  }

  protected async savePost(): Promise<void> {
    this.saving.set(true);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);

    const translationsPayload: PostUpsertPayload['translations'] = {};
    for (const loc of SUPPORTED_LOCALES) {
      const t = this.translations[loc];
      const hasTitle = Boolean(t.title.trim());
      const hasContent = Boolean(t.content.trim());
      if (hasTitle !== hasContent) {
        this.errorMessage.set(this.i18n.t().adminSaveError);
        this.saving.set(false);
        return;
      }
      if (hasTitle && hasContent) {
        translationsPayload[loc] = {
          title: t.title.trim(),
          summary: t.summary.trim(),
          content: t.content.trim(),
        };
      }
    }

    const payload: PostUpsertPayload = {
      slug: this.postSlug.trim(),
      status: this.postStatus,
      publishedAt: this.postPublishedAt.trim(),
      tags: Array.from(
        new Set(
          this.postTagsText
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
        ),
      ),
      translations: translationsPayload,
    };

    try {
      const id = this.editingPostId();
      if (id !== null) {
        await this.adminApi.updatePost(id, payload);
      } else {
        await this.adminApi.createPost(payload);
      }
      await this.loadPosts();
      this.resetPostForm();
      this.feedbackMessage.set(this.i18n.t().adminSaved);
    } catch {
      this.errorMessage.set(this.i18n.t().adminSaveError);
    } finally {
      this.saving.set(false);
    }
  }

  protected requestDelete(postId: number): void {
    this.confirmDeleteId.set(postId);
  }

  protected cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  protected async confirmDelete(post: AdminPostRecord): Promise<void> {
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);
    try {
      await this.adminApi.deletePost(post.id);
      this.confirmDeleteId.set(null);
      if (this.editingPostId() === post.id) {
        this.resetPostForm();
      }
      await this.loadPosts();
      this.feedbackMessage.set(this.i18n.t().adminSaved);
    } catch {
      this.errorMessage.set(this.i18n.t().adminSaveError);
    }
  }

  protected async saveProfile(): Promise<void> {
    this.saving.set(true);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);

    try {
      await this.adminApi.updateProfile({
        displayName: this.profileDisplayName.trim(),
        role: {
          'fr-CA': this.profileRole['fr-CA'].trim(),
          'pt-BR': this.profileRole['pt-BR'].trim(),
          en: this.profileRole.en.trim(),
        },
        bio: {
          'fr-CA': this.profileBio['fr-CA'].trim(),
          'pt-BR': this.profileBio['pt-BR'].trim(),
          en: this.profileBio.en.trim(),
        },
        socialLinks: {
          linkedin: this.profileLinkedin.trim() || undefined,
          github: this.profileGithub.trim() || undefined,
        },
      });
      await this.runtimeConfig.refresh();
      this.feedbackMessage.set(this.i18n.t().adminSaved);
    } catch {
      this.errorMessage.set(this.i18n.t().adminSaveError);
    } finally {
      this.saving.set(false);
    }
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/admin/login');
  }

  private async loadPosts(): Promise<void> {
    try {
      this.posts.set(await this.adminApi.listPosts());
    } catch {
      this.errorMessage.set(this.i18n.t().adminSaveError);
    }
  }

  private hydrateProfileForm(): void {
    const cfg = this.runtimeConfig.config();
    this.profileDisplayName = cfg.displayName;
    this.profileLinkedin = cfg.socialLinks.linkedin ?? '';
    this.profileGithub = cfg.socialLinks.github ?? '';
    for (const loc of SUPPORTED_LOCALES) {
      this.profileRole[loc] = cfg.role[loc] ?? '';
      this.profileBio[loc] = cfg.bio[loc] ?? '';
    }
  }
}
