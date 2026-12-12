import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';
import { ContentProvider } from '../ports/content-provider.port';
import { PostRecord } from '../models/post.model';

@Injectable()
export class StaticJsonContentProvider implements ContentProvider {
  private readonly http = inject(HttpClient);
  private postsCache$?: Observable<PostRecord[]>;

  listPosts(): Observable<PostRecord[]> {
    if (!this.postsCache$) {
      this.postsCache$ = this.http.get<PostRecord[]>('/content/posts.json').pipe(
        map((posts) =>
          [...(Array.isArray(posts) ? posts : [])].sort((a, b) =>
            (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''),
          ),
        ),
        catchError(() => of([])),
        shareReplay(1),
      );
    }
    return this.postsCache$;
  }

  getPostBySlug(slug: string): Observable<PostRecord | null> {
    return this.listPosts().pipe(
      map((posts) => posts.find((post) => post.slug === slug) ?? null),
    );
  }
}
