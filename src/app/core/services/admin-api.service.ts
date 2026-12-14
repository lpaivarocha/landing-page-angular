import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AdminPostRecord, PostStatus } from '../models/post.model';
import { ProfileConfig } from '../models/profile-config.model';
import { SupportedLocale } from '../models/locale.model';

export interface PostUpsertPayload {
  slug: string;
  status: PostStatus;
  publishedAt: string;
  tags: string[];
  translations: Partial<
    Record<
      SupportedLocale,
      {
        title: string;
        summary: string;
        content: string;
      }
    >
  >;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);

  listPosts(): Promise<AdminPostRecord[]> {
    return firstValueFrom(this.http.get<AdminPostRecord[]>('/api/admin/posts'));
  }

  createPost(payload: PostUpsertPayload): Promise<AdminPostRecord> {
    return firstValueFrom(this.http.post<AdminPostRecord>('/api/admin/posts', payload));
  }

  updatePost(id: number, payload: PostUpsertPayload): Promise<AdminPostRecord> {
    return firstValueFrom(this.http.put<AdminPostRecord>(`/api/admin/posts/${id}`, payload));
  }

  deletePost(id: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/posts/${id}`));
  }

  updateProfile(profile: ProfileConfig): Promise<ProfileConfig> {
    return firstValueFrom(this.http.put<ProfileConfig>('/api/admin/profile', profile));
  }
}
