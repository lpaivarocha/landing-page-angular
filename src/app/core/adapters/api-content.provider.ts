import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { ContentProvider } from '../ports/content-provider.port';
import { PostRecord } from '../models/post.model';

@Injectable({ providedIn: 'root' })
export class ApiContentProvider implements ContentProvider {
  private readonly http = inject(HttpClient);

  listPosts(): Observable<PostRecord[]> {
    return this.http
      .get<PostRecord[]>('/api/posts')
      .pipe(map((posts) => (Array.isArray(posts) ? posts : [])));
  }

  getPostBySlug(slug: string): Observable<PostRecord | null> {
    const cleanSlug = slug.trim();
    if (!cleanSlug) {
      return of(null);
    }
    return this.http.get<PostRecord>(`/api/posts/${encodeURIComponent(cleanSlug)}`).pipe(
      catchError((err: unknown) =>
        err instanceof HttpErrorResponse && err.status === 404 ? of(null) : throwError(() => err),
      ),
    );
  }
}
