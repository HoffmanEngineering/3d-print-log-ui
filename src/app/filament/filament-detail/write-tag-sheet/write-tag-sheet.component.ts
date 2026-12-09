import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MAT_BOTTOM_SHEET_DATA,
  MatBottomSheetRef,
} from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Subscription, firstValueFrom } from 'rxjs';
import { FilamentService } from 'src/app/core/services/filament.service';
import { LoggingService } from 'src/app/core/services/logging.service';
import { TagReaderService } from 'src/app/core/services/tag-reader.service';
import { TagRead, TagWriteError } from 'src/app/core/types/native-bridge';
import {
  FilamentTagDetail,
  TagReading,
  TagWriteFormat,
} from 'src/app/core/types/tag-reading';
import { readTagUidConflict, tagUidConflictMessage } from '../../tag-uid';

export interface WriteTagSheetData {
  filamentId: string;
  /** Opened right after the spool was created: the sheet asks rather than assumes. */
  afterCreate?: boolean;
}

/** What the spool page does after a write. Undefined when nothing was written. */
export interface WriteTagResult {
  tag: FilamentTagDetail;
}

type Phase =
  | 'loading'
  | 'load-error'
  | 'ready'
  | 'writing'
  | 'confirm-overwrite'
  | 'done';

interface PreviewRow {
  label: string;
  value: string;
  /** Filled from a fallback, not from the spool. */
  defaulted: boolean;
  swatch?: string;
}

const FORMAT_KEY = 'printlog.tagWrite.format';

const WRITE_ERRORS: Record<TagWriteError, string> = {
  'no-session':
    'The phone stopped listening for tags. Close this and try again.',
  'tag-gone':
    'The tag moved away before it was written. Hold it still against the phone and try again.',
  busy: 'Still writing the last tag. Hold on a moment.',
  'unsupported-chip':
    "This kind of tag can't be written here. Use an NTAG213, NTAG215 or NTAG216 sticker or card.",
  'manufacturer-tag':
    "This is a filament maker's own tag. It stays as it is; write to a blank tag instead.",
  'invalid-plan': 'The tag could not be written. Try again.',
  'write-failed':
    "Writing stopped partway. The tag may be locked; if it isn't, hold it still and try again.",
  'verify-failed':
    "The tag didn't read back as written. Hold it still and write it again.",
};

/**
 * The spool page's "Write a tag": shows what the tag will say in each format the spool can be
 * written in, then writes the next blank (or app-written) tag held to the phone, reads it back
 * and links it to the spool. A filament maker's own tag is never written; a tag holding data
 * the app doesn't know is written only after the user says so.
 */
@Component({
  selector: 'app-write-tag-sheet',
  templateUrl: './write-tag-sheet.component.html',
  styleUrls: ['./write-tag-sheet.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, MatIcon, MatProgressSpinner],
})
export class WriteTagSheetComponent {
  private readonly sheetRef =
    inject<MatBottomSheetRef<WriteTagSheetComponent, WriteTagResult>>(
      MatBottomSheetRef
    );
  private readonly data = inject<WriteTagSheetData>(MAT_BOTTOM_SHEET_DATA);
  private readonly tagReader = inject(TagReaderService);
  private readonly filamentService = inject(FilamentService);
  private readonly logging = inject(LoggingService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly afterCreate = this.data.afterCreate === true;
  protected readonly status = this.tagReader.status;
  protected readonly scansOnDemand = this.tagReader.scansOnDemand;
  protected readonly phase = signal<Phase>('loading');
  protected readonly error = signal<string | null>(null);
  protected readonly formats = signal<TagWriteFormat[]>([]);
  protected readonly selected = signal<string | null>(null);

  protected readonly current = computed(
    () => this.formats().find((f) => f.format === this.selected()) ?? null
  );
  protected readonly preview = computed(() => previewRows(this.current()));
  protected readonly writable = computed(
    () => this.current() !== null && this.current()!.refusal === null
  );

  /** The tag waiting for the user's go-ahead to overwrite its unknown data. */
  private pendingRead: TagRead | null = null;
  private written: FilamentTagDetail | null = null;
  private listening: Subscription | null = null;
  private loadSubscription: Subscription | null = null;
  private destroyed = false;

  constructor() {
    this.load();
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.stopListening();
      this.loadSubscription?.unsubscribe();
    });
  }

  protected choose(format: TagWriteFormat): void {
    if (this.phase() !== 'ready') {
      return;
    }
    this.selected.set(format.format);
    this.error.set(null);
    this.remember(format.format);
    this.logging.logEvent('TagWrite_FormatChosen', { format: format.format });
  }

  protected retryLoad(): void {
    this.load();
  }

  protected scan(): void {
    void this.tagReader.scan();
  }

  protected overwrite(): void {
    const read = this.pendingRead;
    this.pendingRead = null;
    if (read) {
      this.logging.logEvent('TagWrite_OverwriteConfirmed');
      void this.write(read, true);
    }
  }

  protected keep(): void {
    this.pendingRead = null;
    this.error.set(null);
    this.phase.set('ready');
  }

  protected openNfcSettings(): void {
    void this.tagReader.openSettings();
  }

  protected close(): void {
    this.sheetRef.dismiss(this.written ? { tag: this.written } : undefined);
  }

  private load(): void {
    this.phase.set('loading');
    this.error.set(null);
    this.loadSubscription?.unsubscribe();
    this.loadSubscription = this.filamentService
      .getTagWriteOptions(this.data.filamentId)
      .subscribe({
        next: (options) => {
          const formats = options.formats ?? [];
          this.formats.set(formats);
          this.selected.set(
            this.initialFormat(formats, options.recommendedFormat)
          );
          this.phase.set('ready');
          this.startListening();
        },
        error: (err: { status?: number }) => {
          this.logging.logEvent('TagWrite_OptionsFailed', {
            status: err?.status ?? 0,
          });
          this.error.set(
            "Couldn't load this spool's tag formats. Check your connection."
          );
          this.phase.set('load-error');
        },
      });
  }

  /** The last format the user chose if it can be written, else the API's pick, else the first. */
  private initialFormat(
    formats: TagWriteFormat[],
    recommended: string | null
  ): string | null {
    const usable = (f: string | null) =>
      f !== null && formats.some((x) => x.format === f && x.refusal === null);
    const remembered = this.remembered();
    if (usable(remembered)) {
      return remembered;
    }
    if (usable(recommended)) {
      return recommended;
    }
    return (
      formats.find((f) => f.refusal === null)?.format ??
      formats[0]?.format ??
      null
    );
  }

  private startListening(): void {
    if (this.listening) {
      return;
    }
    this.listening = this.tagReader
      .listen()
      .subscribe((read) => void this.onTag(read));
    // The sheet opens from a tap, so on iOS that tap opens the phone's scan sheet too.
    void this.tagReader.scan();
  }

  private stopListening(): void {
    this.listening?.unsubscribe();
    this.listening = null;
  }

  private async onTag(read: TagRead): Promise<void> {
    if (this.phase() !== 'ready' || !this.writable()) {
      // Not now: a later tap of this tag must not be swallowed as a repeat.
      this.tagReader.forget(read.uid);
      return;
    }
    if (!read.memory) {
      // Native read the UID only (no reader config): the API can't check what's on the tag.
      this.logging.logEvent('TagWrite_NoMemory');
      this.fail(
        read,
        "Couldn't read what's on that tag. Check your connection, then close this and try again."
      );
      return;
    }
    await this.write(read, false);
  }

  private async write(read: TagRead, overwriteUnknown: boolean): Promise<void> {
    const format = this.selected();
    if (!format) {
      return;
    }
    this.phase.set('writing');
    this.error.set(null);

    let plan;
    try {
      plan = await firstValueFrom(
        this.filamentService.prepareTagWrite(
          this.data.filamentId,
          format,
          read,
          overwriteUnknown
        )
      );
    } catch (err) {
      if (this.destroyed) return;
      this.refused(read, err);
      return;
    }
    if (this.destroyed) return;

    const result = await this.tagReader.write(read.uid, plan.pages);
    if (this.destroyed) return;
    if (!result.ok) {
      this.fail(
        read,
        WRITE_ERRORS[result.error ?? 'write-failed'] ??
          WRITE_ERRORS['write-failed']
      );
      return;
    }
    if (!result.memory) {
      this.fail(read, WRITE_ERRORS['verify-failed']);
      return;
    }

    try {
      this.written = await firstValueFrom(
        this.filamentService.confirmTagWrite(
          this.data.filamentId,
          format,
          read.uid,
          result.memory
        )
      );
    } catch (err) {
      if (this.destroyed) return;
      const conflict = readTagUidConflict(err as { status?: number });
      this.logging.logEvent('TagWrite_ConfirmFailed', {
        status: (err as { status?: number })?.status ?? 0,
        conflict: conflict !== null,
      });
      this.fail(
        read,
        conflict
          ? `The tag was written, but ${tagUidConflictMessage(read.uid, conflict)}`
          : (problemDetail(err) ??
              "The tag was written but couldn't be saved to this spool. Check your connection and hold it to the phone again.")
      );
      return;
    }
    if (this.destroyed) return;

    this.logging.logEvent('TagWrite_Written', { format });
    this.stopListening();
    this.phase.set('done');
  }

  /** A 422 from prepare: the tag must not, or may not yet, be written. */
  private refused(read: TagRead, err: unknown): void {
    const code = problemCode(err);
    this.logging.logEvent('TagWrite_Refused', {
      code: code ?? 'none',
      status: (err as { status?: number })?.status ?? 0,
    });
    if (code === 'unknown-data') {
      this.pendingRead = read;
      this.phase.set('confirm-overwrite');
      return;
    }
    this.fail(
      read,
      problemDetail(err) ??
        "Couldn't prepare the tag. Check your connection and try again."
    );
  }

  /** Back to waiting for a tag, with the message; the same tag can be tapped again at once. */
  private fail(read: TagRead, message: string): void {
    this.tagReader.forget(read.uid);
    this.error.set(message);
    this.phase.set('ready');
  }

  private remembered(): string | null {
    if (!this.isBrowser) return null;
    try {
      return localStorage.getItem(FORMAT_KEY);
    } catch {
      return null;
    }
  }

  private remember(format: string): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(FORMAT_KEY, format);
    } catch {
      // Storage is blocked: the API's recommendation is used next time.
    }
  }
}

function problemCode(err: unknown): string | null {
  const body = (err as { error?: { code?: unknown } })?.error;
  return typeof body?.code === 'string' ? body.code : null;
}

function problemDetail(err: unknown): string | null {
  const e = err as { status?: number; error?: { detail?: unknown } };
  return e?.status === 422 && typeof e.error?.detail === 'string'
    ? e.error.detail
    : null;
}

function range(lo?: number, hi?: number): string | null {
  if (lo == null && hi == null) return null;
  const a = lo ?? hi;
  const b = hi ?? lo;
  return a === b ? `${a} °C` : `${a}–${b} °C`;
}

/** What the tag will say, one row per field, each marked when a fallback filled it. */
function previewRows(format: TagWriteFormat | null): PreviewRow[] {
  const r: TagReading | null = format?.reading ?? null;
  if (!format || !r) return [];
  const defaulted = new Set(format.defaulted ?? []);
  const any = (...keys: string[]) => keys.some((k) => defaulted.has(k));
  const rows: (PreviewRow | null)[] = [
    r.brand
      ? { label: 'Brand', value: r.brand, defaulted: any('brand') }
      : null,
    r.materialType
      ? {
          label: 'Material',
          value: r.materialType,
          defaulted: any('materialType'),
        }
      : null,
    r.colors?.[0]
      ? {
          label: 'Color',
          value: `#${r.colors[0].replace('#', '').slice(0, 6).toUpperCase()}`,
          defaulted: false,
          swatch: `#${r.colors[0].replace('#', '').slice(0, 6)}`,
        }
      : null,
    range(r.hotendMinC, r.hotendMaxC)
      ? {
          label: 'Nozzle',
          value: range(r.hotendMinC, r.hotendMaxC)!,
          defaulted: any('hotendMinC', 'hotendMaxC'),
        }
      : null,
    range(r.bedMinC, r.bedMaxC)
      ? {
          label: 'Bed',
          value: range(r.bedMinC, r.bedMaxC)!,
          defaulted: any('bedMinC', 'bedMaxC'),
        }
      : null,
    r.diameterMm != null
      ? {
          label: 'Diameter',
          value: `${r.diameterMm} mm`,
          defaulted: any('diameterMm'),
        }
      : null,
    r.netWeightG != null
      ? {
          label: 'Weight',
          value: `${r.netWeightG} g`,
          defaulted: any('netWeightG'),
        }
      : null,
    r.lengthM != null
      ? {
          label: 'Length',
          value: `${r.lengthM} m`,
          defaulted: any('lengthM'),
        }
      : null,
  ];
  return rows.filter((row): row is PreviewRow => row !== null);
}
