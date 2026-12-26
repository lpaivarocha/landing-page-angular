import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { CONTENT_PROVIDER } from '../../../core/ports/content-provider.port';
import { I18nService } from '../../../core/services/i18n.service';
import { PostRecord, ResolvedPost, resolvePostForLocale } from '../../../core/models/post.model';

interface PostsLoadState {
  status: 'loading' | 'loaded' | 'error';
  items: PostRecord[];
}

@Component({
  selector: 'app-post-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './post-list.html',
  styleUrl: './post-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostListComponent {
  private readonly contentProvider = inject(CONTENT_PROVIDER);
  protected readonly i18n = inject(I18nService);

  private readonly state = toSignal(
    this.contentProvider.listPosts().pipe(
      map((items): PostsLoadState => ({ status: 'loaded', items })),
      catchError(() => of<PostsLoadState>({ status: 'error', items: [] })),
    ),
    { initialValue: { status: 'loading', items: [] } as PostsLoadState },
  );

  protected readonly loadStatus = computed(() => this.state().status);

  protected readonly posts = computed<ResolvedPost[]>(() => {
    const { status, items } = this.state();
    if (status !== 'loaded') {
      return [];
    }
    const locale = this.i18n.locale();
    return items
      .map((record) => resolvePostForLocale(record, locale))
      .filter((post): post is ResolvedPost => post !== null);
  });
}
