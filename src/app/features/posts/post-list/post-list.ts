import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { CONTENT_PROVIDER } from '../../../core/ports/content-provider.port';
import { I18nService } from '../../../core/services/i18n.service';
import { ResolvedPost, resolvePostForLocale } from '../../../core/models/post.model';

@Component({
  selector: 'app-post-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './post-list.html',
  styleUrl: './post-list.css',
})
export class PostListComponent {
  private readonly contentProvider = inject(CONTENT_PROVIDER);
  protected readonly i18n = inject(I18nService);

  private readonly rawPosts = toSignal(
    this.contentProvider.listPosts().pipe(catchError(() => of([]))),
    { initialValue: undefined },
  );

  protected readonly isLoaded = computed(() => this.rawPosts() !== undefined);

  protected readonly posts = computed<ResolvedPost[]>(() => {
    const records = this.rawPosts();
    if (!records) {
      return [];
    }
    const locale = this.i18n.locale();
    return [...records]
      .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
      .map((record) => resolvePostForLocale(record, locale))
      .filter((post): post is ResolvedPost => post !== null);
  });
}
