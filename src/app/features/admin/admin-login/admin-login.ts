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
  protected totpCode = '';

  protected readonly step = signal<'credentials' | 'totp'>('credentials');
  private readonly challengeToken = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.submitting() || !this.username.trim() || !this.password) {
      return;
    }
    this.submitting.set(true);
    this.errorMessage.set(null);

    try {
      const res = await this.auth.login(this.username.trim(), this.password);
      if (res?.requiresTwoFactor && res.challengeToken) {
        this.challengeToken.set(res.challengeToken);
        this.totpCode = '';
        this.password = '';
        this.step.set('totp');
        return;
      }
      if (res?.authenticated) {
        await this.router.navigateByUrl('/admin');
      } else {
        this.errorMessage.set(this.i18n.t().adminInvalidCredentials);
      }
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

  async submitTwoFactor(): Promise<void> {
    const token = this.challengeToken();
    const cleanedCode = this.totpCode.replace(/\s+/g, '');
    if (this.submitting() || !token || !cleanedCode) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    try {
      await this.auth.verifyTwoFactor(token, cleanedCode);
      await this.router.navigateByUrl('/admin');
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 429) {
        this.errorMessage.set(this.i18n.t().adminRateLimited);
      } else {
        this.errorMessage.set(this.i18n.t().adminInvalidTwoFactorCode);
      }
    } finally {
      this.submitting.set(false);
    }
  }

  backToCredentials(): void {
    this.step.set('credentials');
    this.challengeToken.set(null);
    this.totpCode = '';
    this.errorMessage.set(null);
  }
}
