import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import type { MockedObject } from 'vitest';

import { LocalStorageService } from '../../core/services/local-storage.service';
import { LoggingService } from '../../core/services/logging.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { YearRecap } from '../../core/types/year-recap';
import { recap } from '../testing/recap-fixtures';
import { YEAR_RECAP_CONFIG } from '../year-recap.config';
import { YearRecapBannerComponent } from './year-recap-banner.component';

describe('YearRecapBannerComponent', () => {
  const KEY = 'yearRecapBannerDismissed:2026';
  let fixture: ComponentFixture<YearRecapBannerComponent>;
  let service: MockedObject<YearRecapService>;
  let logging: MockedObject<LoggingService>;
  let storage: Map<string, string>;

  async function create(
    today: string,
    answer: ReturnType<YearRecapService['get']> = of(recap())
  ) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${today}T12:00:00`));
    service = {
      get: vi.fn().mockReturnValue(answer),
    } as unknown as MockedObject<YearRecapService>;
    logging = {
      logEvent: vi.fn(),
    } as unknown as MockedObject<LoggingService>;
    storage = storage ?? new Map();
    TestBed.configureTestingModule({
      imports: [YearRecapBannerComponent],
      providers: [
        provideRouter([{ path: 'year/:year', children: [] }]),
        { provide: YearRecapService, useValue: service },
        { provide: LoggingService, useValue: logging },
        {
          provide: LocalStorageService,
          useValue: {
            getItem: (k: string) => storage.get(k) ?? null,
            setItem: (k: string, v: string) => storage.set(k, v),
          },
        },
        {
          provide: YEAR_RECAP_CONFIG,
          useValue: {
            year: 2026,
            bannerFrom: '2026-12-10',
            bannerTo: '2027-01-31',
          },
        },
      ],
    });
    fixture = TestBed.createComponent(YearRecapBannerComponent);
    fixture.componentRef.setInput('placement', 'prints');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    storage = new Map();
  });

  const banner = () =>
    (fixture.nativeElement as HTMLElement).querySelector(
      '[data-cy="year-recap-banner"]'
    );

  it('stays hidden, and asks nothing, before the first day', async () => {
    await create('2026-12-09');
    expect(banner()).toBeNull();
    expect(service.get).not.toHaveBeenCalled();
  });

  it('stays hidden after the last day', async () => {
    await create('2027-02-01');
    expect(banner()).toBeNull();
    expect(service.get).not.toHaveBeenCalled();
  });

  it('shows on the first and last day, linking to the story', async () => {
    await create('2026-12-10');
    expect(service.get).toHaveBeenCalledWith(2026);
    expect(banner()).not.toBeNull();
    expect(banner()!.querySelector('a')?.getAttribute('href')).toBe(
      '/year/2026'
    );
    expect(banner()!.textContent).toContain('142 prints');

    fixture.destroy();
    TestBed.resetTestingModule();
    await create('2027-01-31');
    expect(banner()).not.toBeNull();
  });

  it('stays hidden for a user with no prints that year', async () => {
    await create('2026-12-20', of(null as YearRecap | null));
    expect(banner()).toBeNull();
  });

  it('stays hidden when the request fails', async () => {
    await create(
      '2026-12-20',
      throwError(() => new Error('offline'))
    );
    expect(banner()).toBeNull();
  });

  it('logs the click', async () => {
    await create('2026-12-20');
    (banner()!.querySelector('a') as HTMLAnchorElement).click();
    expect(logging.logEvent).toHaveBeenCalledWith('YearRecapBanner_Clicked', {
      year: 2026,
      placement: 'prints',
    });
  });

  it('dismissing hides it for the year and remembers that', async () => {
    await create('2026-12-20');
    (
      banner()!.querySelector(
        '[data-cy="year-recap-banner-dismiss"]'
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(banner()).toBeNull();
    expect(storage.get(KEY)).toBe('true');
    expect(logging.logEvent).toHaveBeenCalledWith('YearRecapBanner_Dismissed', {
      year: 2026,
      placement: 'prints',
    });

    fixture.destroy();
    TestBed.resetTestingModule();
    await create('2026-12-21');
    expect(banner()).toBeNull();
    expect(service.get).not.toHaveBeenCalled();
  });
});
