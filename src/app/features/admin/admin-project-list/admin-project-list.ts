import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { I18nService } from '../../../core/services/i18n.service';
import { AdminProjectRecord } from '../../../core/models/project.model';

@Component({
  selector: 'app-admin-project-list',
  standalone: true,
  templateUrl: './admin-project-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminProjectListComponent {
  protected readonly i18n = inject(I18nService);

  readonly projects = input.required<AdminProjectRecord[]>();
  readonly edit = output<AdminProjectRecord>();
  readonly deleteConfirmed = output<AdminProjectRecord>();

  protected readonly confirmDeleteId = signal<number | null>(null);

  protected requestDelete(projectId: number): void {
    this.confirmDeleteId.set(projectId);
  }

  protected cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  protected confirmDelete(project: AdminProjectRecord): void {
    this.confirmDeleteId.set(null);
    this.deleteConfirmed.emit(project);
  }
}
