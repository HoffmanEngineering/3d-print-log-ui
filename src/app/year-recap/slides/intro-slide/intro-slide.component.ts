import { ChangeDetectionStrategy, Component } from '@angular/core';

import { RecapSlideBase } from '../recap-slide-base';

@Component({
  selector: 'app-recap-intro-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../slide.scss',
  template: `
    <p class="context">3D Print Log</p>
    <p class="hero">{{ recap().year }}</p>
    <h2 class="lead">Your year in prints</h2>
    <p class="body">
      {{ whole(stats().printCount) }}
      {{ stats().printCount === 1 ? 'print' : 'prints' }},
      {{ compact(stats().printHours) }} hours at the printer, and everything you
      learned along the way.
    </p>
  `,
})
export class IntroSlideComponent extends RecapSlideBase {}
