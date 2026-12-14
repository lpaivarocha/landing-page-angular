import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { I18nService } from '../../../core/services/i18n.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="admin-login card" data-testid="admin-login">
      <p class="eyebrow">Admin</p>
      <h1>{{ i18n.t().adminLoginTitle }}</h1>

      <form class="admin-form" (ngSubmit)="submit()">
        <label class="field">
          <span>{{ i18n.t().adminUsername }}</span>
          <input
            type="text"
            name="username"
            autocomplete="username"
            required
            [(ngModel)]="username"
          />
        </label>

        <label class="field">
          <span>{{ i18n.t().adminPassword }}</span>
          <input
            type="password"
            name="password"
            autocomplete="current-password"
            required
            [(ngModel)]="password"
          />
        </label>

        @if (errorMessage()) {
          <p class="form-error" data-testid="login-error">{{ errorMessage() }}</p>
        }

        <button type="submit" class="btn-primary" [disabled]="submitting()">
          {{ submitting() ? '...' : i18n.t().adminLoginButton }}
        </button>
      </form>
    </section>
  `,
})
export class AdminLoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);

  protected username = '';
  protected password = '';
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  async submit(): Promise<void> {
    if (!this.username.trim() || !this.password) {
      return;
    }
    this.submitting.set(true);
    this.errorMessage.set(null);

    try {
      await this.auth.login(this.username.trim(), this.password);
      await this.router.navigateByUrl('/admin');
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 429) {
        this.errorMessage.set(this.i18n.t().adminRateLimited);
      } else {
        this.errorMessage.set(this.i18n.t().adminInvalidCredentials);
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
