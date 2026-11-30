import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { CAN_PURCHASE_PRO } from '../../../core/pricing/pro-purchase';
import { SubscriptionService } from '../../../core/services/subscription.service';
import { YearRecap } from '../../../core/types/year-recap';
import { FeaturedPrintPickerComponent } from '../../outro/featured-print-picker.component';
import { GoalFormComponent } from '../../outro/goal-form.component';
import { SharePanelComponent } from '../../outro/share-panel.component';
import { RecapSlideBase } from '../recap-slide-base';

/**
 * The last slide: the print of the year, next year's goals, sharing, and the supporter line
 * (thanks for Pro members, an ask for everyone else where Pro can be bought).
 */
@Component({
  selector: 'app-recap-outro-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    FeaturedPrintPickerComponent,
    GoalFormComponent,
    SharePanelComponent,
  ],
  styleUrl: '../slide.scss',
  styles: `
    :host {
      justify-content: flex-start;
      gap: 1.25rem;
      user-select: text;
      cursor: auto;
    }
    .supporter {
      margin: 0;
      padding-block: 1.25rem 0.5rem;
      border-block-start: 2px solid var(--app-recap-track);
      font-size: 0.9375rem;
      line-height: 1.5;
      color: var(--app-recap-muted);
    }
    .supporter a {
      color: var(--app-recap-accent);
    }
  `,
  template: `
    <p class="context">That's a wrap</p>
    <h2 class="lead">That was your {{ recap().year }}.</h2>
    <p class="body">
      {{ whole(stats().printCount) }}
      {{ stats().printCount === 1 ? 'print' : 'prints' }} on the record.
      @if (offerGoals()) {
        Pick your print of the year, set a few goals for
        {{ recap().year + 1 }}, and share it if you like.
      } @else {
        Pick your print of the year, and share it if you like.
      }
    </p>

    <app-recap-featured-print-picker
      [recap]="recap()"
      (recapChange)="recapChange.emit($event)"
    />
    @if (offerGoals()) {
      <app-recap-goal-form [recap]="recap()" />
    }
    <app-recap-share-panel
      [recap]="recap()"
      (recapChange)="recapChange.emit($event)"
    />

    <p class="supporter" data-cy="recap-supporter">
      @if (isPro()) {
        Thank you for supporting 3D Print Log with Pro this year. It keeps the
        site running, ad-free for you, and growing.
      } @else if (canPurchasePro) {
        3D Print Log is built by one maker. If it helped your year,
        <a routerLink="/subscription">Pro</a> keeps it going and takes the ads
        away.
      } @else {
        Share 3D Print Log with a friend, and happy printing in
        {{ recap().year + 1 }}.
      }
    </p>
  `,
})
export class OutroSlideComponent extends RecapSlideBase {
  /** A new print of the year, or new visibility. */
  readonly recapChange = output<YearRecap>();

  protected readonly isPro = inject(SubscriptionService).isPro;
  protected readonly canPurchasePro = inject(CAN_PURCHASE_PRO);

  /** Goals for next year, while next year hasn't passed: not when an old recap is reopened. */
  protected readonly offerGoals = computed(
    () => this.recap().year + 1 >= new Date().getFullYear()
  );
}
