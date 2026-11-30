import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map, startWith } from 'rxjs/operators';

import { LoggingService } from '../../core/services/logging.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import {
  PrintGoal,
  PrintGoalMetric,
  YearRecap,
  YearRecapStats,
} from '../../core/types/year-recap';
import { compact, whole } from '../slides/recap-format';

/** This year's numbers plus 10%, rounded up; the success rate is capped at 100. */
export function prefill(stats: YearRecapStats): {
  prints: number | null;
  hours: number | null;
  successRate: number | null;
} {
  const up = (n: number) =>
    Math.max(1, Math.ceil(Math.round(n * 1.1 * 1000) / 1000));
  return {
    prints:
      stats.printCount > 0 ? Math.min(100_000, up(stats.printCount)) : null,
    hours:
      stats.printHours > 0 ? Math.min(100_000, up(stats.printHours)) : null,
    successRate:
      stats.successRate === null || stats.successRate === undefined
        ? null
        : Math.min(100, up(stats.successRate)),
  };
}

type GoalKey = 'prints' | 'hours' | 'successRate';

const METRICS: { key: GoalKey; metric: PrintGoalMetric }[] = [
  { key: 'prints', metric: PrintGoalMetric.Prints },
  { key: 'hours', metric: PrintGoalMetric.Hours },
  { key: 'successRate', metric: PrintGoalMetric.SuccessRate },
];

/** The API's bounds: whole numbers, prints and hours 1–100,000, success rate 1–100. */
const range = (max: number) => [
  Validators.min(1),
  Validators.max(max),
  Validators.pattern(/^\d+$/),
];

@Component({
  selector: 'app-recap-goal-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './goal-form.component.html',
  styleUrl: './outro-panel.scss',
})
export class GoalFormComponent implements OnInit {
  readonly recap = input.required<YearRecap>();

  private readonly service = inject(YearRecapService);
  private readonly logging = inject(LoggingService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly form = new FormGroup({
    prints: new FormControl<number | null>(null, range(100_000)),
    hours: new FormControl<number | null>(null, range(100_000)),
    successRate: new FormControl<number | null>(null, range(100)),
  });

  protected readonly nextYear = computed(() => this.recap().year + 1);
  protected readonly stats = computed(() => this.recap().stats);
  protected readonly status = signal<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );
  protected readonly invalid = toSignal(
    this.form.statusChanges.pipe(
      startWith(this.form.status),
      map((s) => s === 'INVALID')
    ),
    { initialValue: false }
  );

  protected readonly whole = whole;
  protected readonly compact = compact;

  /** Metrics with a goal saved on the server, so a cleared field deletes it. */
  private saved = new Set<PrintGoalMetric>();

  ngOnInit(): void {
    this.form.setValue(prefill(this.stats()));
    this.service
      .goals(this.nextYear())
      .pipe(
        catchError(() => of<PrintGoal[]>([])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((goals) => {
        this.saved = new Set(goals.map((g) => g.metric));
        for (const goal of goals) {
          const key = METRICS.find((m) => m.metric === goal.metric)?.key;
          // The form takes whole numbers; a goal saved elsewhere may carry a fraction.
          if (key) {
            this.form.controls[key].setValue(
              Math.max(1, Math.round(goal.target))
            );
          }
        }
      });
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.status() === 'saved') this.status.set('idle');
      });
  }

  protected save(): void {
    if (this.form.invalid || this.status() === 'saving') return;
    const year = this.nextYear();
    const calls: Observable<unknown>[] = [];
    let count = 0;
    for (const { key, metric } of METRICS) {
      const raw = this.form.controls[key].value;
      const value =
        raw === null || (raw as unknown) === '' ? null : Number(raw);
      if (value !== null) {
        count++;
        calls.push(this.service.saveGoal(year, metric, value));
      } else if (this.saved.has(metric)) {
        calls.push(this.service.deleteGoal(year, metric));
      }
    }
    if (!calls.length) return;

    this.status.set('saving');
    forkJoin(calls)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saved = new Set(
            METRICS.filter(
              ({ key }) => this.form.controls[key].value !== null
            ).map(({ metric }) => metric)
          );
          this.status.set('saved');
          this.logging.logEvent('YearRecapGoal_Saved', { year, count });
        },
        error: () => this.status.set('error'),
      });
  }
}
