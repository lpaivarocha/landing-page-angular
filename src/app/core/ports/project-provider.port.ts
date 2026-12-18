import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { ProjectRecord } from '../models/project.model';

export interface ProjectProvider {
  listProjects(): Observable<ProjectRecord[]>;
  getProjectBySlug(slug: string): Observable<ProjectRecord | null>;
}

export const PROJECT_PROVIDER = new InjectionToken<ProjectProvider>('PROJECT_PROVIDER');
