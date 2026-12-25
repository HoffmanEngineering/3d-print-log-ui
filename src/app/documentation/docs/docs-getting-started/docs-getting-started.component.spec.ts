import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from 'src/app/core/services/auth.service';
import { LoggingService } from 'src/app/core/services/logging.service';
import { DocsGettingStartedComponent } from './docs-getting-started.component';

describe('DocsGettingStartedComponent', () => {
  const setup = (loggedIn: boolean) => {
    const login = vi.fn();
    TestBed.configureTestingModule({
      imports: [DocsGettingStartedComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { isLoggedIn: signal(loggedIn), login },
        },
        { provide: LoggingService, useValue: { logEvent: vi.fn() } },
      ],
    });
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockResolvedValue(true);
    const fixture = TestBed.createComponent(DocsGettingStartedComponent);
    fixture.detectChanges();
    const buttons = (
      fixture.nativeElement as HTMLElement
    ).querySelectorAll<HTMLButtonElement>('.primary-cta');
    return { login, navigate, buttons };
  };

  it('signs up from both buttons and returns to /prints, not to this page', () => {
    const { login, buttons } = setup(false);
    expect(buttons.length).toBe(2);
    buttons.forEach((b) => b.click());

    expect(login.mock.calls).toEqual([
      ['/prints', { signup: true, source: 'docs' }],
      ['/prints', { signup: true, source: 'docs' }],
    ]);
  });

  it('takes a signed-in reader to their prints', () => {
    const { login, navigate, buttons } = setup(true);
    buttons[0].click();

    expect(navigate).toHaveBeenCalledWith('/prints');
    expect(login).not.toHaveBeenCalled();
  });
});
