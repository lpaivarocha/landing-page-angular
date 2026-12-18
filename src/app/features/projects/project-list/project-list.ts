import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { PROJECT_PROVIDER } from '../../../core/ports/project-provider.port';
import { I18nService } from '../../../core/services/i18n.service';
import {
  ProjectLifecycleStatus,
  ProjectRecord,
  ResolvedProject,
  resolveProjectForLocale,
} from '../../../core/models/project.model';

interface ProjectsLoadState {
  status: 'loading' | 'loaded' | 'error';
  items: ProjectRecord[];
}

@Component({
  selector: 'app-project-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './project-list.html',
  styleUrl: './project-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectListComponent {
  private readonly projectProvider = inject(PROJECT_PROVIDER);
  protected readonly i18n = inject(I18nService);

  private readonly state = toSignal(
    this.projectProvider.listProjects().pipe(
      map((items): ProjectsLoadState => ({ status: 'loaded', items })),
      catchError(() => of<ProjectsLoadState>({ status: 'error', items: [] })),
    ),
    { initialValue: { status: 'loading', items: [] } as ProjectsLoadState },
  );

  protected readonly loadStatus = computed(() => this.state().status);

  protected readonly projects = computed<ResolvedProject[]>(() => {
    const { status, items } = this.state();
    if (status !== 'loaded') {
      return [];
    }
    const locale = this.i18n.locale();
    return items
      .map((record) => resolveProjectForLocale(record, locale))
      .filter((project): project is ResolvedProject => project !== null);
  });

  protected statusLabel(status: ProjectLifecycleStatus): string {
    const t = this.i18n.t();
    switch (status) {
      case 'production':
        return t.projectStatusProduction;
      case 'open-source':
        return t.projectStatusOpenSource;
      case 'in-progress':
        return t.projectStatusInProgress;
      case 'archived':
        return t.projectStatusArchived;
    }
  }
}
