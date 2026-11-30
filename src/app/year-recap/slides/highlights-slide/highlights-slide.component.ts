import { ChangeDetectionStrategy, Component } from '@angular/core';

import { RecapSlideBase } from '../recap-slide-base';

@Component({
  selector: 'app-recap-highlights-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../slide.scss',
  template: `
    @if (stats().topPrinter; as printer) {
      <p class="context">Your workhorse</p>
      <h2 class="lead">{{ printer.name }}</h2>
      <p class="body">
        {{ whole(printer.prints) }}
        {{ printer.prints === 1 ? 'print' : 'prints' }} and
        {{ compact(printer.hours) }} hours this year.
      </p>
    }
    <dl class="facts">
      @if (stats().topMaterial; as material) {
        <div>
          <dt>Favorite material</dt>
          <dd>{{ material.label }}, {{ mass(material.grams) }}</dd>
        </div>
      }
      @if (stats().longestPrint; as longest) {
        <div class="fact--wide">
          <dt>Longest print</dt>
          <dd>
            {{ longest.title || 'Untitled print' }},
            {{ compact(longest.hours) }} hours
          </dd>
        </div>
      }
      @if (stats().activePrinters > 1) {
        <div>
          <dt>Printers in use</dt>
          <dd>{{ whole(stats().activePrinters) }}</dd>
        </div>
      }
    </dl>
  `,
})
export class HighlightsSlideComponent extends RecapSlideBase {}
