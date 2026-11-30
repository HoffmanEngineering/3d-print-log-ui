import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest, of } from 'rxjs';
import { catchError, map, startWith, switchMap } from 'rxjs/operators';

import { LoggingService } from '../../core/services/logging.service';
import { MetaTagService } from '../../core/services/meta-tag.service';
import {
  SEO_PENDING,
  SeoLookupState,
  SeoService,
} from '../../core/services/seo.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { PublicYearRecap } from '../../core/types/year-recap';
import { NotFoundComponent } from '../../not-found/not-found.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { SkeletonComponent } from '../../shared/skeleton/skeleton.component';
import { withDeferredSkeleton } from '../../shared/skeleton/deferred-skeleton';
import { RecapPrintThumbComponent } from '../print-thumb/recap-print-thumb.component';
import { BadgesSlideComponent } from '../slides/badges-slide/badges-slide.component';
import { PaletteSlideComponent } from '../slides/palette-slide/palette-slide.component';
import { PersonaSlideComponent } from '../slides/persona-slide/persona-slide.component';
import { compact, mass } from '../slides/recap-format';
import { RhythmSlideComponent } from '../slides/rhythm-slide/rhythm-slide.component';
import { TotalsSlideComponent } from '../slides/totals-slide/totals-slide.component';
import { publicAsRecap } from './public-as-recap';

/** The API's slugs: ten lowercase letters and digits. Anything else is not a recap. */
const SLUG = /^[a-z0-9]{10}$/;

type PageState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'ready'; recap: PublicYearRecap }
  | { phase: 'missing' }
  | { phase: 'error' };

const IDLE: PageState = { phase: 'idle' };
const LOADING: PageState = { phase: 'loading' };
const MISSING: PageState = { phase: 'missing' };
const ERROR: PageState = { phase: 'error' };

/**
 * `/recap/:year/:slug`: someone's public year in prints, as one scrolling page built from the
 * story's slides. No guard and no resolver: it must render for logged-out visitors, and a missing
 * or private recap (the API answers both with the same 404) shows the app's not-found page.
 */
@Component({
  selector: 'app-public-year-recap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule,
    RouterLink,
    NotFoundComponent,
    EmptyStateComponent,
    SkeletonComponent,
    RecapPrintThumbComponent,
    TotalsSlideComponent,
    RhythmSlideComponent,
    PaletteSlideComponent,
    BadgesSlideComponent,
    PersonaSlideComponent,
  ],
  templateUrl: './public-year-recap.component.html',
  styleUrl: './public-year-recap.component.scss',
})
export class PublicYearRecapComponent {
  private readonly service = inject(YearRecapService);
  private readonly seoService = inject(SeoService);
  private readonly metaTags = inject(MetaTagService);
  private readonly logging = inject(LoggingService);

  private readonly params$ = inject(ActivatedRoute).paramMap.pipe(
    map((p) => ({
      year: Number(p.get('year')),
      slug: p.get('slug') ?? '',
    }))
  );

  /** Bumped by "Try again". */
  private readonly attempt = signal(0);

  protected readonly state = toSignal(
    combineLatest([this.params$, toObservable(this.attempt)]).pipe(
      switchMap(([{ year, slug }]) =>
        Number.isInteger(year) && SLUG.test(slug)
          ? this.service.getPublic(year, slug).pipe(
              map(
                (recap): PageState =>
                  recap ? { phase: 'ready', recap } : MISSING
              ),
              // Not "not found": the recap may well exist, and the visitor can try again.
              catchError(() => of(ERROR)),
              withDeferredSkeleton(LOADING)
            )
          : of(MISSING)
      )
    ),
    { initialValue: IDLE }
  );

  private readonly seo = toSignal(
    this.params$.pipe(
      switchMap(({ slug }) =>
        SLUG.test(slug)
          ? this.seoService
              .forRecap(slug)
              .pipe(startWith<SeoLookupState>(SEO_PENDING))
          : of<SeoLookupState>({ kind: 'not-public' })
      )
    ),
    { initialValue: SEO_PENDING as SeoLookupState }
  );

  protected readonly recap = computed(() => {
    const s = this.state();
    return s.phase === 'ready' ? s.recap : null;
  });
  protected readonly slides = computed(() => {
    const r = this.recap();
    return r ? publicAsRecap(r) : null;
  });
  protected readonly hasRhythm = computed(() =>
    (this.recap()?.printsByMonth ?? []).some((n) => n > 0)
  );

  protected readonly compact = compact;
  protected readonly mass = mass;

  constructor() {
    effect(() => {
      const phase = this.state().phase;
      const seo = this.seo();
      const recap = this.recap();
      // Not-found and error pages stay out of the index, whatever /seo said: it knows the slug,
      // not the year in the URL.
      if (phase === 'missing' || phase === 'error') {
        this.metaTags.preventIndexing();
        return;
      }
      if (!recap) return;
      if (seo.kind === 'ok') {
        this.metaTags.applySeoMetadata(seo.seo);
        return;
      }
      if (seo.kind === 'not-public') {
        this.metaTags.preventIndexing();
      }
      this.metaTags.setTitle(
        `${recap.displayName}'s ${recap.year} in prints | 3D Print Log`
      );
    });

    // A public recap lifts the shell's noindex; the next page, reached in-app, gets it back.
    inject(DestroyRef).onDestroy(() => this.metaTags.restoreShellRobots());
  }

  protected retry(): void {
    this.attempt.update((n) => n + 1);
  }

  protected signUpClicked(): void {
    this.logging.logEvent('YearRecapPublic_SignupClicked', {
      year: this.recap()?.year,
    });
  }
}
