import { computed, Directive, input } from '@angular/core';

import { YearRecap } from '../../core/types/year-recap';
import {
  compact,
  hourLabel,
  mass,
  monthName,
  percent,
  whole,
} from './recap-format';

export type SlideLayout = 'story' | 'page';

/**
 * What every slide shares: the recap, and whether it is a full-screen story slide or a section
 * of the public page's scrolling layout.
 */
@Directive({
  host: { '[class.slide--page]': "layout() === 'page'" },
})
export abstract class RecapSlideBase {
  readonly recap = input.required<YearRecap>();
  readonly layout = input<SlideLayout>('story');

  protected readonly stats = computed(() => this.recap().stats);
  /** The public page is read by someone else, so its copy says "the", not "your". */
  protected readonly isPage = computed(() => this.layout() === 'page');

  protected readonly whole = whole;
  protected readonly compact = compact;
  protected readonly mass = mass;
  protected readonly percent = percent;
  protected readonly monthName = monthName;
  protected readonly hourLabel = hourLabel;
}
