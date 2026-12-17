import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HeaderComponent } from './header';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { EMPTY_PROFILE_CONFIG } from '../../../core/models/profile-config.model';

describe('HeaderComponent (AC-01, AC-02, AC-07)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('opens language dropdown with Português, Français, English and flags, and updates locale', async () => {
    const authState = signal(false);

    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: RuntimeConfigService, useValue: { config: signal(EMPTY_PROFILE_CONFIG) } },
        { provide: AuthService, useValue: { authenticated: authState.asReadonly() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector(
      '[data-testid="locale-trigger"]',
    ) as HTMLButtonElement;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent?.trim()).toBe('Français');

    trigger.click();
    fixture.detectChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const options = Array.from(
      fixture.nativeElement.querySelectorAll('.locale-option'),
    ) as HTMLButtonElement[];
    expect(options.map((opt) => opt.textContent?.trim())).toEqual([
      'Português',
      'Français',
      'English',
    ]);
    expect(options.every((opt) => opt.querySelector('svg.flag-icon') !== null)).toBe(true);
    expect(options[1].getAttribute('aria-current')).toBe('true');

    // Select Português
    options[0].click();
    fixture.detectChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent?.trim()).toBe('Português');
    expect(fixture.nativeElement.textContent).toContain('Sobre mim');
    expect(fixture.nativeElement.querySelector('nav')?.getAttribute('aria-label')).toBe(
      'Navegação principal',
    );
  });

  it('closes language dropdown on outside click and Escape key, keeping it open on inside container click', async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: RuntimeConfigService, useValue: { config: signal(EMPTY_PROFILE_CONFIG) } },
        { provide: AuthService, useValue: { authenticated: signal(false).asReadonly() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector(
      '[data-testid="locale-trigger"]',
    ) as HTMLButtonElement;

    // Open menu
    trigger.click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    // Click inside menu container (not on option) keeps menu open
    const menu = fixture.nativeElement.querySelector('.locale-menu') as HTMLElement;
    menu.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    // Click outside dropdown closes menu
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('.locale-menu')).toBeNull();

    // Re-open and press Escape -> closes menu and restores focus to trigger
    trigger.click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('.locale-menu')).toBeNull();
  });

  it('renders icon-only theme switcher defaulting to system and toggles dark/light', async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: RuntimeConfigService, useValue: { config: signal(EMPTY_PROFILE_CONFIG) } },
        { provide: AuthService, useValue: { authenticated: signal(false).asReadonly() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HeaderComponent);
    const themeService = TestBed.inject(ThemeService);
    fixture.detectChanges();

    const systemBtn = fixture.nativeElement.querySelector(
      '[data-testid="theme-system"]',
    ) as HTMLButtonElement;
    const darkBtn = fixture.nativeElement.querySelector(
      '[data-testid="theme-dark"]',
    ) as HTMLButtonElement;
    const lightBtn = fixture.nativeElement.querySelector(
      '[data-testid="theme-light"]',
    ) as HTMLButtonElement;

    expect(systemBtn.getAttribute('aria-pressed')).toBe('true');
    expect(systemBtn.textContent?.trim()).toBe('');
    expect(systemBtn.querySelector('svg.theme-icon')).not.toBeNull();

    lightBtn.click();
    fixture.detectChanges();
    expect(themeService.theme()).toBe('light');
    expect(lightBtn.getAttribute('aria-pressed')).toBe('true');

    darkBtn.click();
    fixture.detectChanges();
    expect(themeService.theme()).toBe('dark');
    expect(darkBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('hides Admin link for anonymous visitors and shows it only when authenticated', async () => {
    const authState = signal(false);

    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: RuntimeConfigService, useValue: { config: signal(EMPTY_PROFILE_CONFIG) } },
        { provide: AuthService, useValue: { authenticated: authState.asReadonly() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a[href*="/admin"]')).toBeNull();

    authState.set(true);
    fixture.detectChanges();

    const adminLink = fixture.nativeElement.querySelector('[data-testid="nav-admin"]');
    expect(adminLink).not.toBeNull();
    expect(adminLink?.getAttribute('href')).toBe('/admin');
  });
});
