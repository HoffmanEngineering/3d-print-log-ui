import { signal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  ParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { BehaviorSubject, Observable, of, Subject, throwError } from 'rxjs';
import type { MockedObject } from 'vitest';

import { AchievementService } from '../../core/services/achievement.service';
import { LoggingService } from '../../core/services/logging.service';
import { PrintService } from '../../core/services/print.service';
import { SubscriptionService } from '../../core/services/subscription.service';
import { RECAP_NAVIGATOR } from '../outro/share-panel.component';
import { YearRecapService } from '../../core/services/year-recap.service';
import { YearRecap } from '../../core/types/year-recap';
import { buildSlides } from '../slides/build-slides';
import { recap } from '../testing/recap-fixtures';
import { YearRecapStoryComponent } from './year-recap-story.component';

describe('YearRecapStoryComponent', () => {
  let fixture: ComponentFixture<YearRecapStoryComponent>;
  let service: MockedObject<YearRecapService>;
  let logging: MockedObject<LoggingService>;
  let router: Router;

  async function create(
    value: YearRecap | null = recap(),
    paramMap: Observable<ParamMap> = of(convertToParamMap({ year: '2026' }))
  ) {
    service = {
      get: vi.fn().mockReturnValue(of(value)),
      goals: vi.fn().mockReturnValue(of([])),
    } as unknown as MockedObject<YearRecapService>;
    logging = {
      logEvent: vi.fn(),
    } as unknown as MockedObject<LoggingService>;

    TestBed.configureTestingModule({
      imports: [YearRecapStoryComponent],
      providers: [
        provideRouter([]),
        { provide: YearRecapService, useValue: service },
        { provide: LoggingService, useValue: logging },
        { provide: SubscriptionService, useValue: { isPro: signal(false) } },
        { provide: PrintService, useValue: { getPrintSummaries: vi.fn() } },
        { provide: RECAP_NAVIGATOR, useValue: null },
        {
          provide: AchievementService,
          useValue: {
            catalog: () => of({ version: 1, hiddenCount: 0, families: [] }),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap },
        },
      ],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(YearRecapStoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const current = () =>
    el().querySelector('[data-cy="recap-slide"]')?.getAttribute('data-kind');
  const key = async (k: string, init: KeyboardEventInit = {}) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: k, ...init }));
    fixture.detectChanges();
    await fixture.whenStable();
  };

  it('loads the year from the route and logs the opening', async () => {
    await create();
    expect(service.get).toHaveBeenCalledWith(2026);
    expect(current()).toBe('intro');
    expect(logging.logEvent).toHaveBeenCalledWith('YearRecapStory_Opened', {
      year: 2026,
      slides: 10,
    });
  });

  it('draws one progress segment per slide', async () => {
    await create();
    const expected = buildSlides(recap().stats, recap().community).length;
    expect(el().querySelectorAll('.progress__segment').length).toBe(expected);

    fixture.destroy();
    TestBed.resetTestingModule();
    await create(
      recap({ community: null, stats: { ...recap().stats, palette: [] } })
    );
    expect(el().querySelectorAll('.progress__segment').length).toBe(
      expected - 2
    );
  });

  it('moves with the arrow keys, and stops at either end', async () => {
    await create();
    await key('ArrowLeft');
    expect(current()).toBe('intro');
    await key('ArrowRight');
    expect(current()).toBe('totals');
    await key('ArrowRight');
    expect(current()).toBe('rhythm');
    await key('ArrowLeft');
    expect(current()).toBe('totals');
    expect(logging.logEvent).toHaveBeenCalledWith(
      'YearRecapStory_SlideViewed',
      {
        kind: 'rhythm',
        index: 2,
      }
    );
    for (let i = 0; i < 20; i++) await key('ArrowRight');
    expect(current()).toBe('outro');
  });

  it('ignores arrow keys typed into a field', async () => {
    await create();
    const input = document.createElement('input');
    el().appendChild(input);
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
    );
    fixture.detectChanges();
    expect(current()).toBe('intro');
  });

  it('taps the right two thirds forward and the left third back', async () => {
    await create();
    const stage = el().querySelector('.stage') as HTMLElement;
    const rect = stage.getBoundingClientRect();
    const tap = async (fraction: number) => {
      stage.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          clientX: rect.left + rect.width * fraction,
          clientY: rect.top + rect.height / 2,
        })
      );
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await tap(0.5);
    expect(current()).toBe('totals');
    await tap(0.9);
    expect(current()).toBe('rhythm');
    await tap(0.1);
    expect(current()).toBe('totals');
  });

  it('swipes left to go forward and right to go back', async () => {
    await create();
    const stage = el().querySelector('.stage') as HTMLElement;
    const swipe = async (from: number, to: number) => {
      stage.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          clientX: from,
          clientY: 300,
        })
      );
      stage.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          clientX: to,
          clientY: 305,
        })
      );
      // The browser's click after a swipe must not move a second time.
      stage.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: to, clientY: 305 })
      );
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await swipe(400, 200);
    expect(current()).toBe('totals');
    await swipe(200, 400);
    expect(current()).toBe('intro');
  });

  it('Escape exits to the home page', async () => {
    await create();
    await key('Escape');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/home-redirect');
  });

  it('crossfades instead of sliding when reduced motion is asked for', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((q: string) =>
      q.includes('prefers-reduced-motion')
        ? ({
            matches: true,
            media: q,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          } as unknown as MediaQueryList)
        : real(q)
    );
    await create();
    expect(el().querySelector('.recap')?.classList).toContain(
      'recap--crossfade'
    );
  });

  it('slides when motion is fine', async () => {
    await create();
    expect(el().querySelector('.recap')?.classList).not.toContain(
      'recap--crossfade'
    );
  });

  it('labels the year "so far" only until it is final', async () => {
    await create(recap({ isFinal: false }));
    expect(
      el().querySelector('[data-cy="recap-so-far"]')?.textContent
    ).toContain('updated nightly');

    fixture.destroy();
    TestBed.resetTestingModule();
    await create(recap({ isFinal: true }));
    expect(el().querySelector('[data-cy="recap-so-far"]')).toBeNull();
  });

  it('renders nothing but the loading state before the recap arrives', async () => {
    const pending = new Subject<YearRecap | null>();
    service = {
      get: vi.fn().mockReturnValue(pending),
    } as unknown as MockedObject<YearRecapService>;
    TestBed.configureTestingModule({
      imports: [YearRecapStoryComponent],
      providers: [
        provideRouter([]),
        { provide: YearRecapService, useValue: service },
        { provide: LoggingService, useValue: { logEvent: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ year: '2026' })) },
        },
      ],
    });
    fixture = TestBed.createComponent(YearRecapStoryComponent);
    fixture.detectChanges();
    expect(el().querySelector('[data-cy="recap-slide"]')).toBeNull();
    expect(el().querySelector('[data-cy="recap-empty"]')).toBeNull();
    pending.complete();
  });

  it('shows an empty state linking to logging a print when the year has no prints', async () => {
    await create(null);
    const empty = el().querySelector('[data-cy="recap-empty"]');
    expect(empty).not.toBeNull();
    expect(empty!.querySelector('a')?.getAttribute('href')).toBe(
      '/prints/new/edit'
    );
    expect(el().querySelector('[data-cy="recap-error"]')).toBeNull();
    expect(el().querySelector('[data-cy="recap-slide"]')).toBeNull();
  });

  it('offers a retry when the request fails', async () => {
    service = {
      get: vi
        .fn()
        .mockReturnValueOnce(throwError(() => new Error('offline')))
        .mockReturnValue(of(recap())),
    } as unknown as MockedObject<YearRecapService>;
    TestBed.configureTestingModule({
      imports: [YearRecapStoryComponent],
      providers: [
        provideRouter([]),
        { provide: YearRecapService, useValue: service },
        { provide: LoggingService, useValue: { logEvent: vi.fn() } },
        {
          provide: AchievementService,
          useValue: {
            catalog: () => of({ version: 1, hiddenCount: 0, families: [] }),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ year: '2026' })) },
        },
      ],
    });
    fixture = TestBed.createComponent(YearRecapStoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const retry = el().querySelector(
      '[data-cy="recap-error"] button'
    ) as HTMLButtonElement;
    expect(retry).not.toBeNull();
    retry.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(service.get).toHaveBeenCalledTimes(2);
    expect(current()).toBe('intro');
  });
  describe('taps that must not move', () => {
    const tapAt = async (target: Element, fraction: number) => {
      const stage = el().querySelector('.stage') as HTMLElement;
      const rect = stage.getBoundingClientRect();
      target.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          clientX: rect.left + rect.width * fraction,
          clientY: rect.top + rect.height / 2,
        })
      );
      fixture.detectChanges();
      await fixture.whenStable();
    };

    afterEach(() => window.getSelection()?.removeAllRanges());

    it('ignores taps on the outro, so typed goals are not lost', async () => {
      await create();
      for (let i = 0; i < 9; i++) await key('ArrowRight');
      expect(current()).toBe('outro');
      const slide = el().querySelector('[data-cy="recap-slide"]')!;
      await tapAt(slide, 0.1);
      expect(current()).toBe('outro');
      await tapAt(slide, 0.9);
      expect(current()).toBe('outro');
    });

    it('ignores the click that ends a text selection', async () => {
      await create();
      const slide = el().querySelector('[data-cy="recap-slide"]')!;
      window.getSelection()!.selectAllChildren(slide);
      await tapAt(slide, 0.9);
      expect(current()).toBe('intro');
      window.getSelection()!.removeAllRanges();
      await tapAt(slide, 0.9);
      expect(current()).toBe('totals');
    });
  });

  it('leaves arrow keys with Alt, Ctrl or Meta to the browser', async () => {
    await create();
    await key('ArrowRight', { altKey: true });
    await key('ArrowRight', { ctrlKey: true });
    await key('ArrowRight', { metaKey: true });
    expect(current()).toBe('intro');
    await key('ArrowRight');
    expect(current()).toBe('totals');
  });

  it('starts over at the intro when the year in the route changes', async () => {
    const params = new BehaviorSubject(convertToParamMap({ year: '2026' }));
    await create(recap(), params);
    await key('ArrowRight');
    await key('ArrowRight');
    expect(current()).toBe('rhythm');

    service.get.mockReturnValue(of(recap({ year: 2025 })));
    params.next(convertToParamMap({ year: '2025' }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(current()).toBe('intro');
    const opened = logging.logEvent.mock.calls.filter(
      ([name]) => name === 'YearRecapStory_Opened'
    );
    expect(opened.map(([, props]) => props)).toEqual([
      { year: 2026, slides: 10 },
      { year: 2025, slides: 10 },
    ]);
  });

  describe('as a modal', () => {
    let outside: HTMLButtonElement;

    beforeEach(() => {
      outside = document.createElement('button');
      outside.textContent = 'Behind the story';
      document.body.appendChild(outside);
      outside.focus();
    });

    afterEach(() => outside.remove());

    it('moves focus into the story when it opens', async () => {
      await create();
      await new Promise((r) => requestAnimationFrame(r));
      expect(el().contains(document.activeElement)).toBe(true);
    });

    it('makes the page behind it inert, and undoes that and returns focus on exit', async () => {
      await create();
      await new Promise((r) => requestAnimationFrame(r));
      expect(outside.inert).toBe(true);
      expect(el().closest('[inert]')).toBeNull();

      fixture.destroy();
      expect(outside.inert).toBe(false);
      expect(document.activeElement).toBe(outside);
    });

    it('leaves an element that was already inert as it was', async () => {
      outside.inert = true;
      await create();
      await new Promise((r) => requestAnimationFrame(r));
      fixture.destroy();
      expect(outside.inert).toBe(true);
    });

    it('ignores arrow keys and Escape while a dialog is open above it', async () => {
      await create();
      const overlay = document.createElement('div');
      overlay.className = 'cdk-overlay-container';
      overlay.innerHTML = '<div role="dialog">A dialog</div>';
      document.body.appendChild(overlay);
      try {
        await key('ArrowRight');
        await key('Escape');
        expect(current()).toBe('intro');
        expect(router.navigateByUrl).not.toHaveBeenCalled();
      } finally {
        overlay.remove();
      }
      await key('ArrowRight');
      expect(current()).toBe('totals');
    });
  });
});
