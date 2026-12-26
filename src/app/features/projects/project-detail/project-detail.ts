import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { PROJECT_PROVIDER } from '../../../core/ports/project-provider.port';
import { I18nService } from '../../../core/services/i18n.service';
import {
  ProjectLifecycleStatus,
  ProjectRecord,
  resolveProjectForLocale,
} from '../../../core/models/project.model';
import { renderMarkdownToSafeHtml } from '../../../core/utils/markdown.util';

interface ProjectDetailState {
  status: 'loading' | 'loaded' | 'error';
  item: ProjectRecord | null;
}

@Component({
  selector: 'app-project-detail',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './project-detail.html',
  styleUrl: './project-detail.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly projectProvider = inject(PROJECT_PROVIDER);
  protected readonly i18n = inject(I18nService);

  private readonly state = toSignal(
    this.route.paramMap.pipe(
      switchMap((params) =>
        this.projectProvider.getProjectBySlug(params.get('slug') ?? '').pipe(
          map((item): ProjectDetailState => ({ status: 'loaded', item })),
          startWith<ProjectDetailState>({ status: 'loading', item: null }),
          catchError(() => of<ProjectDetailState>({ status: 'error', item: null })),
        ),
      ),
    ),
    { initialValue: { status: 'loading', item: null } as ProjectDetailState },
  );

  protected readonly loadStatus = computed(() => this.state().status);

  protected readonly project = computed(() => {
    const { status, item } = this.state();
    if (status !== 'loaded' || !item) {
      return null;
    }
    return resolveProjectForLocale(item, this.i18n.locale());
  });

  protected readonly isFallbackLocale = computed(() => {
    const resolved = this.project();
    return resolved !== null && resolved.resolvedLocale !== this.i18n.locale();
  });

  protected readonly renderedHtml = computed(() => {
    const resolved = this.project();
    return resolved ? renderMarkdownToSafeHtml(resolved.content) : '';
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
