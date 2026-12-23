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
    document.head
      .querySelectorAll('script[data-umami-loader="true"]')
      .forEach((node) => node.remove());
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
    expect(titleService.getTitle()).toBe('Dev Log');
    expect(checkSession).toHaveBeenCalledTimes(1);

    configSignal.set({
      ...EMPTY_PROFILE_CONFIG,
      displayName: 'Example Dev',
    });
    fixture.detectChanges();

    expect(footer?.textContent?.trim()).toBe(`© ${year} Example Dev`);
    expect(titleService.getTitle()).toBe('Example Dev · Dev Log');
  });

  it('injects Umami analytics script once when valid HTTPS analytics config is present and ignores non-HTTPS URLs', async () => {
    const configSignal = signal<ProfileConfig>({
      ...EMPTY_PROFILE_CONFIG,
      analytics: {
        websiteId: '00000000-0000-0000-0000-000000000000',
        scriptUrl: 'http://analytics.example.com/script.js',
      },
    });

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: RuntimeConfigService, useValue: { config: configSignal.asReadonly() } },
        {
          provide: AuthService,
          useValue: {
            authenticated: signal(false).asReadonly(),
            checkSession: vi.fn().mockResolvedValue(false),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(document.head.querySelector('script[data-umami-loader="true"]')).toBeNull();

    configSignal.set({
      ...EMPTY_PROFILE_CONFIG,
      analytics: {
        websiteId: '00000000-0000-0000-0000-000000000000',
        scriptUrl: 'https://analytics.example.com/script.js',
      },
    });
    fixture.detectChanges();

    const scripts = document.head.querySelectorAll('script[data-umami-loader="true"]');
    expect(scripts.length).toBe(1);
    const scriptEl = scripts[0] as HTMLScriptElement;
    expect(scriptEl.defer).toBe(true);
    expect(scriptEl.src).toBe('https://analytics.example.com/script.js');
    expect(scriptEl.getAttribute('data-website-id')).toBe('00000000-0000-0000-0000-000000000000');

    // Subsequent config updates must not inject duplicate script tags
    configSignal.set({
      ...EMPTY_PROFILE_CONFIG,
      displayName: 'Updated Dev',
      analytics: {
        websiteId: '00000000-0000-0000-0000-000000000000',
        scriptUrl: 'https://analytics.example.com/script.js',
      },
    });
    fixture.detectChanges();
    expect(document.head.querySelectorAll('script[data-umami-loader="true"]').length).toBe(1);
  });
});
