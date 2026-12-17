import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { RuntimeConfigService } from './core/services/runtime-config.service';
import { AuthService } from './core/services/auth.service';
import { EMPTY_PROFILE_CONFIG, ProfileConfig } from './core/models/profile-config.model';

describe('App (AC-03, AC-04, AC-07)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders © <currentYear> <displayName> in footer, updates page title reactively, and checks auth session', async () => {
    const configSignal = signal<ProfileConfig>(EMPTY_PROFILE_CONFIG);
    const checkSession = vi.fn().mockResolvedValue(false);

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: RuntimeConfigService, useValue: { config: configSignal.asReadonly() } },
        {
          provide: AuthService,
          useValue: {
            authenticated: signal(false).asReadonly(),
            checkSession,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    const titleService = TestBed.inject(Title);
    fixture.detectChanges();

    const year = new Date().getFullYear();
    const footer = fixture.nativeElement.querySelector('[data-testid="footer-copyright"]');
    expect(footer?.textContent?.trim()).toBe(`© ${year} dev.log`);
    expect(titleService.getTitle()).toBe('Dev Log · AI & Software');
    expect(checkSession).toHaveBeenCalledTimes(1);

    configSignal.set({
      ...EMPTY_PROFILE_CONFIG,
      displayName: 'Example Dev',
    });
    fixture.detectChanges();

    expect(footer?.textContent?.trim()).toBe(`© ${year} Example Dev`);
    expect(titleService.getTitle()).toBe('Example Dev · Dev Log · AI & Software');
  });
});
