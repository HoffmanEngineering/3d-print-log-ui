import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { AuthService } from '../services/auth.service';
import { isSlicerHandoff } from '../utils/slicer-handoff';

/**
 * Lets signed-in users through; sends everyone else to log in, returning to the page. A slicer
 * hand-off opens the sign-up screen instead, because most of those visitors have no account yet,
 * unless this browser has been signed in before.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  if (environment.devAuthBypass) {
    return of(true);
  }

  const auth = inject(AuthService);
  return auth.isAuthenticated$.pipe(
    tap((loggedIn) => {
      if (!loggedIn) {
        if (isSlicerHandoff(state.url)) {
          auth.login(state.url, {
            signup: !auth.hasSignedInBefore(),
            source: 'slicer',
          });
        } else {
          auth.login(state.url);
        }
      }
    })
  );
};
