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

  it('switches language via pill buttons (PT, FR, EN) with globe icon and updates aria-pressed and nav labels', async () => {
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

    expect(fixture.nativeElement.querySelector('svg.globe-icon')).not.toBeNull();

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('.locale-btn'),
    ) as HTMLButtonElement[];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['PT', 'FR', 'EN']);
    expect(buttons[2].getAttribute('aria-pressed')).toBe('true');

    // Select PT
    buttons[0].click();
    fixture.detectChanges();

    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Sobre mim');
    expect(fixture.nativeElement.querySelector('nav')?.getAttribute('aria-label')).toBe(
      'Navegação principal',
    );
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

  it('renders main navigation in order Posts, Projects (/projects), About', async () => {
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

    const navLinks = Array.from(
      fixture.nativeElement.querySelectorAll('nav .nav-link'),
    ) as HTMLAnchorElement[];
    expect(navLinks.map((a) => a.getAttribute('href'))).toEqual(['/', '/projects', '/about']);
    expect(navLinks[1].getAttribute('data-testid')).toBe('nav-projects');
  });

  it('toggles mobile hamburger menu and closes it when selecting a navigation link', async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([{ path: 'projects', component: HeaderComponent }]),
        { provide: RuntimeConfigService, useValue: { config: signal(EMPTY_PROFILE_CONFIG) } },
        { provide: AuthService, useValue: { authenticated: signal(false).asReadonly() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();

    const toggleBtn = fixture.nativeElement.querySelector(
      '[data-testid="mobile-menu-toggle"]',
    ) as HTMLButtonElement;
    const nav = fixture.nativeElement.querySelector('nav') as HTMLElement;

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(nav.classList.contains('open')).toBe(false);

    toggleBtn.click();
    fixture.detectChanges();
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(nav.classList.contains('open')).toBe(true);

    const projectsLink = fixture.nativeElement.querySelector(
      '[data-testid="nav-projects"]',
    ) as HTMLAnchorElement;
    projectsLink.click();
    fixture.detectChanges();
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(nav.classList.contains('open')).toBe(false);
  });
});
