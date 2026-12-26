import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface AuthResponse {
  authenticated: boolean;
  username?: string;
  requiresTwoFactor?: boolean;
  challengeToken?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly authState = signal(false);
  private readonly userState = signal<string | null>(null);

  readonly authenticated = this.authState.asReadonly();
  readonly username = this.userState.asReadonly();

  clearSession(): void {
    this.authState.set(false);
    this.userState.set(null);
  }

  async checkSession(): Promise<boolean> {
    try {
      const res = await firstValueFrom(this.http.get<AuthResponse>('/api/auth/me'));
      const ok = Boolean(res?.authenticated);
      this.authState.set(ok);
      this.userState.set(ok ? (res.username ?? null) : null);
      return ok;
    } catch {
      this.clearSession();
      return false;
    }
  }

  async login(username: string, password: string): Promise<AuthResponse> {
    const res = await firstValueFrom(
      this.http.post<AuthResponse>('/api/auth/login', { username, password }),
    );
    if (res?.requiresTwoFactor) {
      this.clearSession();
      return res;
    }
    const ok = Boolean(res?.authenticated);
    this.authState.set(ok);
    this.userState.set(ok ? (res?.username ?? username) : null);
    return res ?? { authenticated: false };
  }

  async verifyTwoFactor(challengeToken: string, code: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<AuthResponse>('/api/auth/verify-2fa', { challengeToken, code }),
    );
    const ok = Boolean(res?.authenticated);
    if (!ok) {
      this.clearSession();
      throw new Error('Two-factor authentication failed');
    }
    this.authState.set(true);
    this.userState.set(res.username ?? null);
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post<AuthResponse>('/api/auth/logout', {}));
    } finally {
      this.clearSession();
    }
  }
}
