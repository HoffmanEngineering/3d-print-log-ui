import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest, of } from 'rxjs';
import {
  catchError,
  distinctUntilChanged,
  map,
  shareReplay,
  switchMap,
} from 'rxjs/operators';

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

/**
 * Left alone when the story makes the page behind it inert: overlays (a select's panel, a dialog),
 * toasts, and the live region screen readers hear announcements through.
 */
const KEEP_LIVE =
  '.cdk-overlay-container, .cdk-live-announcer-element, #toast-container, .toast-container, script, style, link, template';

/** A dialog open above the story owns the keyboard. */
const OPEN_DIALOG =
  '.cdk-overlay-container [role="dialog"], .cdk-overlay-container [role="alertdialog"]';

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
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'Your year in prints',
    '(document:keydown)': 'onKey($event)',
  },
})
export class YearRecapStoryComponent {
  private readonly service = inject(YearRecapService);
  private readonly router = inject(Router);
  private readonly logging = inject(LoggingService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** Bumped by "Try again" to refetch. */
  private readonly attempt = signal(0);

  private readonly year$ = inject(ActivatedRoute).paramMap.pipe(
    map((params) => Number(params.get('year'))),
    distinctUntilChanged(),
    shareReplay({ bufferSize: 1, refCount: true })
  );
  private readonly year = toSignal(this.year$);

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

  /** Back to the intro whenever the route's year changes. */
  protected readonly index = linkedSignal({
    source: this.year,
    computation: () => 0,
  });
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
    this.setUpModal();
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

    let opened: number | null = null;
    effect(() => {
      const r = this.recap();
      if (r && opened !== r.year) {
        opened = r.year;
        const slides = untracked(this.slides).length;
        this.logging.logEvent('YearRecapStory_Opened', {
          year: r.year,
          slides,
        });
      }
    });
  }

  /**
   * A full-screen modal: everything behind it is inert while it is open, focus moves in once there
   * is something to show, and goes back where it was on the way out.
   */
  private setUpModal(): void {
    if (!this.isBrowser) return;
    const returnTo =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const madeInert: HTMLElement[] = [];

    afterNextRender(
      () => {
        for (
          let node: HTMLElement | null = this.host.nativeElement;
          node && node !== document.body;
          node = node.parentElement
        ) {
          for (const sibling of Array.from(
            node.parentElement?.children ?? []
          )) {
            if (
              sibling === node ||
              !(sibling instanceof HTMLElement) ||
              sibling.inert ||
              sibling.matches(KEEP_LIVE)
            ) {
              continue;
            }
            sibling.inert = true;
            madeInert.push(sibling);
          }
        }
      },
      { injector: this.injector }
    );

    let focused = false;
    effect(() => {
      const phase = this.state().phase;
      if (focused || phase === 'idle' || phase === 'loading') return;
      focused = true;
      afterNextRender(
        () =>
          this.host.nativeElement
            .querySelector<HTMLElement>('.frame')
            ?.focus({ preventScroll: true }),
        { injector: this.injector }
      );
    });

    inject(DestroyRef).onDestroy(() => {
      for (const el of madeInert) el.inert = false;
      if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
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
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (document.querySelector(OPEN_DIALOG)) return;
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

  /**
   * Left third goes back, the rest goes forward, as in every story viewer. Not on the outro, which
   * is a form: a stray tap there would leave the slide and lose what was typed. Nor for the click
   * that ends a text selection.
   */
  protected onTap(event: MouseEvent): void {
    if (performance.now() - this.swipedAt < SWIPE_CLICK_MS) return;
    if (
      event.target instanceof Element &&
      (event.target.closest(INTERACTIVE) ||
        event.target.closest('[data-kind="outro"]'))
    ) {
      return;
    }
    if (window.getSelection()?.isCollapsed === false) return;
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
    if (!start || window.getSelection()?.isCollapsed === false) return;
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
