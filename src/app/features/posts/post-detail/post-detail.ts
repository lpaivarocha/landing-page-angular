import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';
import { CONTENT_PROVIDER } from '../../../core/ports/content-provider.port';
import { I18nService } from '../../../core/services/i18n.service';
import { resolvePostForLocale } from '../../../core/models/post.model';
import { renderMarkdownToSafeHtml } from '../../../core/utils/markdown.util';

@Component({
  selector: 'app-post-detail',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './post-detail.html',
  styleUrl: './post-detail.css',
})
export class PostDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly contentProvider = inject(CONTENT_PROVIDER);
  protected readonly i18n = inject(I18nService);

  private readonly rawPost = toSignal(
    this.route.paramMap.pipe(
      switchMap((params) =>
        this.contentProvider
          .getPostBySlug(params.get('slug') ?? '')
          .pipe(catchError(() => of(null))),
      ),
    ),
    { initialValue: undefined },
  );

  protected readonly post = computed(() => {
    const record = this.rawPost();
    if (!record) {
      return null;
    }
    return resolvePostForLocale(record, this.i18n.locale());
  });

  protected readonly isLoaded = computed(() => this.rawPost() !== undefined);
  protected readonly isFallbackLocale = computed(() => {
    const resolved = this.post();
    return resolved !== null && resolved.resolvedLocale !== this.i18n.locale();
  });
  protected readonly renderedHtml = computed(() => {
    const resolved = this.post();
    return resolved ? renderMarkdownToSafeHtml(resolved.content) : '';
  });
}
