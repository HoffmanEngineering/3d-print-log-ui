import { Injectable, computed, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Observable,
  catchError,
  finalize,
  forkJoin,
  map,
  of,
  switchMap,
} from 'rxjs';
import { FilamentService } from 'src/app/core/services/filament.service';
import {
  PrinterService,
  PrinterSummarySimple,
} from 'src/app/core/services/printer.service';

export interface FilterOption {
  id: string | number;
  label: string;
  colorHex?: string;
}

/** The API's own cap on this list (`GetFilamentSummaryForUser`). */
const MATERIAL_PAGE_SIZE = 100;

@Injectable({ providedIn: 'root' })
export class AnalyticsFilterOptionsService {
  private readonly printerService = inject(PrinterService);
  private readonly filamentService = inject(FilamentService);

  private readonly printerSummaries = toSignal(
    this.printerService.getCurrentUserPrinterSummaries(1, 200, '', true).pipe(
      map((page) => page?.items ?? []),
      catchError(() => of([] as PrinterSummarySimple[]))
    ),
    { initialValue: [] as PrinterSummarySimple[] }
  );

  readonly printers = computed<FilterOption[]>(() =>
    this.printerSummaries().map((printer) => ({
      id: printer.id,
      label:
        printer.name?.trim() ||
        `${printer.make ?? ''} ${printer.model ?? ''}`.trim(),
    }))
  );

  /**
   * Printers whose category takes resin (3d-print-log-api#294). Their analytics gram figure
   * is the resin itself, weighed through each bottle's density, so they show mL only.
   */
  readonly resinPrinterIds = computed<ReadonlySet<number>>(
    () =>
      new Set(
        this.printerSummaries()
          .filter(
            (printer) =>
              printer.category?.materialCategory?.nickname === 'resin'
          )
          .map((printer) => printer.id)
      )
  );

  private readonly materialOptions = signal<FilterOption[] | null>(null);
  private loadingMaterials = false;

  /** Every active material, once `loadMaterials` has been asked for them; empty until then. */
  readonly materials = computed<FilterOption[]>(
    () => this.materialOptions() ?? []
  );

  /** False until the materials have arrived, so an empty list can say which kind of empty it is. */
  readonly materialsLoaded = computed(() => this.materialOptions() !== null);

  /**
   * Loads the materials once, when something first needs them. Most visits never open the
   * material filter, and the API works out what is left on every spool to answer this. A failed
   * load can be asked for again.
   */
  loadMaterials(): void {
    if (this.loadingMaterials || untracked(this.materialOptions) !== null) {
      return;
    }

    this.loadingMaterials = true;
    this.everyMaterial()
      .pipe(finalize(() => (this.loadingMaterials = false)))
      .subscribe({
        next: (materials) => this.materialOptions.set(materials),
        // The page stays usable without this filter, so a failure leaves the list empty.
        error: () => undefined,
      });
  }

  /** The API answers with at most MATERIAL_PAGE_SIZE materials a request, whatever is asked for. */
  private everyMaterial(): Observable<FilterOption[]> {
    const page = (pageNumber: number) =>
      this.filamentService.getCurrentUserFilamentSummaries(
        pageNumber,
        MATERIAL_PAGE_SIZE
      );

    return page(1).pipe(
      switchMap((first) => {
        const totalPages = first.paging?.totalPages ?? 1;
        const rest = Array.from(
          { length: Math.max(0, totalPages - 1) },
          (_, i) => page(i + 2)
        );
        return rest.length === 0
          ? of([first])
          : forkJoin(rest).pipe(map((others) => [first, ...others]));
      }),
      map((pages) => {
        // Keyed by id: a spool that moved between pages while they loaded would come twice.
        const byId = new Map(
          pages.flatMap((p) => p.items ?? []).map((f) => [f.id, f] as const)
        );
        return [...byId.values()].map((filament) => ({
          id: filament.id,
          label: [
            filament.displayName,
            filament.brand,
            filament.materialType,
            filament.colorName,
          ]
            .filter(Boolean)
            .join(' - '),
          colorHex: filament.colorHex
            ? `#${filament.colorHex.replace(/^#/, '')}`
            : undefined,
        }));
      })
    );
  }
}
