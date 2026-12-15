import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { I18nService } from '../../../core/services/i18n.service';
import { AdminPostRecord } from '../../../core/models/post.model';

@Component({
  selector: 'app-admin-post-list',
  standalone: true,
  templateUrl: './admin-post-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPostListComponent {
  protected readonly i18n = inject(I18nService);

  readonly posts = input.required<AdminPostRecord[]>();
  readonly edit = output<AdminPostRecord>();
  readonly deleteConfirmed = output<AdminPostRecord>();

  protected readonly confirmDeleteId = signal<number | null>(null);

  protected requestDelete(postId: number): void {
    this.confirmDeleteId.set(postId);
  }

  protected cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  protected confirmDelete(post: AdminPostRecord): void {
    this.confirmDeleteId.set(null);
    this.deleteConfirmed.emit(post);
  }
}
