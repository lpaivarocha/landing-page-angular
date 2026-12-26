import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { CONTENT_PROVIDER } from '../../../core/ports/content-provider.port';
import { I18nService } from '../../../core/services/i18n.service';
import { PostRecord, resolvePostForLocale } from '../../../core/models/post.model';
import { renderMarkdownToSafeHtml } from '../../../core/utils/markdown.util';

interface PostDetailState {
  status: 'loading' | 'loaded' | 'error';
  item: PostRecord | null;
}

@Component({
  selector: 'app-post-detail',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './post-detail.html',
  styleUrl: './post-detail.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly contentProvider = inject(CONTENT_PROVIDER);
  protected readonly i18n = inject(I18nService);

  private readonly state = toSignal(
    this.route.paramMap.pipe(
      switchMap((params) =>
        this.contentProvider.getPostBySlug(params.get('slug') ?? '').pipe(
          map((item): PostDetailState => ({ status: 'loaded', item })),
          startWith<PostDetailState>({ status: 'loading', item: null }),
          catchError(() => of<PostDetailState>({ status: 'error', item: null })),
        ),
      ),
    ),
    { initialValue: { status: 'loading', item: null } as PostDetailState },
  );

  protected readonly loadStatus = computed(() => this.state().status);

  protected readonly post = computed(() => {
    const { status, item } = this.state();
    if (status !== 'loaded' || !item) {
      return null;
    }
    return resolvePostForLocale(item, this.i18n.locale());
  });

  protected readonly isFallbackLocale = computed(() => {
    const resolved = this.post();
    return resolved !== null && resolved.resolvedLocale !== this.i18n.locale();
  });
  protected readonly renderedHtml = computed(() => {
    const resolved = this.post();
    return resolved ? renderMarkdownToSafeHtml(resolved.content) : '';
  });
}
