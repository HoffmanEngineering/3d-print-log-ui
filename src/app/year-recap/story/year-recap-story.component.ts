import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

import { LoggingService } from '../../core/services/logging.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { YearRecap } from '../../core/types/year-recap';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { SkeletonComponent } from '../../shared/skeleton/skeleton.component';
import { withDeferredSkeleton } from '../../shared/skeleton/deferred-skeleton';
import { BadgesSlideComponent } from '../slides/badges-slide/badges-slide.component';
import { buildSlides, SlideKind } from '../slides/build-slides';
import { CommunitySlideComponent } from '../slides/community-slide/community-slide.component';
import { FailuresSlideComponent } from '../slides/failures-slide/failures-slide.component';
import { HighlightsSlideComponent } from '../slides/highlights-slide/highlights-slide.component';
import { IntroSlideComponent } from '../slides/intro-slide/intro-slide.component';
import { OutroSlideComponent } from '../slides/outro-slide/outro-slide.component';
import { PaletteSlideComponent } from '../slides/palette-slide/palette-slide.component';
import { PersonaSlideComponent } from '../slides/persona-slide/persona-slide.component';
import { RhythmSlideComponent } from '../slides/rhythm-slide/rhythm-slide.component';
import { TotalsSlideComponent } from '../slides/totals-slide/totals-slide.component';

/**
 * - `idle`: the request is in flight and not yet slow enough for a placeholder. Renders nothing,
 *   so neither the skeleton nor the empty state flashes on a fast answer.
 * - `empty`: the API's 404, no print logged that year.
 */
type StoryState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'ready'; recap: YearRecap }
  | { phase: 'empty'; year: number }
  | { phase: 'error' };

const IDLE: StoryState = { phase: 'idle' };
const LOADING: StoryState = { phase: 'loading' };

/** Horizontal travel, in CSS px, that turns a pointer drag into a swipe. */
const SWIPE_PX = 50;
/** The click a browser sends after a swipe arrives within this window and is ignored. */
const SWIPE_CLICK_MS = 500;

/** Elements a tap on the slide must leave alone (the outro's form and buttons). */
const INTERACTIVE =
  'a, button, input, select, textarea, label, [role="button"], [role="combobox"], [role="listbox"], [role="option"], [role="switch"], [contenteditable], mat-form-field, [data-no-tap]';

/** Where the arrow keys and Escape belong to the control, not the story. */
const FIELDS =
  'input, textarea, select, [role="combobox"], [role="listbox"], [role="option"], [contenteditable]';

@Component({
  selector: 'app-year-recap-story',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule,
    MatIconModule,
    RouterLink,
    EmptyStateComponent,
    SkeletonComponent,
    IntroSlideComponent,
    TotalsSlideComponent,
    RhythmSlideComponent,
    PaletteSlideComponent,
    HighlightsSlideComponent,
    FailuresSlideComponent,
    BadgesSlideComponent,
    PersonaSlideComponent,
    CommunitySlideComponent,
    OutroSlideComponent,
  ],
  templateUrl: './year-recap-story.component.html',
  styleUrl: './year-recap-story.component.scss',
  host: {
    '(document:keydown)': 'onKey($event)',
  },
})
export class YearRecapStoryComponent {
  private readonly service = inject(YearRecapService);
  private readonly router = inject(Router);
  private readonly logging = inject(LoggingService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Bumped by "Try again" to refetch. */
  private readonly attempt = signal(0);

  private readonly year$ = inject(ActivatedRoute).paramMap.pipe(
    map((params) => Number(params.get('year')))
  );

  protected readonly state = toSignal(
    combineLatest([this.year$, toObservable(this.attempt)]).pipe(
      switchMap(([year]) =>
        Number.isInteger(year) && year >= 2000 && year <= 2999
          ? this.service.get(year).pipe(
              map(
                (recap): StoryState =>
                  recap ? { phase: 'ready', recap } : { phase: 'empty', year }
              ),
              catchError(() => of<StoryState>({ phase: 'error' })),
              withDeferredSkeleton(LOADING)
            )
          : of<StoryState>({ phase: 'empty', year })
      )
    ),
    { initialValue: IDLE }
  );

  /** Set when the outro changes the recap (a new featured print bumps its version). */
  private readonly updated = signal<YearRecap | null>(null);

  protected readonly recap = computed(() => {
    const s = this.state();
    if (s.phase !== 'ready') return null;
    const updated = this.updated();
    return updated && updated.year === s.recap.year ? updated : s.recap;
  });

  protected readonly slides = computed<SlideKind[]>(() => {
    const r = this.recap();
    return r ? buildSlides(r.stats, r.community) : [];
  });

  protected readonly index = signal(0);
  protected readonly direction = signal<'forward' | 'back'>('forward');

  /** One element, keyed by index, so each move renders a fresh slide and replays its entrance. */
  protected readonly current = computed(() => {
    const kinds = this.slides();
    const index = Math.min(this.index(), Math.max(kinds.length - 1, 0));
    return kinds.length ? [{ kind: kinds[index], index }] : [];
  });

  protected readonly reducedMotion = signal(false);

  private pointerStart: { x: number; y: number } | null = null;
  private swipedAt = -Infinity;

  constructor() {
    if (this.isBrowser && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion.set(query.matches);
      const onChange = (e: MediaQueryListEvent) =>
        this.reducedMotion.set(e.matches);
      query.addEventListener?.('change', onChange);
      inject(DestroyRef).onDestroy(() =>
        query.removeEventListener?.('change', onChange)
      );
    }

    let opened = false;
    effect(() => {
      const r = this.recap();
      if (r && !opened) {
        opened = true;
        const slides = untracked(this.slides).length;
        this.logging.logEvent('YearRecapStory_Opened', {
          year: r.year,
          slides,
        });
      }
    });
  }

  protected next(): void {
    this.go(this.index() + 1);
  }

  protected previous(): void {
    this.go(this.index() - 1);
  }

  protected exit(): void {
    void this.router.navigateByUrl('/home-redirect');
  }

  protected retry(): void {
    this.attempt.update((n) => n + 1);
  }

  protected onRecapChanged(recap: YearRecap): void {
    this.updated.set(recap);
  }

  private go(target: number): void {
    const last = this.slides().length - 1;
    const index = Math.max(0, Math.min(target, last));
    if (index === this.index()) return;
    this.direction.set(index > this.index() ? 'forward' : 'back');
    this.index.set(index);
    this.logging.logEvent('YearRecapStory_SlideViewed', {
      kind: this.slides()[index],
      index,
    });
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || this.recap() === null) return;
    // Arrow keys move the caret in a field, and Escape closes a select's panel.
    if (event.target instanceof Element && event.target.closest(FIELDS)) {
      return;
    }
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        this.next();
        break;
      case 'ArrowLeft':
        event.preventDefault();
        this.previous();
        break;
      case 'Escape':
        this.exit();
        break;
    }
  }

  /** Left third goes back, the rest goes forward, as in every story viewer. */
  protected onTap(event: MouseEvent): void {
    if (performance.now() - this.swipedAt < SWIPE_CLICK_MS) return;
    if (event.target instanceof Element && event.target.closest(INTERACTIVE)) {
      return;
    }
    const stage = event.currentTarget as HTMLElement;
    const rect = stage.getBoundingClientRect();
    if (event.clientX - rect.left < rect.width / 3) {
      this.previous();
    } else {
      this.next();
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    const interactive =
      event.target instanceof Element && event.target.closest(INTERACTIVE);
    this.pointerStart = interactive
      ? null
      : { x: event.clientX, y: event.clientY };
  }

  protected onPointerUp(event: PointerEvent): void {
    const start = this.pointerStart;
    this.pointerStart = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
      this.swipedAt = performance.now();
      if (dx < 0) {
        this.next();
      } else {
        this.previous();
      }
    }
  }

  protected onPointerCancel(): void {
    this.pointerStart = null;
  }
}
