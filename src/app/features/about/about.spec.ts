import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AboutComponent } from './about';
import { RuntimeConfigService } from '../../core/services/runtime-config.service';
import { EMPTY_PROFILE_CONFIG, ProfileConfig } from '../../core/models/profile-config.model';

describe('AboutComponent (AC-03)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders LinkedIn and GitHub links with safe external attributes from external config', async () => {
    const configSignal = signal<ProfileConfig>({
      displayName: 'Dev Example',
      role: { 'fr-CA': 'Developpeur IA' },
      bio: { 'fr-CA': 'Bio test' },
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

    const linkedin = fixture.nativeElement.querySelector(
      '[data-testid="link-linkedin"]',
    ) as HTMLAnchorElement | null;
    const github = fixture.nativeElement.querySelector(
      '[data-testid="link-github"]',
    ) as HTMLAnchorElement | null;

    expect(linkedin?.getAttribute('href')).toBe('https://www.linkedin.com/in/example');
    expect(linkedin?.getAttribute('target')).toBe('_blank');
    expect(linkedin?.getAttribute('rel')).toBe('noopener noreferrer');

    expect(github?.getAttribute('href')).toBe('https://github.com/example');
    expect(github?.getAttribute('target')).toBe('_blank');
    expect(github?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('omits missing links safely when config is partial (only GitHub configured)', async () => {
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

    expect(fixture.nativeElement.querySelector('[data-testid="link-linkedin"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="link-github"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="no-links"]')).not.toBeNull();
  });
});
