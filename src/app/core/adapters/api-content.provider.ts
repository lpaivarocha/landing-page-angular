import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { ContentProvider } from '../ports/content-provider.port';
import { PostRecord } from '../models/post.model';

@Injectable({ providedIn: 'root' })
export class ApiContentProvider implements ContentProvider {
  private readonly http = inject(HttpClient);

  listPosts(): Observable<PostRecord[]> {
    return this.http.get<PostRecord[]>('/api/posts').pipe(
      map((posts) =>
        [...(Array.isArray(posts) ? posts : [])].sort((a, b) =>
          (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''),
        ),
      ),
      catchError(() => of([])),
    );
  }

  getPostBySlug(slug: string): Observable<PostRecord | null> {
    const cleanSlug = slug.trim();
    if (!cleanSlug) {
      return of(null);
    }
    return this.http
      .get<PostRecord>(`/api/posts/${encodeURIComponent(cleanSlug)}`)
      .pipe(catchError(() => of(null)));
  }
}
