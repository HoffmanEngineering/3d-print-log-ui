import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LoggingService } from '../../core/services/logging.service';

/**
 * The sign-up button on public landing pages. A signed-in visitor gets a link to their prints
 * instead. Prerendered as the sign-up button, since nobody is signed in at build time.
 */
@Component({
  selector: 'app-signup-cta',
  imports: [MatButtonModule, RouterLink],
  template: `
    @if (auth.isLoggedIn()) {
      <a mat-flat-button color="primary" routerLink="/prints">
        Go to your prints
      </a>
    } @else {
      <button
        type="button"
        mat-flat-button
        color="primary"
        data-cy="signup-cta"
        (click)="signUp()"
      >
        Create a free account
      </button>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignupCtaComponent {
  protected readonly auth = inject(AuthService);
  private readonly logging = inject(LoggingService);

  /** The landing page's route, such as `orcaslicer`, for telemetry. */
  readonly page = input.required<string>();

  protected signUp(): void {
    this.logging.logEvent('SignupCta_Clicked', { page: this.page() });
    this.auth.login('/prints', { signup: true, source: 'landing' });
  }
}
