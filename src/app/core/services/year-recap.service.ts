import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { MonoTypeOperatorFunction, Observable, of, throwError } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import {
  PrintGoal,
  PrintGoalMetric,
  PublicYearRecap,
  YearRecap,
} from '../types/year-recap';

/** The year recap ("Year in Prints") endpoints and the yearly print goals. */
@Injectable({ providedIn: 'root' })
export class YearRecapService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.printLogApiUrl}/api`;

  /** Public endpoints must say so, or the auth interceptor drops a logged-out request. */
  private readonly anonymousHeaders = new HttpHeaders().set(
    'allow-anonymous-request',
    'true'
  );

  /**
   * Each year's answer, kept for the session: the banners ask on every prints-list and analytics
   * visit. A 404 (null) is kept too; an error is not, so "Try again" asks again. Writes that change
   * a recap drop it.
   */
  private readonly recaps = new Map<number, Observable<YearRecap | null>>();

  /** The signed-in user's recap, or null when they logged no print that year (the API's 404). */
  get(year: number): Observable<YearRecap | null> {
    const cached = this.recaps.get(year);
    if (cached) return cached;
    const request = this.http
      .get<YearRecap>(`${this.base}/YearRecaps/${year}`)
      .pipe(
        catchError((err: unknown) =>
          err instanceof HttpErrorResponse && err.status === 404
            ? of(null)
            : throwError(() => err)
        ),
        tap({ error: () => this.recaps.delete(year) }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    this.recaps.set(year, request);
    return request;
  }

  /** `printId` null restores the default (the longest successful print with a photo). */
  setFeaturedPrint(year: number, printId: number | null): Observable<void> {
    return this.http
      .put<void>(`${this.base}/YearRecaps/${year}/featured-print`, { printId })
      .pipe(this.forget(year));
  }

  /** Turning it off keeps the slug, so turning it back on restores the same link. */
  setVisibility(
    year: number,
    isPublic: boolean
  ): Observable<{ publicUrl: string | null }> {
    return this.http
      .put<{
        publicUrl: string | null;
      }>(`${this.base}/YearRecaps/${year}/visibility`, { isPublic })
      .pipe(this.forget(year));
  }

  /** The 1080×1920 story image. Authenticated, so fetch it with {@link storyImage}. */
  storyImageUrl(year: number, version: number): string {
    return `${this.base}/YearRecaps/${year}/story-image?v=${version}`;
  }

  /** The story image as a blob: the endpoint needs the bearer token a plain link can't send. */
  storyImage(year: number, version: number): Observable<Blob> {
    return this.http.get(this.storyImageUrl(year, version), {
      responseType: 'blob',
    });
  }

  /**
   * A public recap, or null when there is none to show: the API's 404 (missing, or made private),
   * or a slug from another year's URL, so `/recap/2025/<slug of 2026>` does not render. Any other
   * failure errors, for the page to offer a retry. It backs a public route with no resolver, so an
   * error never bounces a logged-out visitor.
   */
  getPublic(year: number, slug: string): Observable<PublicYearRecap | null> {
    return this.http
      .get<PublicYearRecap>(
        `${this.base}/YearRecaps/public/${encodeURIComponent(slug)}`,
        { headers: this.anonymousHeaders }
      )
      .pipe(
        map((r) => (r && r.year === year ? r : null)),
        catchError((err: unknown) =>
          err instanceof HttpErrorResponse && err.status === 404
            ? of(null)
            : throwError(() => err)
        )
      );
  }

  goals(year: number): Observable<PrintGoal[]> {
    return this.http.get<PrintGoal[]>(`${this.base}/PrintGoals/${year}`);
  }

  saveGoal(
    year: number,
    metric: PrintGoalMetric,
    target: number
  ): Observable<PrintGoal> {
    return this.http
      .put<PrintGoal>(`${this.base}/PrintGoals/${year}`, { metric, target })
      .pipe(this.forget());
  }

  deleteGoal(year: number, metric: PrintGoalMetric): Observable<void> {
    return this.http
      .delete<void>(`${this.base}/PrintGoals/${year}`, {
        params: new HttpParams().set('metric', metric),
      })
      .pipe(this.forget());
  }

  /**
   * Drops the cached recap once a write lands (or fails, when the server state is unknown), before
   * the caller's next step: the picker re-reads the recap right after saving. With no year, drops
   * every year: goals are stored for the next year, and the recap's year is the one before it.
   */
  private forget<T>(year?: number): MonoTypeOperatorFunction<T> {
    const drop = () =>
      year === undefined ? this.recaps.clear() : this.recaps.delete(year);
    return tap<T>({ next: drop, error: drop });
  }
}
