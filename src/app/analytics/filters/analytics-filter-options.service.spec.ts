import type { MockedObject } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { FilamentService } from 'src/app/core/services/filament.service';
import {
  PrinterService,
  PrinterSummarySimple,
} from 'src/app/core/services/printer.service';
import { AnalyticsFilterOptionsService } from './analytics-filter-options.service';

const printer = (
  id: number,
  materialCategory: string | null
): PrinterSummarySimple =>
  ({
    id,
    name: `Printer ${id}`,
    make: '',
    model: '',
    isActive: true,
    loadedFilaments: [],
    category: materialCategory
      ? { materialCategory: { nickname: materialCategory } }
      : null,
  }) as unknown as PrinterSummarySimple;

describe('AnalyticsFilterOptionsService', () => {
  let printerService: MockedObject<PrinterService>;
  let filamentService: MockedObject<FilamentService>;

  const create = () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PrinterService, useValue: printerService },
        {
          provide: FilamentService,
          useValue: filamentService,
        },
      ],
    });
    return TestBed.inject(AnalyticsFilterOptionsService);
  };

  beforeEach(() => {
    printerService = {
      getCurrentUserPrinterSummaries: vi
        .fn()
        .mockName('PrinterService.getCurrentUserPrinterSummaries'),
    } as unknown as MockedObject<PrinterService>;
    filamentService = {
      getCurrentUserFilamentSummaries: vi
        .fn()
        .mockName('FilamentService.getCurrentUserFilamentSummaries')
        .mockReturnValue(of({ items: [] })),
    } as unknown as MockedObject<FilamentService>;
  });

  describe('materials', () => {
    /** An account with `count` materials, served as the API does: 100 a page at most. */
    const withMaterials = (count: number) =>
      filamentService.getCurrentUserFilamentSummaries.mockImplementation(
        (pageNumber = 1, pageSize = 10) => {
          const size = Math.min(pageSize, 100);
          const from = (pageNumber - 1) * size;
          return of({
            items: Array.from(
              { length: Math.max(0, Math.min(size, count - from)) },
              (_, i) => ({
                id: `m${from + i}`,
                displayName: `Spool ${from + i}`,
              })
            ),
            paging: {
              currentPage: pageNumber,
              pageSize: size,
              totalCount: count,
              totalPages: Math.ceil(count / size),
            },
          } as never);
        }
      );

    beforeEach(() =>
      printerService.getCurrentUserPrinterSummaries.mockReturnValue(
        of({ items: [] } as never)
      )
    );

    it('are not requested until something needs them', () => {
      withMaterials(3);

      const service = create();

      expect(service.materials()).toEqual([]);
      expect(service.materialsLoaded()).toBe(false);
      expect(
        filamentService.getCurrentUserFilamentSummaries
      ).not.toHaveBeenCalled();
    });

    // Asking for 200 returned 100, so every material past the hundredth was missing.
    it('include every one of an account with more than one page', () => {
      withMaterials(257);
      const service = create();

      service.loadMaterials();

      expect(service.materials().map((m) => m.id)).toEqual(
        Array.from({ length: 257 }, (_, i) => `m${i}`)
      );
      expect(
        filamentService.getCurrentUserFilamentSummaries
      ).toHaveBeenCalledTimes(3);
    });

    it('load once, however often they are asked for', () => {
      withMaterials(3);
      const service = create();

      service.loadMaterials();
      service.loadMaterials();

      expect(
        filamentService.getCurrentUserFilamentSummaries
      ).toHaveBeenCalledTimes(1);
    });

    it('can be asked for again after a failure', () => {
      filamentService.getCurrentUserFilamentSummaries.mockReturnValue(
        throwError(() => new Error('boom'))
      );
      const service = create();
      service.loadMaterials();
      expect(service.materialsLoaded()).toBe(false);

      withMaterials(2);
      service.loadMaterials();

      expect(service.materials().length).toBe(2);
    });

    it('know an account with none from one still loading', () => {
      withMaterials(0);
      const service = create();

      service.loadMaterials();

      expect(service.materials()).toEqual([]);
      expect(service.materialsLoaded()).toBe(true);
    });
  });

  // 3d-print-log-api#294: a resin printer's grams are its resin, so it shows mL only.
  it('lists the printers whose category takes resin', () => {
    printerService.getCurrentUserPrinterSummaries.mockReturnValue(
      of({
        items: [printer(1, 'filament'), printer(2, 'resin'), printer(3, null)],
      } as never)
    );

    const service = create();

    expect(service.resinPrinterIds()).toEqual(new Set([2]));
    expect(service.printers().map((p) => p.id)).toEqual([1, 2, 3]);
  });

  it('knows no resin printers when the list fails to load', () => {
    printerService.getCurrentUserPrinterSummaries.mockReturnValue(
      throwError(() => new Error('boom'))
    );

    const service = create();

    expect(service.resinPrinterIds()).toEqual(new Set());
    expect(service.printers()).toEqual([]);
  });
});
