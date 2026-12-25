import type { Mock, MockedObject } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  MAT_BOTTOM_SHEET_DATA,
  MatBottomSheetRef,
} from '@angular/material/bottom-sheet';
import { Subject, of, throwError } from 'rxjs';
import { FilamentService } from 'src/app/core/services/filament.service';
import { LoggingService } from 'src/app/core/services/logging.service';
import { TagReaderService } from 'src/app/core/services/tag-reader.service';
import {
  NfcStatus,
  TagRead,
  TagWriteResult,
} from 'src/app/core/types/native-bridge';
import {
  FilamentTagDetail,
  TagWriteFormat,
  TagWriteOptions,
} from 'src/app/core/types/tag-reading';
import {
  WriteTagSheetComponent,
  WriteTagSheetData,
} from './write-tag-sheet.component';

const FORMAT_KEY = 'printlog.tagWrite.format';

const ACE: TagWriteFormat = {
  format: 'anycubic-ace',
  label: 'Anycubic ACE',
  reading: {
    format: 'anycubic-ace',
    brand: 'Generic',
    materialType: 'PLA',
    colors: ['FF0000'],
    hotendMinC: 190,
    hotendMaxC: 230,
    bedMinC: 50,
    bedMaxC: 60,
    diameterMm: 1.75,
    netWeightG: 1000,
    lengthM: 330,
  },
  defaulted: ['brand', 'hotendMinC', 'hotendMaxC'],
  notes: ['Shows up on an Anycubic ACE.'],
  refusal: null,
  refusalMessage: null,
};

const OPENSPOOL: TagWriteFormat = {
  format: 'openspool',
  label: 'OpenSpool',
  reading: {
    format: 'openspool',
    brand: 'Generic',
    materialType: 'PLA',
    colors: ['FF0000'],
  },
  defaulted: ['brand'],
  notes: ['Use an NTAG215 or NTAG216.'],
  refusal: null,
  refusalMessage: null,
};

const READ: TagRead = {
  uid: '04A23F11223380',
  tech: 'nfca',
  techs: ['nfca', 'mifareultralight'],
  memory: { kind: 'type2', data: 'AAAA' },
};

const PAGES = [{ page: 4, data: '7B006500' }];
const BACK = { kind: 'type2' as const, data: 'BBBB' };
const LINKED: FilamentTagDetail = {
  uid: READ.uid,
  format: 'anycubic-ace',
  reading: ACE.reading,
  lastReadAt: '2026-12-09T00:00:00Z',
};

function refused(code: string, detail: string): HttpErrorResponse {
  return new HttpErrorResponse({
    status: 422,
    error: { code, detail, title: 'Tag not written' },
  });
}

describe('WriteTagSheetComponent', () => {
  let fixture: ComponentFixture<WriteTagSheetComponent>;
  let el: HTMLElement;
  let tags: Subject<TagRead>;
  let reader: {
    status: WritableSignal<NfcStatus>;
    scansOnDemand: WritableSignal<boolean>;
    listen: Mock;
    forget: Mock;
    scan: Mock;
    write: Mock;
    openSettings: Mock;
  };
  let filaments: MockedObject<FilamentService>;
  let sheetRef: MockedObject<MatBottomSheetRef<WriteTagSheetComponent>>;

  async function setUp(
    options: TagWriteOptions = {
      recommendedFormat: 'anycubic-ace',
      formats: [ACE, OPENSPOOL],
    },
    data: WriteTagSheetData = { filamentId: 'spool-1' }
  ) {
    tags = new Subject<TagRead>();
    reader = {
      status: signal<NfcStatus>('ready'),
      scansOnDemand: signal(false),
      listen: vi.fn().mockImplementation(() => tags),
      forget: vi.fn(),
      scan: vi.fn().mockResolvedValue(undefined),
      write: vi
        .fn()
        .mockResolvedValue({ ok: true, memory: BACK } as TagWriteResult),
      openSettings: vi.fn().mockResolvedValue(undefined),
    };
    filaments = {
      getTagWriteOptions: vi.fn().mockReturnValue(of(options)),
      prepareTagWrite: vi
        .fn()
        .mockReturnValue(
          of({ format: 'anycubic-ace', uid: READ.uid, pages: PAGES })
        ),
      confirmTagWrite: vi.fn().mockReturnValue(of(LINKED)),
    } as unknown as MockedObject<FilamentService>;
    sheetRef = {
      dismiss: vi.fn(),
    } as unknown as MockedObject<MatBottomSheetRef<WriteTagSheetComponent>>;

    await TestBed.configureTestingModule({
      imports: [WriteTagSheetComponent],
      providers: [
        { provide: TagReaderService, useValue: reader },
        { provide: FilamentService, useValue: filaments },
        { provide: MatBottomSheetRef, useValue: sheetRef },
        {
          provide: LoggingService,
          useValue: { logEvent: vi.fn() },
        },
        { provide: MAT_BOTTOM_SHEET_DATA, useValue: data },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WriteTagSheetComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }

  /** Lets the write chain (prepare, native write, confirm) run, then renders. */
  async function settle() {
    for (let i = 0; i < 5; i++) {
      await Promise.resolve();
    }
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => localStorage.removeItem(FORMAT_KEY));
  afterEach(() => {
    localStorage.removeItem(FORMAT_KEY);
    TestBed.resetTestingModule();
  });

  const all = (testId: string) =>
    Array.from(el.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`));
  const one = (testId: string) =>
    el.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
  const checked = () =>
    all('write-format')
      .find((b) => b.getAttribute('aria-checked') === 'true')
      ?.textContent?.trim();

  it('preselects the recommended format and previews it, marking defaults', async () => {
    await setUp();

    expect(filaments.getTagWriteOptions).toHaveBeenCalledWith('spool-1');
    expect(checked()).toBe('Anycubic ACE');
    const rows = all('write-preview-row').map((r) => r.textContent!.trim());
    expect(
      rows.some((r) => r.includes('Generic') && r.includes('default'))
    ).toBe(true);
    expect(
      rows.some((r) => r.includes('190–230 °C') && r.includes('default'))
    ).toBe(true);
    expect(
      rows.some((r) => r.includes('50–60 °C') && !r.includes('default'))
    ).toBe(true);
    expect(el.textContent).toContain('Shows up on an Anycubic ACE.');
    expect(one('write-waiting')).not.toBeNull();
    expect(reader.listen).toHaveBeenCalled();
  });

  it('prefers the format the user chose last time, and remembers a new choice', async () => {
    localStorage.setItem(FORMAT_KEY, 'openspool');
    await setUp();
    expect(checked()).toBe('OpenSpool');

    all('write-format')[0].click();
    fixture.detectChanges();
    expect(checked()).toBe('Anycubic ACE');
    expect(localStorage.getItem(FORMAT_KEY)).toBe('anycubic-ace');
  });

  it('writes a held tag, confirms the read-back and closes with the linked tag', async () => {
    await setUp();

    tags.next(READ);
    await settle();

    expect(filaments.prepareTagWrite).toHaveBeenCalledWith(
      'spool-1',
      'anycubic-ace',
      READ,
      false
    );
    expect(reader.write).toHaveBeenCalledWith(READ.uid, PAGES);
    expect(filaments.confirmTagWrite).toHaveBeenCalledWith(
      'spool-1',
      'anycubic-ace',
      READ.uid,
      BACK
    );
    expect(one('write-done')).not.toBeNull();

    one('write-close')!.click();
    expect(sheetRef.dismiss).toHaveBeenCalledWith({ tag: LINKED });
  });

  it("refuses a maker's tag with the API's message and keeps listening", async () => {
    await setUp();
    filaments.prepareTagWrite.mockReturnValue(
      throwError(() =>
        refused('manufacturer-tag', "This is a filament maker's own tag.")
      )
    );

    tags.next(READ);
    await settle();

    expect(reader.write).not.toHaveBeenCalled();
    expect(one('write-error')!.textContent).toContain(
      "filament maker's own tag"
    );
    expect(reader.forget).toHaveBeenCalledWith(READ.uid);
    expect(one('write-waiting')).not.toBeNull();
  });

  it('asks before overwriting unknown data, then writes with the go-ahead', async () => {
    await setUp();
    filaments.prepareTagWrite.mockReturnValueOnce(
      throwError(() => refused('unknown-data', 'Unknown data.'))
    );

    tags.next(READ);
    await settle();
    expect(reader.write).not.toHaveBeenCalled();

    one('write-overwrite')!.click();
    await settle();

    expect(filaments.prepareTagWrite).toHaveBeenLastCalledWith(
      'spool-1',
      'anycubic-ace',
      READ,
      true
    );
    expect(reader.write).toHaveBeenCalled();
    expect(one('write-done')).not.toBeNull();
  });

  it('keeps the tag as it is when the user declines the overwrite', async () => {
    await setUp();
    filaments.prepareTagWrite.mockReturnValueOnce(
      throwError(() => refused('unknown-data', 'Unknown data.'))
    );
    tags.next(READ);
    await settle();

    one('write-keep')!.click();
    fixture.detectChanges();

    expect(reader.write).not.toHaveBeenCalled();
    expect(one('write-waiting')).not.toBeNull();
  });

  it('does not write a tag read without its memory, and says why', async () => {
    await setUp();

    tags.next({ uid: READ.uid, tech: 'nfca' });
    await settle();

    expect(filaments.prepareTagWrite).not.toHaveBeenCalled();
    expect(one('write-error')!.textContent).toContain(
      "Couldn't read what's on that tag"
    );
    expect(reader.forget).toHaveBeenCalledWith(READ.uid);
  });

  it("explains native's own refusal of a maker's tag", async () => {
    await setUp();
    reader.write.mockResolvedValue({ ok: false, error: 'manufacturer-tag' });

    tags.next(READ);
    await settle();

    expect(one('write-error')!.textContent).toContain(
      "filament maker's own tag"
    );
    expect(filaments.confirmTagWrite).not.toHaveBeenCalled();
  });

  it('explains a native write failure and lets the same tag be tapped again', async () => {
    await setUp();
    reader.write.mockResolvedValue({ ok: false, error: 'tag-gone' });

    tags.next(READ);
    await settle();

    expect(filaments.confirmTagWrite).not.toHaveBeenCalled();
    expect(one('write-error')!.textContent).toContain('moved away');
    expect(reader.forget).toHaveBeenCalledWith(READ.uid);
  });

  it('says so when the tag was written but the link failed', async () => {
    await setUp();
    filaments.confirmTagWrite.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 0 }))
    );

    tags.next(READ);
    await settle();

    expect(one('write-error')!.textContent).toContain('written but');
    expect(one('write-done')).toBeNull();
  });

  it('shows why a format cannot be written and ignores tags meanwhile', async () => {
    await setUp({
      recommendedFormat: 'anycubic-ace',
      formats: [
        {
          ...ACE,
          reading: null,
          refusal: 'missing-color',
          refusalMessage: 'Add a color to this spool first.',
        },
      ],
    });

    expect(one('write-format-refusal')!.textContent).toContain('Add a color');
    expect(one('write-waiting')).toBeNull();

    tags.next(READ);
    await settle();
    expect(filaments.prepareTagWrite).not.toHaveBeenCalled();
    expect(reader.forget).toHaveBeenCalledWith(READ.uid);
  });

  it('offers a retry when the formats cannot be loaded', async () => {
    await setUp();
    filaments.getTagWriteOptions.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 0 }))
    );
    TestBed.resetTestingModule();
    tags = new Subject<TagRead>();
    // Re-create with a failing load.
    await TestBed.configureTestingModule({
      imports: [WriteTagSheetComponent],
      providers: [
        { provide: TagReaderService, useValue: reader },
        { provide: FilamentService, useValue: filaments },
        { provide: MatBottomSheetRef, useValue: sheetRef },
        { provide: LoggingService, useValue: { logEvent: vi.fn() } },
        { provide: MAT_BOTTOM_SHEET_DATA, useValue: { filamentId: 'spool-1' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(WriteTagSheetComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();

    expect(one('write-retry-load')).not.toBeNull();
    filaments.getTagWriteOptions.mockReturnValue(
      of({ recommendedFormat: null, formats: [OPENSPOOL] })
    );
    one('write-retry-load')!.click();
    fixture.detectChanges();
    expect(checked()).toBe('OpenSpool');
  });

  it('after creating a spool, asks and offers "Not now", which closes with nothing', async () => {
    await setUp(undefined, { filamentId: 'spool-1', afterCreate: true });

    expect(el.textContent).toContain('Write a tag for this spool?');
    const cancel = one('write-cancel')!;
    expect(cancel.textContent!.trim()).toBe('Not now');
    cancel.click();
    expect(sheetRef.dismiss).toHaveBeenCalledWith(undefined);
  });
});
