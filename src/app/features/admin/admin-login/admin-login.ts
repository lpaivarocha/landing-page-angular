import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { I18nService } from '../../../core/services/i18n.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-login.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
