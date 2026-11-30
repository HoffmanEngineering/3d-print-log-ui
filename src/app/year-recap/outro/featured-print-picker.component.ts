import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { switchMap } from 'rxjs/operators';

import {
  PrintService,
  PrintSummary,
  PrintSummarySortColumn,
} from '../../core/services/print.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { SortDirection } from '../../core/types/sort-request';
import { YearRecap } from '../../core/types/year-recap';
import { PrintImageComponent } from '../../shared/print-image/print-image.component';
import { RecapPrintThumbComponent } from '../print-thumb/recap-print-thumb.component';

const PAGE_SIZE = 24;

/**
 * The print of the year: shows the current pick (the user's, or the API's default) and, on
 * request, a grid of the year's prints to choose from. Saving re-reads the recap, whose version
 * the share image depends on.
 */
@Component({
  selector: 'app-recap-featured-print-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule,
    MatIconModule,
    PrintImageComponent,
    RecapPrintThumbComponent,
  ],
  templateUrl: './featured-print-picker.component.html',
  styleUrls: ['./outro-panel.scss', './featured-print-picker.component.scss'],
})
export class FeaturedPrintPickerComponent {
  readonly recap = input.required<YearRecap>();
  readonly recapChange = output<YearRecap>();

  private readonly service = inject(YearRecapService);
  private readonly prints = inject(PrintService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly featured = computed(() => this.recap().featuredPrint);
  protected readonly open = signal(false);
  protected readonly options = signal<PrintSummary[]>([]);
  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  /** A pick that didn't save. */
  protected readonly failed = signal(false);
  /** The list of prints that didn't load. */
  protected readonly loadFailed = signal(false);
  /** A page has loaded, so an empty list means the year has no prints. */
  protected readonly loaded = signal(false);

  protected toggle(): void {
    this.open.update((o) => !o);
    if (this.open() && this.page() === 0) {
      this.loadMore();
    }
  }

  protected loadMore(): void {
    const year = this.recap().year;
    const next = this.page() + 1;
    this.loading.set(true);
    this.loadFailed.set(false);
    this.prints
      .getPrintSummaries(
        next,
        PAGE_SIZE,
        '',
        null,
        [],
        [],
        SortDirection.Desc,
        PrintSummarySortColumn.StartDate,
        undefined,
        undefined,
        // The recap's year is local to the zone the API holds for the user, which the DTO doesn't
        // carry. A day wider each side than this browser's year covers any zone, and the API
        // refuses a pick from outside the recap's year.
        {
          fromDate: new Date(year - 1, 11, 31).toISOString(),
          toDate: new Date(year + 1, 0, 2).toISOString(),
        }
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.options.update((o) => [...o, ...list.items]);
          this.page.set(list.paging.currentPage);
          this.totalPages.set(list.paging.totalPages);
          this.loading.set(false);
          this.loaded.set(true);
        },
        error: () => {
          this.loading.set(false);
          this.loadFailed.set(true);
        },
      });
  }

  protected pick(printId: number | null): void {
    const year = this.recap().year;
    this.saving.set(true);
    this.failed.set(false);
    this.service
      .setFeaturedPrint(year, printId)
      .pipe(
        switchMap(() => this.service.get(year)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (recap) => {
          this.saving.set(false);
          this.open.set(false);
          if (recap) this.recapChange.emit(recap);
        },
        error: () => {
          this.saving.set(false);
          this.failed.set(true);
        },
      });
  }
}
