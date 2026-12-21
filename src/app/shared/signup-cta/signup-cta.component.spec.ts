import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LoggingService } from '../../core/services/logging.service';
import { SignupCtaComponent } from './signup-cta.component';

describe('SignupCtaComponent', () => {
  const loggedIn = signal<boolean | null>(null);
  const login = vi.fn();
  const logEvent = vi.fn();
  let fixture: ComponentFixture<SignupCtaComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    loggedIn.set(null);
    login.mockClear();
    logEvent.mockClear();
    TestBed.configureTestingModule({
      imports: [SignupCtaComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: loggedIn, login } },
        { provide: LoggingService, useValue: { logEvent } },
      ],
    });
    fixture = TestBed.createComponent(SignupCtaComponent);
    fixture.componentRef.setInput('page', 'orcaslicer');
    fixture.detectChanges();
  });

  it('opens sign-up and returns to the prints page, where the welcome flow starts', () => {
    host().querySelector<HTMLButtonElement>('button')!.click();

    expect(login).toHaveBeenCalledWith('/prints', {
      signup: true,
      source: 'landing',
    });
    expect(logEvent).toHaveBeenCalledWith('SignupCta_Clicked', {
      page: 'orcaslicer',
    });
  });

  it('links a signed-in visitor to their prints instead', () => {
    loggedIn.set(true);
    fixture.detectChanges();

    expect(host().querySelector('button')).toBeNull();
    expect(host().querySelector('a')?.getAttribute('href')).toBe('/prints');
  });
});
