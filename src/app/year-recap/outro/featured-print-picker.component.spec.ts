import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import type { MockedObject } from 'vitest';

import { PrintService, PrintSummary } from '../../core/services/print.service';
import { PagedList } from '../../core/types/paging';
import { YearRecapService } from '../../core/services/year-recap.service';
import { YearRecap } from '../../core/types/year-recap';
import { recap } from '../testing/recap-fixtures';
import { FeaturedPrintPickerComponent } from './featured-print-picker.component';

describe('FeaturedPrintPickerComponent', () => {
  let fixture: ComponentFixture<FeaturedPrintPickerComponent>;
  let service: MockedObject<YearRecapService>;
  let prints: MockedObject<PrintService>;
  let changed: YearRecap[];

  const summary = (id: number, title: string) => ({
    id,
    title,
    defaultPrintImageId: 0,
    defaultPrintImageThumbnailUrl: null,
  });

  async function create() {
    changed = [];
    service = {
      setFeaturedPrint: vi.fn().mockReturnValue(of(undefined)),
      get: vi.fn().mockReturnValue(
        of(
          recap({
            version: 4,
            featuredPrint: {
              id: 12,
              title: 'Planter',
              thumbnailUrl: null,
              isPublic: false,
              isDefault: false,
            },
          })
        )
      ),
    } as unknown as MockedObject<YearRecapService>;
    prints = {
      getPrintSummaries: vi.fn().mockReturnValue(
        of({
          paging: {
            currentPage: 1,
            totalPages: 2,
            pageSize: 24,
            totalCount: 30,
          },
          items: [summary(11, 'Benchy'), summary(12, 'Planter')],
        })
      ),
    } as unknown as MockedObject<PrintService>;
    TestBed.configureTestingModule({
      imports: [FeaturedPrintPickerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: YearRecapService, useValue: service },
        { provide: PrintService, useValue: prints },
      ],
    });
    fixture = TestBed.createComponent(FeaturedPrintPickerComponent);
    fixture.componentRef.setInput('recap', recap());
    fixture.componentInstance.recapChange.subscribe((r) => changed.push(r));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const open = async () => {
    (
      el().querySelector(
        '[data-cy="recap-featured-change"]'
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('shows the current print of the year', async () => {
    await create();
    expect(el().textContent).toContain('Full-size helmet');
    expect(prints.getPrintSummaries).not.toHaveBeenCalled();
  });

  it('lists only the year’s prints, newest first, when opened', async () => {
    await create();
    await open();
    const call = prints.getPrintSummaries.mock.lastCall!;
    // A day wider each side than this browser's year: the recap's year is local to the zone
    // the API holds for the user, which the DTO doesn't carry. The API refuses a pick outside it.
    expect(call[10]).toEqual({
      fromDate: new Date(2025, 11, 31).toISOString(),
      toDate: new Date(2027, 0, 2).toISOString(),
    });
    expect(
      el().querySelectorAll('[data-cy="recap-featured-option"]').length
    ).toBe(2);
  });

  it('picking a print saves it and hands back the updated recap', async () => {
    await create();
    await open();
    (
      el().querySelectorAll(
        '[data-cy="recap-featured-option"]'
      )[1] as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(service.setFeaturedPrint).toHaveBeenCalledWith(2026, 12);
    expect(service.get).toHaveBeenCalledWith(2026);
    expect(changed.at(-1)?.featuredPrint?.id).toBe(12);
  });

  it('can go back to the default pick', async () => {
    await create();
    fixture.componentRef.setInput(
      'recap',
      recap({
        featuredPrint: {
          id: 12,
          title: 'Planter',
          thumbnailUrl: null,
          isPublic: false,
          isDefault: false,
        },
      })
    );
    fixture.detectChanges();
    await open();
    (
      el().querySelector(
        '[data-cy="recap-featured-default"]'
      ) as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    expect(service.setFeaturedPrint).toHaveBeenCalledWith(2026, null);
  });

  it('loads the next page on request', async () => {
    await create();
    await open();
    (
      el().querySelector('[data-cy="recap-featured-more"]') as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    expect(prints.getPrintSummaries.mock.lastCall![0]).toBe(2);
  });

  const page = (items: ReturnType<typeof summary>[]) =>
    of({
      paging: {
        currentPage: 1,
        totalPages: 1,
        pageSize: 24,
        totalCount: items.length,
      },
      items,
    } as unknown as PagedList<PrintSummary>);
  const byCy = (cy: string) => el().querySelector(`[data-cy="${cy}"]`);

  it('says when the prints did not load, and a retry that works clears it', async () => {
    await create();
    prints.getPrintSummaries.mockReturnValueOnce(
      throwError(() => new Error('offline'))
    );
    await open();
    expect(byCy('recap-featured-load-error')?.textContent).toContain(
      "Your prints didn't load"
    );
    expect(el().textContent).not.toContain("That didn't save");

    prints.getPrintSummaries.mockReturnValueOnce(page([summary(11, 'Benchy')]));
    (
      byCy('recap-featured-load-error')!.querySelector(
        'button'
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(byCy('recap-featured-load-error')).toBeNull();
    expect(
      el().querySelectorAll('[data-cy="recap-featured-option"]').length
    ).toBe(1);
  });

  it('says so when the year has no prints to pick from', async () => {
    await create();
    prints.getPrintSummaries.mockReturnValueOnce(page([]));
    await open();
    expect(byCy('recap-featured-empty')?.textContent).toContain(
      'No prints from 2026'
    );
  });

  it('a pick that saves clears an earlier failure', async () => {
    await create();
    await open();
    service.setFeaturedPrint.mockReturnValueOnce(
      throwError(() => new Error('400'))
    );
    const option = () =>
      el().querySelectorAll(
        '[data-cy="recap-featured-option"]'
      )[0] as HTMLButtonElement;
    option().click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el().textContent).toContain("That didn't save");
    option().click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el().textContent).not.toContain("That didn't save");
  });
});
