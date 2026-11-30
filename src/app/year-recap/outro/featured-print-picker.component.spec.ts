import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import type { MockedObject } from 'vitest';

import { PrintService } from '../../core/services/print.service';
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
    expect(call[10]).toEqual({
      fromDate: new Date(2026, 0, 1).toISOString(),
      toDate: new Date(2027, 0, 1).toISOString(),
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
});
