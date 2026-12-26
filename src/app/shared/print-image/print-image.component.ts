import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  PLATFORM_ID,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PrintService } from '../../core/services/print.service';

/** How far outside the viewport a lazy photo starts loading, so scrolling rarely catches up. */
const LAZY_MARGIN = '600px 0px';

@Component({
  selector: 'app-print-image',
  templateUrl: './print-image.component.html',
  styleUrls: ['./print-image.component.scss'],
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintImageComponent implements OnInit {
  readonly printId = input<number>();
  readonly imageId = input<number>();
  /**
   * The DTO's thumbnail path (relative to the API base), for a small slot. Absent or null
   * (an API older than #281, or a print without an image) fetches the full image.
   */
  readonly thumbnailUrl = input<string | null | undefined>();
  readonly imageData = model<string>(null);
  readonly showDeleteOnHover = input(false);
  /** Meaningful alternative text; falls back to a generic description. */
  readonly alt = input<string>();

  /**
   * `lazy` waits to fetch the photo until it is about to scroll into view, for a long list. The
   * browser's own `loading="lazy"` cannot do it: the photo is fetched here, with the user's
   * token, before there is an `<img>` for the browser to hold back.
   */
  readonly loading = input<'eager' | 'lazy'>('eager');

  readonly delete = output();

  protected readonly imageHovered = signal(false);

  // Reset whenever the image changes. Without this a single failure would
  // persist across carousel navigation, showing "Image unavailable" for every
  // subsequent image.
  protected readonly imageFailed = linkedSignal({
    source: () => [this.imageId(), this.imageData()],
    computation: () => false,
  });

  private readonly printService = inject(PrintService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  ngOnInit() {
    if (this.imageData() === null && this.printId() > 0 && this.imageId() > 0) {
      if (this.loading() === 'lazy') {
        this.whenNearViewport(() => this.fetchImage());
      } else {
        this.fetchImage();
      }
    }
  }

  private fetchImage(): void {
    const thumbnail = this.thumbnailUrl();
    const request = thumbnail
      ? this.printService.getPrintImage(
          this.printId(),
          this.imageId(),
          thumbnail
        )
      : this.printService.getPrintImage(this.printId(), this.imageId());
    request.subscribe((data) => {
      this.imageData.set(data);
    });
  }

  /** Runs `load` once, when this element comes within LAZY_MARGIN of the viewport. */
  private whenNearViewport(load: () => void): void {
    if (!this.isBrowser || typeof IntersectionObserver === 'undefined') {
      load();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          load();
        }
      },
      { rootMargin: LAZY_MARGIN }
    );
    observer.observe(this.host.nativeElement);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  protected onImageError(): void {
    this.imageFailed.set(true);
  }

  handleDeleteClick(event: Event) {
    event.stopPropagation();
    event.preventDefault();

    this.delete.emit();
  }
}
