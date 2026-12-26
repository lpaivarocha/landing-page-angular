import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';

describe('AuthService (AC-07)', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('sets authenticated state on login and clears it on logout', async () => {
    const loginPromise = service.login('admin', 'secret');
    const loginReq = httpMock.expectOne('/api/auth/login');
    expect(loginReq.request.method).toBe('POST');
    loginReq.flush({ authenticated: true, username: 'admin' });
    await loginPromise;

    expect(service.authenticated()).toBe(true);
    expect(service.username()).toBe('admin');

    const logoutPromise = service.logout();
    const logoutReq = httpMock.expectOne('/api/auth/logout');
    expect(logoutReq.request.method).toBe('POST');
    logoutReq.flush({ authenticated: false });
    await logoutPromise;

    expect(service.authenticated()).toBe(false);
    expect(service.username()).toBeNull();
  });

  it('returns false on checkSession when /api/auth/me responds 401', async () => {
    const promise = service.checkSession();
    const req = httpMock.expectOne('/api/auth/me');
    req.flush({ error: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const ok = await promise;
    expect(ok).toBe(false);
    expect(service.authenticated()).toBe(false);
  });

  it('supports 2-step TOTP login: keeps authenticated=false on challenge and authenticates on verifyTwoFactor', async () => {
    const loginPromise = service.login('admin', 'secret');
    const loginReq = httpMock.expectOne('/api/auth/login');
    loginReq.flush({
      authenticated: false,
      requiresTwoFactor: true,
      challengeToken: 'signed-challenge-token',
    });

    const result = await loginPromise;
    expect(result.requiresTwoFactor).toBe(true);
    expect(result.challengeToken).toBe('signed-challenge-token');
    expect(service.authenticated()).toBe(false);
    expect(service.username()).toBeNull();

    const verifyPromise = service.verifyTwoFactor('signed-challenge-token', '123456');
    const verifyReq = httpMock.expectOne('/api/auth/verify-2fa');
    expect(verifyReq.request.method).toBe('POST');
    expect(verifyReq.request.body).toEqual({
      challengeToken: 'signed-challenge-token',
      code: '123456',
    });
    verifyReq.flush({ authenticated: true, username: 'admin' });
    await verifyPromise;

    expect(service.authenticated()).toBe(true);
    expect(service.username()).toBe('admin');
  });

  it('clears local session via clearSession() and even when logout request fails', async () => {
    const loginPromise = service.login('admin', 'secret');
    httpMock.expectOne('/api/auth/login').flush({ authenticated: true, username: 'admin' });
    await loginPromise;

    service.clearSession();
    expect(service.authenticated()).toBe(false);
    expect(service.username()).toBeNull();

    const reloginPromise = service.login('admin', 'secret');
    httpMock.expectOne('/api/auth/login').flush({ authenticated: true, username: 'admin' });
    await reloginPromise;

    const logoutPromise = service.logout();
    httpMock
      .expectOne('/api/auth/logout')
      .flush({ error: 'Server error' }, { status: 500, statusText: 'Internal Server Error' });

    await expect(logoutPromise).rejects.toBeTruthy();
    expect(service.authenticated()).toBe(false);
    expect(service.username()).toBeNull();
  });

  it('throws when verifyTwoFactor responds 200 with authenticated=false', async () => {
    const verifyPromise = service.verifyTwoFactor('token', '000000');
    httpMock.expectOne('/api/auth/verify-2fa').flush({ authenticated: false });

    await expect(verifyPromise).rejects.toThrow();
    expect(service.authenticated()).toBe(false);
  });
});
