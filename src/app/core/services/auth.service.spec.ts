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
});
