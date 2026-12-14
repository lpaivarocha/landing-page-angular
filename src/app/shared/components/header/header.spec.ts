import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HeaderComponent } from './header';
import { RuntimeConfigService } from '../../../core/services/runtime-config.service';
import { EMPTY_PROFILE_CONFIG } from '../../../core/models/profile-config.model';

describe('HeaderComponent (AC-04)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('switches language via selector buttons and updates aria-pressed and nav labels', async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: RuntimeConfigService, useValue: { config: signal(EMPTY_PROFILE_CONFIG) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('.locale-btn'),
    ) as HTMLButtonElement[];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['FR-CA', 'PT-BR', 'EN']);
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');

    buttons[1].click();
    fixture.detectChanges();

    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Sobre mim');
    expect(fixture.nativeElement.querySelector('a[href*="/admin"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('nav')?.getAttribute('aria-label')).toBe(
      'Navegação principal',
    );
  });
});
