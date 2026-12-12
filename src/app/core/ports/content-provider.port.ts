import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { PostRecord } from '../models/post.model';

export interface ContentProvider {
  listPosts(): Observable<PostRecord[]>;
  getPostBySlug(slug: string): Observable<PostRecord | null>;
}

export const CONTENT_PROVIDER = new InjectionToken<ContentProvider>('CONTENT_PROVIDER');
