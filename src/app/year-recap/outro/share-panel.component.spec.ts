import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import type { MockedObject } from 'vitest';

import { LoggingService } from '../../core/services/logging.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { YearRecap } from '../../core/types/year-recap';
import { recap } from '../testing/recap-fixtures';
import { RECAP_NAVIGATOR, SharePanelComponent } from './share-panel.component';

const URL_ = 'https://www.3dprintlog.com/recap/2026/abc123def4';

describe('SharePanelComponent', () => {
  let fixture: ComponentFixture<SharePanelComponent>;
  let service: MockedObject<YearRecapService>;
  let logging: MockedObject<LoggingService>;
  let nav: {
    share?: ReturnType<typeof vi.fn>;
    canShare?: ReturnType<typeof vi.fn>;
    clipboard: { writeText: ReturnType<typeof vi.fn> };
  };
  let changed: YearRecap[];

  async function create(navigatorLike: typeof nav, value: YearRecap = recap()) {
    nav = navigatorLike;
    changed = [];
    service = {
      storyImage: vi
        .fn()
        .mockReturnValue(of(new Blob(['png'], { type: 'image/png' }))),
      setVisibility: vi
        .fn()
        .mockImplementation((_y, isPublic: boolean) =>
          of({ publicUrl: isPublic ? URL_ : URL_ })
        ),
    } as unknown as MockedObject<YearRecapService>;
    logging = { logEvent: vi.fn() } as unknown as MockedObject<LoggingService>;
    TestBed.configureTestingModule({
      imports: [SharePanelComponent],
      providers: [
        { provide: YearRecapService, useValue: service },
        { provide: LoggingService, useValue: logging },
        { provide: RECAP_NAVIGATOR, useValue: nav },
      ],
    });
    fixture = TestBed.createComponent(SharePanelComponent);
    fixture.componentRef.setInput('recap', value);
    fixture.componentInstance.recapChange.subscribe((r) => changed.push(r));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const byCy = (cy: string) =>
    el().querySelector(`[data-cy="${cy}"]`) as HTMLElement | null;

  it('without the Web Share API: no Share button, download still works', async () => {
    await create({ clipboard: { writeText: vi.fn() } });
    expect(byCy('recap-share')).toBeNull();
    expect(byCy('recap-download')).not.toBeNull();

    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    byCy('recap-download')!.click();
    await fixture.whenStable();
    expect(service.storyImage).toHaveBeenCalledWith(2026, 3);
    expect(click).toHaveBeenCalled();
    expect(logging.logEvent).toHaveBeenCalledWith('YearRecapShare_Downloaded', {
      year: 2026,
    });
  });

  it('shows Share when files can be shared, and shares the image', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    await create({
      share,
      canShare: vi.fn().mockReturnValue(true),
      clipboard: { writeText: vi.fn() },
    });
    expect(byCy('recap-share')).not.toBeNull();
    byCy('recap-share')!.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    expect(share).toHaveBeenCalled();
    const data = share.mock.lastCall![0] as ShareData;
    expect(data.files?.[0].name).toBe('my-2026-in-prints.png');
    expect(logging.logEvent).toHaveBeenCalledWith('YearRecapShare_Shared', {
      year: 2026,
    });
  });

  it('hides Share when the browser can share links but not files', async () => {
    await create({
      share: vi.fn(),
      canShare: vi.fn().mockReturnValue(false),
      clipboard: { writeText: vi.fn() },
    });
    expect(byCy('recap-share')).toBeNull();
  });

  it('making it public shows the link, and Copy writes it to the clipboard', async () => {
    await create({
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    expect(byCy('recap-copy-link')).toBeNull();

    const toggle = el().querySelector(
      '[data-cy="recap-public-toggle"] button'
    ) as HTMLButtonElement;
    toggle.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(service.setVisibility).toHaveBeenCalledWith(2026, true);
    expect(logging.logEvent).toHaveBeenCalledWith('YearRecapShare_MadePublic', {
      year: 2026,
    });
    expect(changed.at(-1)).toMatchObject({ isPublic: true, publicUrl: URL_ });
    expect(byCy('recap-public-url')?.textContent).toContain(URL_);

    byCy('recap-copy-link')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(nav.clipboard.writeText).toHaveBeenCalledWith(URL_);
    expect(byCy('recap-copy-status')?.textContent).toContain('Copied');
  });

  it('a recap that is already public shows its link', async () => {
    await create(
      { clipboard: { writeText: vi.fn() } },
      recap({ isPublic: true, publicUrl: URL_ })
    );
    expect(byCy('recap-public-url')?.textContent).toContain(URL_);
  });

  it('reports a copy that fails', async () => {
    await create(
      { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) } },
      recap({ isPublic: true, publicUrl: URL_ })
    );
    byCy('recap-copy-link')!.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    expect(byCy('recap-copy-status')?.textContent).toContain('Copy failed');
  });
  describe('the story image', () => {
    const sharing = () => ({
      share: vi.fn().mockResolvedValue(undefined),
      canShare: vi.fn().mockReturnValue(true),
      clipboard: { writeText: vi.fn() },
    });

    it('is fetched again ahead of Share when the recap gets a new version', async () => {
      await create(sharing());
      expect(service.storyImage).toHaveBeenCalledWith(2026, 3);

      fixture.componentRef.setInput('recap', recap({ version: 4 }));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(service.storyImage).toHaveBeenCalledWith(2026, 4);
      expect(service.storyImage).toHaveBeenCalledTimes(2);
    });

    it('Share waits on the prefetch already in flight instead of asking again', async () => {
      const pending = new Subject<Blob>();
      const n = sharing();
      await create(n);
      service.storyImage.mockClear();
      service.storyImage.mockReturnValue(pending);
      fixture.componentRef.setInput('recap', recap({ version: 4 }));
      fixture.detectChanges();
      await fixture.whenStable();

      byCy('recap-share')!.click();
      pending.next(new Blob(['png'], { type: 'image/png' }));
      pending.complete();
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));

      expect(service.storyImage).toHaveBeenCalledTimes(1);
      expect(n.share).toHaveBeenCalled();
    });

    it('Download twice while the first is loading asks once, with the link in the page', async () => {
      const pending = new Subject<Blob>();
      await create({ clipboard: { writeText: vi.fn() } });
      service.storyImage.mockReturnValue(pending);
      const connected: boolean[] = [];
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
        function (this: HTMLAnchorElement) {
          connected.push(this.isConnected);
        }
      );

      byCy('recap-download')!.click();
      byCy('recap-download')!.click();
      pending.next(new Blob(['png'], { type: 'image/png' }));
      pending.complete();
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));

      expect(service.storyImage).toHaveBeenCalledTimes(1);
      expect(connected.length).toBeGreaterThan(0);
      expect(connected.every(Boolean)).toBe(true);
      expect(document.querySelector('a[download]')).toBeNull();
    });
  });
});
