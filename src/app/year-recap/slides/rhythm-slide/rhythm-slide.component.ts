import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { monthInitial, monthName } from '../recap-format';
import { RecapSlideBase } from '../recap-slide-base';

interface Bar {
  initial: string;
  label: string;
  count: number;
  /** 0–100, of the tallest month. */
  height: number;
  busiest: boolean;
}

@Component({
  selector: 'app-recap-rhythm-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../slide.scss',
  styles: `
    .bars {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      align-items: end;
      gap: 0.375rem;
      block-size: clamp(8rem, 30cqi, 12rem);
      margin: 0.5rem 0 0;
      padding: 0;
      list-style: none;
    }
    .bar {
      display: grid;
      grid-template-rows: 1fr auto;
      block-size: 100%;
      gap: 0.375rem;
      text-align: center;
    }
    .fill {
      align-self: end;
      min-block-size: 2px;
      border-radius: 3px 3px 0 0;
      background: var(--app-recap-accent);
      opacity: 0.55;
    }
    .bar--busiest .fill {
      background: var(--app-recap-heat);
      opacity: 1;
    }
    .initial {
      font-size: 0.75rem;
      color: var(--app-recap-muted);
    }
    .bar--busiest .initial {
      color: var(--app-recap-heat);
      font-weight: 700;
    }
  `,
  template: `
    <p class="context">{{ isPage() ? 'Month by month' : 'Your rhythm' }}</p>
    @if (busiestMonth(); as month) {
      <h2 class="lead">
        {{ month }} was {{ isPage() ? 'the' : 'your' }} busiest month.
      </h2>
    } @else {
      <h2 class="lead">
        {{ isPage() ? 'The' : 'Your' }} year, month by month.
      </h2>
    }
    <ol class="bars" role="img" [attr.aria-label]="chartLabel()">
      @for (bar of bars(); track bar.label) {
        <li class="bar" [class.bar--busiest]="bar.busiest" aria-hidden="true">
          <span class="fill" [style.block-size.%]="bar.height"></span>
          <span class="initial">{{ bar.initial }}</span>
        </li>
      }
    </ol>
    @if (!isPage() && hourLabel(stats().busiestHour); as hour) {
      <p class="body">
        Most of your prints started around {{ hour
        }}{{ hour.endsWith('.') ? '' : '.' }}
        @if ((stats().nightShare ?? 0) >= 0.25) {
          {{ percent((stats().nightShare ?? 0) * 100) }} started between 10 p.m.
          and 4 a.m.
        }
      </p>
    }
  `,
})
export class RhythmSlideComponent extends RecapSlideBase {
  protected readonly busiestMonth = computed(() =>
    monthName(this.stats().busiestMonth)
  );

  protected readonly bars = computed<Bar[]>(() => {
    const counts = (this.stats().printsByMonth ?? []).slice(0, 12);
    const max = Math.max(1, ...counts);
    const busiest = this.stats().busiestMonth;
    return counts.map((count, i) => ({
      initial: monthInitial(i),
      label: monthName(i + 1)!,
      count,
      height: (count / max) * 100,
      busiest: busiest === i + 1,
    }));
  });

  protected readonly chartLabel = computed(
    () =>
      'Prints per month: ' +
      this.bars()
        .map((b) => `${b.label} ${b.count}`)
        .join(', ')
  );
}
