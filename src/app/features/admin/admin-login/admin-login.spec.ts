import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AdminLoginComponent } from './admin-login';
import { AuthService } from '../../../core/services/auth.service';

describe('AdminLoginComponent (AC-06)', () => {
  it('navigates to /admin on successful 1-step login when 2FA is disabled', async () => {
    const loginSpy = vi.fn().mockResolvedValue({ authenticated: true, username: 'admin' });

    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: loginSpy, verifyTwoFactor: vi.fn() } },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(AdminLoginComponent);
    const comp = fixture.componentInstance as unknown as {
      username: string;
      password: string;
      submit: () => Promise<void>;
    };
    comp.username = 'admin';
    comp.password = 'secret12345';
    await comp.submit();

    expect(loginSpy).toHaveBeenCalledWith('admin', 'secret12345');
    expect(navSpy).toHaveBeenCalledWith('/admin');
  });

  it('transitions to 2FA step when requiresTwoFactor is returned, handles error, supports back, and verifies code', async () => {
    const loginSpy = vi.fn().mockResolvedValue({
      authenticated: false,
      requiresTwoFactor: true,
      challengeToken: 'challenge-123',
    });
    const verifySpy = vi
      .fn()
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))
      .mockResolvedValueOnce(undefined);

    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: loginSpy, verifyTwoFactor: verifySpy } },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(AdminLoginComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance as unknown as {
      username: string;
      password: string;
      totpCode: string;
      submit: () => Promise<void>;
      submitTwoFactor: () => Promise<void>;
    };
    comp.username = 'admin';
    comp.password = 'secret12345';
    await comp.submit();
    fixture.detectChanges();

    expect(navSpy).not.toHaveBeenCalled();
    const totpInput = fixture.nativeElement.querySelector(
      '[data-testid="totp-code-input"]',
    ) as HTMLInputElement | null;
    expect(totpInput).not.toBeNull();
    expect(totpInput?.getAttribute('inputmode')).toBe('numeric');
    expect(totpInput?.getAttribute('autocomplete')).toBe('one-time-code');

    // Invalid code shows error
    comp.totpCode = '000000';
    await comp.submitTwoFactor();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="login-error"]')).not.toBeNull();

    // Valid code redirects to /admin
    comp.totpCode = '123456';
    await comp.submitTwoFactor();
    fixture.detectChanges();
    expect(verifySpy).toHaveBeenLastCalledWith('challenge-123', '123456');
    expect(navSpy).toHaveBeenCalledWith('/admin');

    // Back button returns to credentials step
    const backBtn = fixture.nativeElement.querySelector(
      '[data-testid="totp-back-btn"]',
    ) as HTMLButtonElement;
    backBtn.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="two-factor-form"]')).toBeNull();
  });

  it('displays error message on 401 or 429 login failure', async () => {
    const loginSpy = vi
      .fn()
      .mockRejectedValue(new HttpErrorResponse({ status: 429, statusText: 'Too Many Requests' }));

    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: loginSpy, verifyTwoFactor: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminLoginComponent);
    const comp = fixture.componentInstance as unknown as {
      username: string;
      password: string;
      submit: () => Promise<void>;
    };
    comp.username = 'admin';
    comp.password = 'wrong';
    await comp.submit();
    fixture.detectChanges();

    const errorEl = fixture.nativeElement.querySelector('[data-testid="login-error"]');
    expect(errorEl).not.toBeNull();
  });
});
