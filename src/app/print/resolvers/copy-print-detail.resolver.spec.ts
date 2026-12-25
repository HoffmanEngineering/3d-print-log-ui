import type { MockedObject } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  EMPTY_GUID,
  PrintDetail,
  PrintService,
} from 'src/app/core/services/print.service';
import {
  resolveValue,
  routeSnapshot,
} from 'src/app/core/resolvers/testing/run-resolver';
import { copyPrintDetailResolver } from './copy-print-detail.resolver';

describe('copyPrintDetailResolver', () => {
  let printService: MockedObject<PrintService>;

  const original = {
    id: 7,
    title: 'Benchy',
    images: [
      { id: 1, isDefault: false },
      { id: 2, isDefault: true },
    ],
    filamentUsage: [{ id: 'usage-1', filamentId: 'f1' }],
  } as unknown as PrintDetail;

  const copyOf = (id: string) =>
    resolveValue(copyPrintDetailResolver, routeSnapshot({ params: { id } }));

  beforeEach(() => {
    printService = {
      getPrintDetail: vi.fn().mockName('PrintService.getPrintDetail'),
      getPrintImage: vi.fn().mockName('PrintService.getPrintImage'),
    } as unknown as MockedObject<PrintService>;
    printService.getPrintDetail.mockReturnValue(of(original));
    TestBed.configureTestingModule({
      providers: [{ provide: PrintService, useValue: printService }],
    });
  });

  it('copies the print as a new print with no user', async () => {
    const copy = await copyOf('7');

    expect(printService.getPrintDetail).toHaveBeenCalledTimes(1);

    expect(printService.getPrintDetail).toHaveBeenCalledWith(7);
    expect(copy.print!.title).toBe('Benchy');
    expect(copy.print!.id).toBeNull();
    expect(copy.user).toBeNull();
  });

  it('names the photos to copy, without waiting for any', async () => {
    const copy = await copyOf('7');

    expect(copy.copiedPhotos).toEqual({
      printId: 7,
      images: [
        { id: 1, isDefault: false },
        { id: 2, isDefault: true },
      ],
    });
    expect(copy.print!.images).toEqual([]);
    expect(printService.getPrintImage).not.toHaveBeenCalled();
  });

  it('gives each filament usage row a new id', async () => {
    const copy = await copyOf('7');

    expect(copy.print!.filamentUsage).toEqual([
      { id: EMPTY_GUID, filamentId: 'f1' },
    ] as unknown as PrintDetail['filamentUsage']);
  });

  it('copies a print with no images', async () => {
    printService.getPrintDetail.mockReturnValue(
      of({ ...original, images: [] } as PrintDetail)
    );

    const copy = await copyOf('7');

    expect(copy.print!.images).toEqual([]);
    expect(copy.copiedPhotos!.images).toEqual([]);
  });

  it('resolves an empty detail when the id is not a number', async () => {
    await expect(copyOf('abc')).resolves.toEqual({
      print: null,
      user: null,
    });
    expect(printService.getPrintDetail).not.toHaveBeenCalled();
  });
});
