import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AdminLoginComponent } from './admin-login';
import { AuthService } from '../../../core/services/auth.service';

describe('AdminLoginComponent (AC-07)', () => {
  it('navigates to /admin on successful login', async () => {
    const loginSpy = vi.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: loginSpy } },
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

  it('displays error message on 401 or 429 login failure', async () => {
    const loginSpy = vi
      .fn()
      .mockRejectedValue(new HttpErrorResponse({ status: 429, statusText: 'Too Many Requests' }));

    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: loginSpy } },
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
