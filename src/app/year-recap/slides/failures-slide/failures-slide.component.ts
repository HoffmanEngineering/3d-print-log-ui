import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { RecapSlideBase } from '../recap-slide-base';

@Component({
  selector: 'app-recap-failures-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../slide.scss',
  template: `
    @if (stats().failures; as failures) {
      <p class="context">The spaghetti report</p>
      <p class="hero">{{ whole(failures.count) }}</p>
      <h2 class="lead">
        {{ failures.count === 1 ? 'failure' : 'failures' }}, 0 surrendered
      </h2>
      @if (rateLine(); as line) {
        <p class="body">{{ line }}</p>
      }
      <dl class="facts">
        @if (failures.failed > 0) {
          <div>
            <dt>Failed</dt>
            <dd>{{ whole(failures.failed) }}</dd>
          </div>
        }
        @if (failures.cancelled > 0) {
          <div>
            <dt>Canceled</dt>
            <dd>{{ whole(failures.cancelled) }}</dd>
          </div>
        }
        @if (failures.partial > 0) {
          <div>
            <dt>Partial success</dt>
            <dd>{{ whole(failures.partial) }}</dd>
          </div>
        }
        @if (failures.worstPrinter; as worst) {
          <div>
            <dt>Most failures</dt>
            <dd>{{ worst.name }}, {{ whole(worst.prints) }}</dd>
          </div>
        }
      </dl>
    }
  `,
})
export class FailuresSlideComponent extends RecapSlideBase {
  /** The H1→H2 line, only when both halves have enough prints to rate. */
  protected readonly rateLine = computed(() => {
    const { successRateH1: h1, successRateH2: h2 } = this.stats();
    if (h1 === null || h2 === null || h1 === undefined || h2 === undefined) {
      return null;
    }
    const a = this.percent(h1);
    const b = this.percent(h2);
    return Math.round(h2) > Math.round(h1)
      ? `Your success rate went from ${a} in the first half of the year to ${b} in the second.`
      : `Your success rate was ${a} in the first half of the year and ${b} in the second.`;
  });
}
