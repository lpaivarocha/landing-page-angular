import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  AdminApiService,
  PostUpsertPayload,
  ProjectUpsertPayload,
} from '../../../core/services/admin-api.service';
import { AuthService } from '../../../core/services/auth.service';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { I18nService } from '../../../core/services/i18n.service';
import { UiTranslations } from '../../../core/i18n/translations';
import { AdminPostRecord } from '../../../core/models/post.model';
import { AdminProjectRecord } from '../../../core/models/project.model';
import { ProfileConfig } from '../../../core/models/profile-config.model';
import { AdminPostEditorComponent } from '../admin-post-editor/admin-post-editor';
import { AdminPostListComponent } from '../admin-post-list/admin-post-list';
import { AdminProjectEditorComponent } from '../admin-project-editor/admin-project-editor';
import { AdminProjectListComponent } from '../admin-project-list/admin-project-list';
import { AdminProfileFormComponent } from '../admin-profile-form/admin-profile-form';

type AdminTab = 'posts' | 'projects' | 'profile';

function extractFirstValidationMessage(errorBody: unknown): string | null {
  if (!errorBody || typeof errorBody !== 'object') {
    return null;
  }
  const details = (errorBody as Record<string, unknown>)['details'];
  if (!details || typeof details !== 'object') {
    return null;
  }
  const detailsObj = details as Record<string, unknown>;
  const formErrors = detailsObj['formErrors'];
  if (Array.isArray(formErrors)) {
    const first = formErrors.find((msg) => typeof msg === 'string' && msg.trim().length > 0);
    if (typeof first === 'string') {
      return first.trim();
    }
  }
  const fieldErrors = detailsObj['fieldErrors'];
  if (fieldErrors && typeof fieldErrors === 'object') {
    for (const messages of Object.values(fieldErrors as Record<string, unknown>)) {
      if (Array.isArray(messages)) {
        const first = messages.find((msg) => typeof msg === 'string' && msg.trim().length > 0);
        if (typeof first === 'string') {
          return first.trim();
        }
      }
    }
  }
  return null;
}

export function resolveAdminErrorMessage(err: unknown, t: UiTranslations): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 409) {
      return t.adminSlugConflict;
    }
    if (err.status === 400) {
      const detail = extractFirstValidationMessage(err.error);
      return detail ? `${t.adminValidationError} ${detail}` : t.adminValidationError;
    }
  }
  return t.adminSaveError;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    AdminPostEditorComponent,
    AdminPostListComponent,
    AdminProjectEditorComponent,
    AdminProjectListComponent,
    AdminProfileFormComponent,
  ],
  templateUrl: './admin-dashboard.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly auth = inject(AuthService);
  protected readonly runtimeConfig = inject(RuntimeConfigService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);

  protected readonly activeTab = signal<AdminTab>('posts');
  protected readonly posts = signal<AdminPostRecord[]>([]);
  protected readonly editingPost = signal<AdminPostRecord | null>(null);
  protected readonly editorResetCounter = signal(0);
  protected readonly projects = signal<AdminProjectRecord[]>([]);
  protected readonly editingProject = signal<AdminProjectRecord | null>(null);
  protected readonly projectEditorResetCounter = signal(0);
  protected readonly saving = signal(false);
  protected readonly feedbackMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  private redirectingToLogin = false;

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadPosts(), this.loadProjects(), this.runtimeConfig.refresh()]);
  }

  protected selectTab(tab: AdminTab): void {
    this.activeTab.set(tab);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);
  }

  protected startEditPost(post: AdminPostRecord): void {
    this.editingPost.set(post);
    this.editorResetCounter.update((c) => c + 1);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);
  }

  protected cancelEditPost(): void {
    this.editingPost.set(null);
    this.editorResetCounter.update((c) => c + 1);
  }

  protected handleEditorValidationError(): void {
    this.feedbackMessage.set(null);
    this.errorMessage.set(this.i18n.t().adminValidationError);
  }

  protected async savePost(payload: PostUpsertPayload): Promise<void> {
    this.saving.set(true);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);

    try {
      const current = this.editingPost();
      const saved =
        current !== null
          ? await this.adminApi.updatePost(current.id, payload)
          : await this.adminApi.createPost(payload);
      if (saved) {
        this.posts.update((items) =>
          current !== null
            ? items.map((item) => (item.id === saved.id ? saved : item))
            : [saved, ...items.filter((item) => item.id !== saved.id)],
        );
      }
      this.editingPost.set(null);
      this.editorResetCounter.update((c) => c + 1);
      const reloaded = await this.loadPosts();
      if (reloaded) {
        this.feedbackMessage.set(this.i18n.t().adminSaved);
      }
    } catch (err) {
      await this.handleApiError(err);
    } finally {
      this.saving.set(false);
    }
  }

  protected async deletePost(post: AdminPostRecord): Promise<void> {
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);
    try {
      await this.adminApi.deletePost(post.id);
      this.posts.update((items) => items.filter((item) => item.id !== post.id));
      if (this.editingPost()?.id === post.id) {
        this.editingPost.set(null);
        this.editorResetCounter.update((c) => c + 1);
      }
      const reloaded = await this.loadPosts();
      if (reloaded) {
        this.feedbackMessage.set(this.i18n.t().adminSaved);
      }
    } catch (err) {
      await this.handleApiError(err);
    }
  }

  protected startEditProject(project: AdminProjectRecord): void {
    this.editingProject.set(project);
    this.projectEditorResetCounter.update((c) => c + 1);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);
  }

  protected cancelEditProject(): void {
    this.editingProject.set(null);
    this.projectEditorResetCounter.update((c) => c + 1);
  }

  protected async saveProject(payload: ProjectUpsertPayload): Promise<void> {
    this.saving.set(true);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);

    try {
      const current = this.editingProject();
      const saved =
        current !== null
          ? await this.adminApi.updateProject(current.id, payload)
          : await this.adminApi.createProject(payload);
      if (saved) {
        this.projects.update((items) =>
          current !== null
            ? items.map((item) => (item.id === saved.id ? saved : item))
            : [saved, ...items.filter((item) => item.id !== saved.id)],
        );
      }
      this.editingProject.set(null);
      this.projectEditorResetCounter.update((c) => c + 1);
      const reloaded = await this.loadProjects();
      if (reloaded) {
        this.feedbackMessage.set(this.i18n.t().adminSaved);
      }
    } catch (err) {
      await this.handleApiError(err);
    } finally {
      this.saving.set(false);
    }
  }

  protected async deleteProject(project: AdminProjectRecord): Promise<void> {
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);
    try {
      await this.adminApi.deleteProject(project.id);
      this.projects.update((items) => items.filter((item) => item.id !== project.id));
      if (this.editingProject()?.id === project.id) {
        this.editingProject.set(null);
        this.projectEditorResetCounter.update((c) => c + 1);
      }
      const reloaded = await this.loadProjects();
      if (reloaded) {
        this.feedbackMessage.set(this.i18n.t().adminSaved);
      }
    } catch (err) {
      await this.handleApiError(err);
    }
  }

  protected async saveProfile(profile: ProfileConfig): Promise<void> {
    this.saving.set(true);
    this.feedbackMessage.set(null);
    this.errorMessage.set(null);

    try {
      await this.adminApi.updateProfile(profile);
      const refreshed = await this.runtimeConfig.refresh();
      if (refreshed) {
        this.feedbackMessage.set(this.i18n.t().adminSaved);
      } else {
        this.errorMessage.set(this.i18n.t().adminSaveError);
      }
    } catch (err) {
      await this.handleApiError(err);
    } finally {
      this.saving.set(false);
    }
  }

  protected async logout(): Promise<void> {
    try {
      await this.auth.logout();
    } catch {
      this.auth.clearSession();
    } finally {
      await this.router.navigateByUrl('/admin/login');
    }
  }

  private async loadPosts(): Promise<boolean> {
    try {
      this.posts.set(await this.adminApi.listPosts());
      return true;
    } catch (err) {
      await this.handleApiError(err);
      return false;
    }
  }

  private async loadProjects(): Promise<boolean> {
    try {
      this.projects.set(await this.adminApi.listProjects());
      return true;
    } catch (err) {
      await this.handleApiError(err);
      return false;
    }
  }

  private async handleApiError(err: unknown): Promise<void> {
    if (err instanceof HttpErrorResponse && err.status === 401) {
      this.auth.clearSession();
      if (!this.redirectingToLogin) {
        this.redirectingToLogin = true;
        try {
          const navigated = await this.router.navigateByUrl('/admin/login');
          if (!navigated) {
            this.redirectingToLogin = false;
          }
        } catch {
          this.redirectingToLogin = false;
        }
      }
      return;
    }
    this.errorMessage.set(resolveAdminErrorMessage(err, this.i18n.t()));
  }
}
