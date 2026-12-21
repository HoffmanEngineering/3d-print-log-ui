import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { provideAppRouter } from '../../app.routes';
import { AuthService } from '../services/auth.service';
import { isSlicerHandoff } from './slicer-handoff';

describe('isSlicerHandoff', () => {
  it.each([
    ['/prints/new/cura?cura_version=5.8&settingId=1', true],
    ['/prints/new/edit?settingId=1&cura_version=5.8', true],
    ['/prints/new/edit?cura_version=5.8#top', true],
    ['/prints/new/edit', false],
    ['/prints/new/edit?onboarding=1', false],
    ['/prints?cura_version=5.8', false],
    ['/', false],
  ])('%s -> %s', (url, expected) => {
    expect(isSlicerHandoff(url)).toBe(expected);
  });

  it('recognizes the URL the guard sees after the real routes redirect it', async () => {
    const login = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideAppRouter(),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated$: of(false),
            isLoggedIn: () => false,
            hasSignedInBefore: () => false,
            login,
          },
        },
      ],
    });

    await TestBed.inject(Router).navigateByUrl(
      '/prints/new/cura?cura_version=5.8&settingId=1'
    );

    expect(login).toHaveBeenCalledWith(
      '/prints/new/edit?cura_version=5.8&settingId=1',
      { signup: true, source: 'slicer' }
    );
  });
});
