import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { RecapSlideBase } from '../recap-slide-base';

@Component({
  selector: 'app-recap-palette-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../slide.scss',
  styles: `
    /* The strip is the year's filament as one spool's worth of color, each band as wide as its
       share of the grams. */
    .strip {
      display: flex;
      block-size: 3.5rem;
      margin: 0.5rem 0 0;
      overflow: hidden;
      border: 1px solid var(--app-recap-track);
      border-radius: 0.5rem;
    }
    .band {
      min-inline-size: 0.5rem;
    }
    .swatches {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 0.5rem 1rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .swatch {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-inline-size: 0;
      font-size: 0.9375rem;
    }
    .dot {
      flex: none;
      inline-size: 1rem;
      block-size: 1rem;
      border-radius: 50%;
      border: 1px solid var(--app-recap-track);
    }
    .name {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .grams {
      flex: none;
      margin-inline-start: auto;
      white-space: nowrap;
      color: var(--app-recap-muted);
      font-variant-numeric: tabular-nums;
    }
  `,
  template: `
    <p class="context">{{ isPage() ? 'The palette' : 'Your palette' }}</p>
    <p class="hero">{{ whole(colorCount()) }}</p>
    <h2 class="lead">
      {{ colorCount() === 1 ? 'color' : 'colors' }} went through
      {{ isPage() ? 'the' : 'your' }} printers
    </h2>
    <div class="strip" aria-hidden="true">
      @for (entry of palette(); track entry.hex) {
        <span
          class="band"
          [style.background-color]="entry.hex"
          [style.flex-grow]="entry.grams"
        ></span>
      }
    </div>
    <ul class="swatches">
      @for (entry of palette(); track entry.hex) {
        <li class="swatch">
          <span class="dot" [style.background-color]="entry.hex"></span>
          <span class="name">{{ entry.name || entry.hex }}</span>
          <span class="grams">{{ mass(entry.grams) }}</span>
        </li>
      }
    </ul>
  `,
})
export class PaletteSlideComponent extends RecapSlideBase {
  protected readonly palette = computed(() => this.stats().palette ?? []);
  /** The palette shows at most eight; the count is every color used. */
  protected readonly colorCount = computed(() =>
    Math.max(this.stats().distinctColors ?? 0, this.palette().length)
  );
}
