import { ChangeDetectionStrategy, Component } from '@angular/core';

import { RecapSlideBase } from '../recap-slide-base';

@Component({
  selector: 'app-recap-outro-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../slide.scss',
  template: `
    <p class="context">That's a wrap</p>
    <h2 class="lead">That was your {{ recap().year }}.</h2>
    <p class="body">
      {{ whole(stats().printCount) }}
      {{ stats().printCount === 1 ? 'print' : 'prints' }} on the record. Here's
      to the next layer.
    </p>
  `,
})
export class OutroSlideComponent extends RecapSlideBase {}
