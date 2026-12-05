import { isPlatformBrowser, NgOptimizedImage } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  input,
  OnInit,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { LocalStorageService } from '../../core/services/local-storage.service';
import { LoggingService } from '../../core/services/logging.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { YearRecap } from '../../core/types/year-recap';
import { persona } from '../personas';
import { compact, whole } from '../slides/recap-format';
import { inBannerWindow, YEAR_RECAP_CONFIG } from '../year-recap.config';

/**
 * "Your 2026 is sliced and ready", on the prints list and analytics from Dec 10 to Jan 31.
 * Renders nothing outside those dates, once dismissed for the year, and for a user with no prints
 * that year. Only asks the API inside the window.
 */
@Component({
  selector: 'app-year-recap-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, NgOptimizedImage, RouterLink],
  templateUrl: './year-recap-banner.component.html',
  styleUrl: './year-recap-banner.component.scss',
})
export class YearRecapBannerComponent implements OnInit {
  /** Where it is shown, for the analytics events. */
  readonly placement = input.required<'prints' | 'analytics'>();

  private readonly config = inject(YEAR_RECAP_CONFIG);
  private readonly storage = inject(LocalStorageService);
  private readonly logging = inject(LoggingService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly year = this.config.year;
  protected readonly recap = signal<YearRecap | null>(null);
  private readonly dismissed = signal(false);

  protected readonly visible = computed(
    () => this.recap() !== null && !this.dismissed()
  );
  protected readonly art = computed(() =>
    persona(this.recap()?.persona ?? 'maker')
  );
  protected readonly summary = computed(() => {
    const s = this.recap()?.stats;
    if (!s) return '';
    const prints = `${whole(s.printCount)} ${s.printCount === 1 ? 'print' : 'prints'}`;
    return `${prints}, ${compact(s.printHours)} hours.`;
  });

  private get storageKey(): string {
    return `yearRecapBannerDismissed:${this.year}`;
  }

  ngOnInit(): void {
    if (
      !this.isBrowser ||
      !inBannerWindow(this.config, new Date()) ||
      this.storage.getItem(this.storageKey) === 'true'
    ) {
      return;
    }
    // Resolved here rather than injected: outside the window the banner must not ask the API,
    // and the pages it sits on don't need the recap's HTTP client in their own tests.
    this.injector
      .get(YearRecapService)
      .get(this.year)
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((r) => this.recap.set(r));
  }

  protected opened(): void {
    this.logging.logEvent('YearRecapBanner_Clicked', {
      year: this.year,
      placement: this.placement(),
    });
  }

  protected dismiss(): void {
    this.storage.setItem(this.storageKey, 'true');
    this.dismissed.set(true);
    this.logging.logEvent('YearRecapBanner_Dismissed', {
      year: this.year,
      placement: this.placement(),
    });
  }
}
