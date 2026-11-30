import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { apiUrl } from '../../core/utils/api-url';
import { readImageAsDataUrl } from '../../core/utils/read-image';

/**
 * The print of the year's photo, from the recap's thumbnail path. The request is allowed
 * anonymously, so the public page can show a public print's photo to a logged-out visitor.
 */
@Component({
  selector: 'app-recap-print-thumb',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  styles: `
    :host {
      display: block;
      overflow: hidden;
      aspect-ratio: 1;
      border-radius: 12px;
      background: var(--app-recap-track);
    }
    img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .placeholder {
      display: grid;
      place-items: center;
      block-size: 100%;
      color: var(--app-recap-muted);
    }
  `,
  template: `
    @if (src(); as s) {
      <img [src]="s" [alt]="alt()" />
    } @else {
      <span class="placeholder" aria-hidden="true"
        ><mat-icon>photo_camera</mat-icon></span
      >
    }
  `,
})
export class RecapPrintThumbComponent {
  readonly thumbnailUrl = input<string | null>(null);
  readonly alt = input('');

  private readonly http = inject(HttpClient);
  protected readonly src = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const url = apiUrl(this.thumbnailUrl());
      this.src.set(null);
      if (!url) return;
      const sub = readImageAsDataUrl(this.http, url)
        .pipe(catchError(() => of(null)))
        .subscribe((data) => this.src.set(data));
      onCleanup(() => sub.unsubscribe());
    });
  }
}
