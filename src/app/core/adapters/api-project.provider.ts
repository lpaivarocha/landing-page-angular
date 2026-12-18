import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { ProjectProvider } from '../ports/project-provider.port';
import { ProjectRecord } from '../models/project.model';

@Injectable({ providedIn: 'root' })
export class ApiProjectProvider implements ProjectProvider {
  private readonly http = inject(HttpClient);

  listProjects(): Observable<ProjectRecord[]> {
    return this.http.get<ProjectRecord[]>('/api/projects').pipe(
      map((projects) => (Array.isArray(projects) ? projects : [])),
    );
  }

  getProjectBySlug(slug: string): Observable<ProjectRecord | null> {
    const cleanSlug = slug.trim();
    if (!cleanSlug) {
      return of(null);
    }
    return this.http
      .get<ProjectRecord>(`/api/projects/${encodeURIComponent(cleanSlug)}`)
      .pipe(catchError(() => of(null)));
  }
}
