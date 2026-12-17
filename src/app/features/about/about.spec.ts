import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AboutComponent } from './about';
import { RuntimeConfigService } from '../../core/services/runtime-config.service';
import { EMPTY_PROFILE_CONFIG, ProfileConfig } from '../../core/models/profile-config.model';

describe('AboutComponent (AC-05, AC-06)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders circular avatar and icon-only LinkedIn/GitHub links with accessible labels', async () => {
    const configSignal = signal<ProfileConfig>({
      displayName: 'Dev Example',
      avatarUrl: 'https://github.com/example.png',
      role: { 'fr-CA': 'Developpeur IA' },
      bio: { 'fr-CA': 'Paragraphe 1 **gras**\n\n- Item A\n- Item B' },
      socialLinks: {
        linkedin: 'https://www.linkedin.com/in/example',
        github: 'https://github.com/example',
      },
    });

    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [{ provide: RuntimeConfigService, useValue: { config: configSignal } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AboutComponent);
    fixture.detectChanges();

    const bioEl = fixture.nativeElement.querySelector('[data-testid="about-bio"]') as HTMLElement;
    expect(bioEl.querySelector('strong')?.textContent).toBe('gras');
    expect(bioEl.querySelectorAll('ul li').length).toBe(2);

    const avatar = fixture.nativeElement.querySelector(
      '[data-testid="about-avatar"]',
    ) as HTMLImageElement | null;
    expect(avatar).not.toBeNull();
    expect(avatar?.getAttribute('src')).toBe('https://github.com/example.png');
    expect(avatar?.getAttribute('alt')).toBe('Dev Example');

    const linkedin = fixture.nativeElement.querySelector(
      '[data-testid="link-linkedin"]',
    ) as HTMLAnchorElement | null;
    const github = fixture.nativeElement.querySelector(
      '[data-testid="link-github"]',
    ) as HTMLAnchorElement | null;

    expect(linkedin?.getAttribute('href')).toBe('https://www.linkedin.com/in/example');
    expect(linkedin?.getAttribute('target')).toBe('_blank');
    expect(linkedin?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(linkedin?.getAttribute('aria-label')).toBe('LinkedIn');
    expect(linkedin?.textContent?.trim()).toBe('');
    expect(linkedin?.querySelector('svg.social-icon')).not.toBeNull();

    expect(github?.getAttribute('href')).toBe('https://github.com/example');
    expect(github?.getAttribute('target')).toBe('_blank');
    expect(github?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(github?.getAttribute('aria-label')).toBe('GitHub');
    expect(github?.textContent?.trim()).toBe('');
    expect(github?.querySelector('svg.social-icon')).not.toBeNull();
  });

  it('omits avatar and missing links safely when config is partial (only GitHub configured)', async () => {
    const configSignal = signal<ProfileConfig>({
      displayName: 'Dev Example',
      role: {},
      bio: {},
      socialLinks: {
        github: 'https://github.com/example',
      },
    });

    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [{ provide: RuntimeConfigService, useValue: { config: configSignal } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AboutComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="about-avatar"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="link-linkedin"]')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="link-github"]')?.getAttribute('href'),
    ).toBe('https://github.com/example');
    expect(fixture.nativeElement.querySelector('[data-testid="no-links"]')).toBeNull();
  });

  it('omits missing links safely without breaking when config is empty', async () => {
    const configSignal = signal<ProfileConfig>(EMPTY_PROFILE_CONFIG);

    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [{ provide: RuntimeConfigService, useValue: { config: configSignal } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AboutComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="about-avatar"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="link-linkedin"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="link-github"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="no-links"]')).not.toBeNull();
  });
});
