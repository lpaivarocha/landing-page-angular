import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface AuthResponse {
  authenticated: boolean;
  username?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly authState = signal(false);
  private readonly userState = signal<string | null>(null);

  readonly authenticated = this.authState.asReadonly();
  readonly username = this.userState.asReadonly();

  async checkSession(): Promise<boolean> {
    try {
      const res = await firstValueFrom(this.http.get<AuthResponse>('/api/auth/me'));
      const ok = Boolean(res?.authenticated);
      this.authState.set(ok);
      this.userState.set(ok ? (res.username ?? null) : null);
      return ok;
    } catch {
      this.authState.set(false);
      this.userState.set(null);
      return false;
    }
  }

  async login(username: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<AuthResponse>('/api/auth/login', { username, password }),
    );
    this.authState.set(Boolean(res?.authenticated));
    this.userState.set(res?.username ?? username);
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post<AuthResponse>('/api/auth/logout', {}));
    } finally {
      this.authState.set(false);
      this.userState.set(null);
    }
  }
}
