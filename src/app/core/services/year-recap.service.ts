import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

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

  /** The signed-in user's recap, or null when they logged no print that year (the API's 404). */
  get(year: number): Observable<YearRecap | null> {
    return this.http
      .get<YearRecap>(`${this.base}/YearRecaps/${year}`)
      .pipe(
        catchError((err: unknown) =>
          err instanceof HttpErrorResponse && err.status === 404
            ? of(null)
            : throwError(() => err)
        )
      );
  }

  /** `printId` null restores the default (the longest successful print with a photo). */
  setFeaturedPrint(year: number, printId: number | null): Observable<void> {
    return this.http.put<void>(
      `${this.base}/YearRecaps/${year}/featured-print`,
      {
        printId,
      }
    );
  }

  /** Turning it off keeps the slug, so turning it back on restores the same link. */
  setVisibility(
    year: number,
    isPublic: boolean
  ): Observable<{ publicUrl: string | null }> {
    return this.http.put<{ publicUrl: string | null }>(
      `${this.base}/YearRecaps/${year}/visibility`,
      { isPublic }
    );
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
   * A public recap, or null. Never errors: this backs a public route, and a failed request must
   * render the not-found page rather than bounce a logged-out visitor. A slug from another year's
   * URL is treated as missing, so `/recap/2025/<slug of 2026>` does not render.
   */
  getPublic(year: number, slug: string): Observable<PublicYearRecap | null> {
    return this.http
      .get<PublicYearRecap>(
        `${this.base}/YearRecaps/public/${encodeURIComponent(slug)}`,
        { headers: this.anonymousHeaders }
      )
      .pipe(
        map((r) => (r && r.year === year ? r : null)),
        catchError(() => of(null))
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
    return this.http.put<PrintGoal>(`${this.base}/PrintGoals/${year}`, {
      metric,
      target,
    });
  }

  deleteGoal(year: number, metric: PrintGoalMetric): Observable<void> {
    return this.http.delete<void>(`${this.base}/PrintGoals/${year}`, {
      params: new HttpParams().set('metric', metric),
    });
  }
}
