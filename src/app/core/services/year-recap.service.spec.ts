import {
  provideHttpClient,
  withInterceptorsFromDi,
  withXhr,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { PrintGoalMetric } from '../types/year-recap';
import { publicRecap, recap } from '../../year-recap/testing/recap-fixtures';
import { YearRecapService } from './year-recap.service';

describe('YearRecapService', () => {
  let service: YearRecapService;
  let http: HttpTestingController;
  const base = `${environment.printLogApiUrl}/api`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(YearRecapService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('get returns the recap', () => {
    let seen: unknown;
    service.get(2026).subscribe((r) => (seen = r));
    http.expectOne(`${base}/YearRecaps/2026`).flush(recap());
    expect(seen).toEqual(recap());
  });

  it('get maps a 404 (no prints that year) to null', () => {
    let seen: unknown = 'unset';
    service.get(2026).subscribe((r) => (seen = r));
    http
      .expectOne(`${base}/YearRecaps/2026`)
      .flush(null, { status: 404, statusText: 'Not Found' });
    expect(seen).toBeNull();
  });

  it('get lets other errors through', () => {
    let error: unknown;
    service.get(2026).subscribe({ error: (e) => (error = e) });
    http
      .expectOne(`${base}/YearRecaps/2026`)
      .flush(null, { status: 500, statusText: 'Boom' });
    expect(error).toBeTruthy();
  });

  describe('get caches per year', () => {
    it('asks the API once per year, a 404 included', () => {
      const seen: unknown[] = [];
      service.get(2026).subscribe((r) => seen.push(r));
      http.expectOne(`${base}/YearRecaps/2026`).flush(recap());
      service.get(2026).subscribe((r) => seen.push(r));
      http.expectNone(`${base}/YearRecaps/2026`);

      service.get(2025).subscribe((r) => seen.push(r));
      http
        .expectOne(`${base}/YearRecaps/2025`)
        .flush(null, { status: 404, statusText: 'Not Found' });
      service.get(2025).subscribe((r) => seen.push(r));
      http.expectNone(`${base}/YearRecaps/2025`);

      expect(seen).toEqual([recap(), recap(), null, null]);
    });

    it('does not keep an error, so a retry asks again', () => {
      service.get(2026).subscribe({ error: () => undefined });
      http
        .expectOne(`${base}/YearRecaps/2026`)
        .flush(null, { status: 500, statusText: 'Boom' });
      service.get(2026).subscribe();
      http.expectOne(`${base}/YearRecaps/2026`).flush(recap());
    });

    function cached(): void {
      service.get(2026).subscribe();
      http.expectOne(`${base}/YearRecaps/2026`).flush(recap());
    }

    it('forgets the recap after a new featured print', () => {
      cached();
      service.setFeaturedPrint(2026, 7).subscribe();
      http.expectOne(`${base}/YearRecaps/2026/featured-print`).flush(null);
      service.get(2026).subscribe();
      http.expectOne(`${base}/YearRecaps/2026`).flush(recap());
    });

    it('forgets the recap after a visibility change', () => {
      cached();
      service.setVisibility(2026, true).subscribe();
      http
        .expectOne(`${base}/YearRecaps/2026/visibility`)
        .flush({ publicUrl: 'https://x/recap/2026/abc123def4' });
      service.get(2026).subscribe();
      http.expectOne(`${base}/YearRecaps/2026`).flush(recap());
    });

    it('forgets the recaps after a goal is saved or deleted', () => {
      cached();
      service.saveGoal(2027, PrintGoalMetric.Prints, 10).subscribe();
      http
        .expectOne(`${base}/PrintGoals/2027`)
        .flush({ metric: 1, target: 10, current: 0 });
      service.get(2026).subscribe();
      http.expectOne(`${base}/YearRecaps/2026`).flush(recap());

      service.deleteGoal(2027, PrintGoalMetric.Prints).subscribe();
      http.expectOne((r) => r.url === `${base}/PrintGoals/2027`).flush(null);
      service.get(2026).subscribe();
      http.expectOne(`${base}/YearRecaps/2026`).flush(recap());
    });
  });

  it('getPublic lets errors other than a 404 through, so the page can offer a retry', () => {
    let error: unknown;
    service
      .getPublic(2026, 'abc123def4')
      .subscribe({ error: (e) => (error = e) });
    http
      .expectOne(`${base}/YearRecaps/public/abc123def4`)
      .flush(null, { status: 503, statusText: 'Unavailable' });
    expect(error).toBeTruthy();
  });

  it('getPublic is anonymous, and a 404 is null', () => {
    let seen: unknown = 'unset';
    service.getPublic(2026, 'abc123def4').subscribe((r) => (seen = r));
    const req = http.expectOne(`${base}/YearRecaps/public/abc123def4`);
    expect(req.request.headers.get('allow-anonymous-request')).toBe('true');
    req.flush(publicRecap());
    expect(seen).toEqual(publicRecap());

    service.getPublic(2026, 'abc123def4').subscribe((r) => (seen = r));
    http
      .expectOne(`${base}/YearRecaps/public/abc123def4`)
      .flush(null, { status: 404, statusText: 'Not Found' });
    expect(seen).toBeNull();
  });

  it('getPublic treats a recap from another year as missing', () => {
    let seen: unknown = 'unset';
    service.getPublic(2025, 'abc123def4').subscribe((r) => (seen = r));
    http
      .expectOne(`${base}/YearRecaps/public/abc123def4`)
      .flush(publicRecap({ year: 2026 }));
    expect(seen).toBeNull();
  });

  it('setFeaturedPrint and setVisibility PUT their bodies', () => {
    service.setFeaturedPrint(2026, 12).subscribe();
    const featured = http.expectOne(`${base}/YearRecaps/2026/featured-print`);
    expect(featured.request.method).toBe('PUT');
    expect(featured.request.body).toEqual({ printId: 12 });
    featured.flush(null);

    service.setFeaturedPrint(2026, null).subscribe();
    expect(
      http.expectOne(`${base}/YearRecaps/2026/featured-print`).request.body
    ).toEqual({ printId: null });

    let url: unknown;
    service.setVisibility(2026, true).subscribe((r) => (url = r.publicUrl));
    const vis = http.expectOne(`${base}/YearRecaps/2026/visibility`);
    expect(vis.request.method).toBe('PUT');
    expect(vis.request.body).toEqual({ isPublic: true });
    vis.flush({
      publicUrl: 'https://www.3dprintlog.com/recap/2026/abc123def4',
    });
    expect(url).toBe('https://www.3dprintlog.com/recap/2026/abc123def4');
  });

  it('storyImageUrl carries the version', () => {
    expect(service.storyImageUrl(2026, 7)).toBe(
      `${base}/YearRecaps/2026/story-image?v=7`
    );
  });

  it('storyImage fetches the PNG as a blob', () => {
    let blob: Blob | undefined;
    service.storyImage(2026, 7).subscribe((b) => (blob = b));
    const req = http.expectOne(`${base}/YearRecaps/2026/story-image?v=7`);
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['png'], { type: 'image/png' }));
    expect(blob?.type).toBe('image/png');
  });

  it('goals: list, upsert by metric, delete by metric', () => {
    service.goals(2027).subscribe();
    http.expectOne(`${base}/PrintGoals/2027`).flush([]);

    service.saveGoal(2027, PrintGoalMetric.Hours, 650).subscribe();
    const put = http.expectOne(`${base}/PrintGoals/2027`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ metric: 2, target: 650 });
    put.flush({ metric: 2, target: 650, current: 0 });

    service.deleteGoal(2027, PrintGoalMetric.SuccessRate).subscribe();
    const del = http.expectOne(`${base}/PrintGoals/2027?metric=3`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
  });
});
