import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { comparisonLine } from '../recap-format';
import { RecapSlideBase } from '../recap-slide-base';

@Component({
  selector: 'app-recap-totals-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../slide.scss',
  template: `
    <p class="context">{{ isPage() ? 'Prints logged' : 'You logged' }}</p>
    <p class="hero">{{ whole(stats().printCount) }}</p>
    <h2 class="lead">
      {{ stats().printCount === 1 ? 'print' : 'prints' }} in
      {{ recap().year }}
    </h2>
    @if (comparison(); as line) {
      <p class="body">{{ line }}</p>
    }
    <dl class="facts">
      <div>
        <dt>Printing</dt>
        <dd>{{ compact(stats().printHours) }} hours</dd>
      </div>
      @if (stats().filamentGrams > 0) {
        <div>
          <dt>Filament</dt>
          <dd>{{ mass(stats().filamentGrams) }}</dd>
        </div>
        <div>
          <dt>Laid end to end</dt>
          <dd>{{ whole(stats().filamentMeters) }} m</dd>
        </div>
      }
      @if (stats().successRate !== null) {
        <div>
          <dt>Success rate</dt>
          <dd>{{ percent(stats().successRate) }}</dd>
        </div>
      }
      @if ((stats().filamentMl ?? 0) > 0) {
        <div>
          <dt>Resin</dt>
          <dd>{{ whole(stats().filamentMl) }} mL</dd>
        </div>
      }
    </dl>
  `,
})
export class TotalsSlideComponent extends RecapSlideBase {
  protected readonly comparison = computed(() =>
    this.stats().filamentGrams > 0
      ? comparisonLine(this.stats().filamentComparison)
      : null
  );
}
