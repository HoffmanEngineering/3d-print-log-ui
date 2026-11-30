import { ChangeDetectionStrategy, Component } from '@angular/core';

import { RecapSlideBase } from '../recap-slide-base';

@Component({
  selector: 'app-recap-community-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../slide.scss',
  template: `
    @if (recap().community; as c) {
      <p class="context">Everyone on 3D Print Log</p>
      <h2 class="lead">
        Together, {{ whole(c.eligibleUsers) }} makers printed
        {{ whole(c.kilograms) }} kg.
      </h2>
      <dl class="facts">
        <div>
          <dt>Prints</dt>
          <dd>{{ whole(c.prints) }}</dd>
        </div>
        <div>
          <dt>Hours</dt>
          <dd>{{ whole(c.hours) }}</dd>
        </div>
        <div>
          <dt>Printers</dt>
          <dd>{{ whole(c.printers) }}</dd>
        </div>
        @if (c.topMaterial) {
          <div>
            <dt>Most popular material</dt>
            <dd>{{ c.topMaterial }}</dd>
          </div>
        }
      </dl>
      @if (stats().hoursPercentile; as top) {
        <p class="body" data-cy="recap-percentile-hours">
          You're in the top {{ top }}% by print hours.
        </p>
      }
      @if (stats().printsPercentile; as top) {
        <p class="body" data-cy="recap-percentile-prints">
          You're in the top {{ top }}% by prints logged.
        </p>
      }
    }
  `,
})
export class CommunitySlideComponent extends RecapSlideBase {}
