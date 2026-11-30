import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { CAN_PURCHASE_PRO } from '../../../core/pricing/pro-purchase';
import { LoggingService } from '../../../core/services/logging.service';
import { PrintService } from '../../../core/services/print.service';
import { SubscriptionService } from '../../../core/services/subscription.service';
import { YearRecapService } from '../../../core/services/year-recap.service';
import { RECAP_NAVIGATOR } from '../../outro/share-panel.component';
import { recap } from '../../testing/recap-fixtures';
import { OutroSlideComponent } from './outro-slide.component';

describe('OutroSlideComponent', () => {
  function render(isPro: boolean, canPurchase = true) {
    TestBed.configureTestingModule({
      imports: [OutroSlideComponent],
      providers: [
        provideRouter([]),
        { provide: SubscriptionService, useValue: { isPro: signal(isPro) } },
        { provide: CAN_PURCHASE_PRO, useValue: canPurchase },
        { provide: LoggingService, useValue: { logEvent: vi.fn() } },
        { provide: RECAP_NAVIGATOR, useValue: null },
        { provide: PrintService, useValue: { getPrintSummaries: vi.fn() } },
        {
          provide: YearRecapService,
          useValue: { goals: vi.fn().mockReturnValue(of([])) },
        },
      ],
    });
    const fixture = TestBed.createComponent(OutroSlideComponent);
    fixture.componentRef.setInput('recap', recap());
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const supporter = (el: HTMLElement) =>
    el.querySelector('[data-cy="recap-supporter"]');

  it('thanks a Pro member', () => {
    const el = render(true);
    expect(supporter(el)?.textContent).toContain('Thank you for supporting');
    expect(supporter(el)?.querySelector('a')).toBeNull();
  });

  it('asks a free user, linking to the subscription page', () => {
    const el = render(false);
    expect(supporter(el)?.querySelector('a')?.getAttribute('href')).toBe(
      '/subscription'
    );
  });

  it('does not sell Pro where it cannot be bought', () => {
    const el = render(false, false);
    expect(supporter(el)?.querySelector('a')).toBeNull();
  });

  /** Only `Date` is faked: the components still need real timers. */
  const today = (iso: string) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(iso));
  };

  it('holds the print of the year, the goals and the share panel', () => {
    today('2026-12-15T12:00:00');
    const el = render(false);
    expect(el.querySelector('app-recap-featured-print-picker')).not.toBeNull();
    expect(el.querySelector('app-recap-goal-form')).not.toBeNull();
    expect(el.querySelector('app-recap-share-panel')).not.toBeNull();
  });

  it('offers goals in January for the year that just started', () => {
    today('2027-01-20T12:00:00');
    const el = render(false);
    expect(el.querySelector('app-recap-goal-form')).not.toBeNull();
  });

  it('leaves out goals for a year already past, when reopened later', () => {
    today('2028-03-01T12:00:00');
    const el = render(false);
    expect(el.querySelector('app-recap-goal-form')).toBeNull();
    expect(el.textContent).not.toContain('goals');
    expect(el.querySelector('app-recap-share-panel')).not.toBeNull();
  });
});
