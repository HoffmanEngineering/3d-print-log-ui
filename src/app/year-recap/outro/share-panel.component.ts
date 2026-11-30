import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  InjectionToken,
  input,
  linkedSignal,
  output,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
  MatSlideToggleChange,
  MatSlideToggleModule,
} from '@angular/material/slide-toggle';
import { firstValueFrom } from 'rxjs';

import { LoggingService } from '../../core/services/logging.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { YearRecap } from '../../core/types/year-recap';

/** The parts of `navigator` sharing uses; a token so specs can stand in for the browser. */
export interface RecapNavigator {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
  clipboard?: { writeText(text: string): Promise<void> };
}

export const RECAP_NAVIGATOR = new InjectionToken<RecapNavigator | null>(
  'RECAP_NAVIGATOR',
  {
    providedIn: 'root',
    factory: () =>
      isPlatformBrowser(inject(PLATFORM_ID))
        ? (navigator as RecapNavigator)
        : null,
  }
);

/** How long "Copied" stays before the status clears. */
const COPY_STATUS_MS = 2500;

/**
 * Download the story image, share it where the browser can share files (phones, mostly), and
 * make the recap public with a link to copy. Desktop browsers without file sharing get download
 * and copy-link only.
 */
@Component({
  selector: 'app-recap-share-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatSlideToggleModule],
  templateUrl: './share-panel.component.html',
  styleUrls: ['./outro-panel.scss', './share-panel.component.scss'],
})
export class SharePanelComponent {
  readonly recap = input.required<YearRecap>();
  /** The recap with its new visibility and public link. */
  readonly recapChange = output<YearRecap>();

  private readonly service = inject(YearRecapService);
  private readonly logging = inject(LoggingService);
  private readonly nav = inject(RECAP_NAVIGATOR);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isPublic = linkedSignal(() => this.recap().isPublic);
  protected readonly publicUrl = linkedSignal(() => this.recap().publicUrl);
  protected readonly busy = signal<'download' | 'share' | 'visibility' | null>(
    null
  );
  protected readonly message = signal('');
  protected readonly copyStatus = signal('');

  /** Only when the browser can share an image file, not just a link. */
  protected readonly canShareFiles = computed(() => {
    const nav = this.nav;
    if (!nav?.share || !nav.canShare || typeof File === 'undefined') {
      return false;
    }
    try {
      return nav.canShare({
        files: [new File([''], 'probe.png', { type: 'image/png' })],
      });
    } catch {
      return false;
    }
  });

  protected readonly fileName = computed(
    () => `my-${this.recap().year}-in-prints.png`
  );

  /**
   * The current version's image, fetched or in flight. Download and Share both wait on it, so two
   * clicks never ask twice.
   */
  private image: { version: number; blob: Promise<Blob> } | null = null;
  private copyTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.copyTimer));

    // Fetched ahead where files can be shared, and again for each new version (a new featured
    // print): iOS Safari drops a share() that first waits on the network, as no longer a response
    // to the tap.
    effect(() => {
      this.recap().version;
      if (this.canShareFiles()) {
        untracked(() => void this.storyImage().catch(() => undefined));
      }
    });
  }

  private storyImage(): Promise<Blob> {
    const { year, version } = this.recap();
    if (this.image?.version === version) return this.image.blob;
    const blob = firstValueFrom(this.service.storyImage(year, version));
    const entry = { version, blob };
    this.image = entry;
    // A failure is not kept, so the next click asks again.
    blob.catch(() => {
      if (this.image === entry) this.image = null;
    });
    return blob;
  }

  protected async download(): Promise<void> {
    this.busy.set('download');
    this.message.set('');
    try {
      const blob = await this.storyImage();
      const url = URL.createObjectURL(blob);
      // In the page for the click: Firefox ignores a click on a detached link.
      const a = document.createElement('a');
      a.href = url;
      a.download = this.fileName();
      a.hidden = true;
      document.body.appendChild(a);
      try {
        a.click();
      } finally {
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      this.logging.logEvent('YearRecapShare_Downloaded', {
        year: this.recap().year,
      });
    } catch {
      this.message.set("The image didn't download. Try again.");
    } finally {
      this.busy.set(null);
    }
  }

  protected async share(): Promise<void> {
    const nav = this.nav;
    if (!nav?.share) return;
    this.busy.set('share');
    this.message.set('');
    try {
      const blob = await this.storyImage();
      const year = this.recap().year;
      await nav.share({
        files: [new File([blob], this.fileName(), { type: 'image/png' })],
        title: `My ${year} in prints`,
        text: `My ${year} in prints, from 3D Print Log`,
      });
      this.logging.logEvent('YearRecapShare_Shared', { year });
    } catch (e) {
      // Closing the share sheet is not a failure.
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        this.message.set(
          "Sharing didn't work here. Download the image instead."
        );
      }
    } finally {
      this.busy.set(null);
    }
  }

  protected setPublic(event: MatSlideToggleChange): void {
    const isPublic = event.checked;
    const year = this.recap().year;
    this.busy.set('visibility');
    this.message.set('');
    this.service
      .setVisibility(year, isPublic)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ publicUrl }) => {
          this.isPublic.set(isPublic);
          this.publicUrl.set(publicUrl);
          this.busy.set(null);
          if (isPublic) {
            this.logging.logEvent('YearRecapShare_MadePublic', { year });
          }
          this.recapChange.emit({ ...this.recap(), isPublic, publicUrl });
        },
        error: () => {
          event.source.checked = !isPublic;
          this.busy.set(null);
          this.message.set(
            isPublic
              ? "Your recap wasn't made public. Try again."
              : 'Your recap is still public. Try again.'
          );
        },
      });
  }

  protected async copyLink(): Promise<void> {
    const url = this.publicUrl();
    if (!url) return;
    clearTimeout(this.copyTimer);
    this.copyStatus.set('');
    let ok = false;
    try {
      await this.nav!.clipboard!.writeText(url);
      ok = true;
    } catch {
      ok = false;
    }
    this.copyStatus.set(
      ok ? 'Copied' : 'Copy failed. Select the link and copy it.'
    );
    this.copyTimer = setTimeout(() => this.copyStatus.set(''), COPY_STATUS_MS);
  }
}
