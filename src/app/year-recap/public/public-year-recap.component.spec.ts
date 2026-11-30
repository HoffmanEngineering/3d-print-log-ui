import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import type { MockedObject } from 'vitest';

import { AchievementService } from '../../core/services/achievement.service';
import { LoggingService } from '../../core/services/logging.service';
import { MetaTagService } from '../../core/services/meta-tag.service';
import { SeoLookup, SeoService } from '../../core/services/seo.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { PublicYearRecap } from '../../core/types/year-recap';
import { publicRecap } from '../testing/recap-fixtures';
import { PublicYearRecapComponent } from './public-year-recap.component';

describe('PublicYearRecapComponent', () => {
  let fixture: ComponentFixture<PublicYearRecapComponent>;
  let service: MockedObject<YearRecapService>;
  let meta: MockedObject<MetaTagService>;
  let seo: MockedObject<SeoService>;

  async function create(
    value:
      | PublicYearRecap
      | null
      | Observable<PublicYearRecap | null> = publicRecap(),
    params = { year: '2026', slug: 'abc123def4' },
    lookup: SeoLookup = { kind: 'unavailable' }
  ) {
    service = {
      getPublic: vi
        .fn()
        .mockReturnValue(value instanceof Observable ? value : of(value)),
    } as unknown as MockedObject<YearRecapService>;
    seo = {
      forRecap: vi.fn().mockReturnValue(of(lookup)),
    } as unknown as MockedObject<SeoService>;
    meta = {
      applySeoMetadata: vi.fn(),
      preventIndexing: vi.fn(),
      restoreShellRobots: vi.fn(),
      setTitle: vi.fn(),
    } as unknown as MockedObject<MetaTagService>;
    TestBed.configureTestingModule({
      imports: [PublicYearRecapComponent],
      providers: [
        provideRouter([]),
        { provide: YearRecapService, useValue: service },
        { provide: SeoService, useValue: seo },
        { provide: MetaTagService, useValue: meta },
        { provide: LoggingService, useValue: { logEvent: vi.fn() } },
        {
          provide: AchievementService,
          useValue: {
            catalog: () => of({ version: 1, hiddenCount: 0, families: [] }),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap(params)) },
        },
      ],
    });
    fixture = TestBed.createComponent(PublicYearRecapComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent!.replace(/\s+/g, ' ');

  it('shows the maker, their totals, palette, badges and persona', async () => {
    await create();
    expect(service.getPublic).toHaveBeenCalledWith(2026, 'abc123def4');
    expect(el().querySelector('h1')?.textContent).toContain(
      "Chris H.'s 2026 in prints"
    );
    for (const selector of [
      'app-recap-totals-slide',
      'app-recap-rhythm-slide',
      'app-recap-palette-slide',
      'app-recap-badges-slide',
      'app-recap-persona-slide',
    ]) {
      expect(el().querySelector(selector), selector).not.toBeNull();
    }
    expect(text()).toContain('Print Farm Operator');
    expect(text()).toContain('92%');
    // Third person on a page someone else reads.
    expect(text()).not.toContain('You logged');
  });

  it('never shows a cost or printer name', async () => {
    await create();
    expect(text()).not.toMatch(/\$|USD|Bambu Lab P1S/);
  });

  it('links to signing up, free', async () => {
    await create();
    const cta = el().querySelector('[data-cy="recap-public-cta"]');
    expect(cta?.textContent).toContain('Log your prints, free');
    expect(cta?.getAttribute('href')).toBe('/welcome');
  });

  it('leaves out the featured print when the recap has none', async () => {
    await create(publicRecap({ featuredPrint: null }));
    expect(el().querySelector('[data-cy="recap-public-featured"]')).toBeNull();
  });

  it('shows a public featured print', async () => {
    await create(
      publicRecap({
        featuredPrint: {
          id: 7,
          title: 'Helmet',
          thumbnailUrl: null,
          isPublic: true,
          isDefault: false,
        },
      })
    );
    const featured = el().querySelector('[data-cy="recap-public-featured"]');
    expect(featured?.textContent).toContain('Helmet');
    expect(featured?.querySelector('a')?.getAttribute('href')).toBe(
      '/prints/7'
    );
  });

  it('a private or missing recap renders the not-found page', async () => {
    await create(null);
    expect(el().querySelector('app-not-found')).not.toBeNull();
    expect(el().textContent).toContain('Page not found');
    expect(el().textContent).not.toContain('in prints');
  });

  it('a malformed slug is not found without asking the API', async () => {
    await create(publicRecap(), { year: '2026', slug: 'ABC' });
    expect(service.getPublic).not.toHaveBeenCalled();
    expect(el().querySelector('app-not-found')).not.toBeNull();
  });

  it('applies the API metadata for a public recap', async () => {
    const ok: SeoLookup = {
      kind: 'ok',
      seo: {
        type: 'recap',
        title: "Chris H.'s 2026 in prints | 3D Print Log",
        description: '',
        canonicalUrl: 'https://www.3dprintlog.com/recap/2026/abc123def4',
        image: null,
        author: null,
        publishedAt: null,
        updatedAt: null,
        facts: [],
      },
    };
    await create(publicRecap(), undefined, ok);
    expect(seo.forRecap).toHaveBeenCalledWith('abc123def4');
    expect(meta.applySeoMetadata).toHaveBeenCalledWith(ok.seo);
  });

  it('keeps a recap that is not public out of the index', async () => {
    await create(null, undefined, { kind: 'not-public' });
    expect(meta.preventIndexing).toHaveBeenCalled();
  });

  it('puts the shell robots back on the way out', async () => {
    await create();
    fixture.destroy();
    expect(meta.restoreShellRobots).toHaveBeenCalled();
  });
  it('keeps a missing recap out of the index even when /seo answered', async () => {
    const ok: SeoLookup = {
      kind: 'ok',
      seo: {
        type: 'recap',
        title: 'x',
        description: '',
        canonicalUrl: 'https://www.3dprintlog.com/recap/2026/abc123def4',
        image: null,
        author: null,
        publishedAt: null,
        updatedAt: null,
        facts: [],
      },
    };
    // A slug from another year: /seo knows the slug, the page shows not-found.
    await create(null, undefined, ok);
    expect(meta.applySeoMetadata).not.toHaveBeenCalled();
    expect(meta.preventIndexing).toHaveBeenCalled();
  });

  it('a malformed slug is kept out of the index too', async () => {
    await create(publicRecap(), { year: '2026', slug: 'ABC' });
    expect(meta.preventIndexing).toHaveBeenCalled();
  });

  it('a failed request offers a retry instead of the not-found page', async () => {
    await create(throwError(() => new Error('503')));
    expect(el().querySelector('app-not-found')).toBeNull();
    const error = el().querySelector('[data-cy="recap-public-error"]');
    expect(error?.textContent).toContain("didn't load");
    expect(meta.preventIndexing).toHaveBeenCalled();

    service.getPublic.mockReturnValue(of(publicRecap()));
    (error!.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(service.getPublic).toHaveBeenCalledTimes(2);
    expect(el().querySelector('h1')?.textContent).toContain('in prints');
  });
});
