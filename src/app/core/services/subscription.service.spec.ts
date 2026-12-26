import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { SubscriptionService, SubscriptionDto } from './subscription.service';
import { environment } from 'src/environments/environment';
import { CAN_PURCHASE_PRO } from '../pricing/pro-purchase';

describe('SubscriptionService', () => {
  let service: SubscriptionService;
  let httpMock: HttpTestingController;
  const baseUrl = `${environment.printLogApiUrl}/api/Subscription`;
  const planUrl = `${baseUrl}/me?includeStorage=false`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    service = TestBed.inject(SubscriptionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should default isPro to false', () => {
    expect(service.isPro()).toBe(false);
  });

  it('should default maxImages to the free cap, not the pro one', () => {
    // Defaulting to 20 here would let the UI accept uploads the API rejects.
    expect(service.maxImages()).toBe(5);
  });

  it('exposes the image cap from the /me response', () => {
    service.loadSubscription();

    httpMock.expectOne(planUrl).flush({
      status: 'active',
      plan: 'pro_monthly',
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      isPro: true,
      maxImages: 20,
      maxImagesPerPrint: 20,
      maxFilesPerPrint: 5,
      maxFileStorageBytes: 1,
      usedFileStorageBytes: 0,
    } as SubscriptionDto);

    expect(service.maxImages()).toBe(20);
  });

  it('should default maxImagesPerPrint to 5', () => {
    expect(service.maxImagesPerPrint()).toBe(5);
  });

  it('should default maxFilesPerPrint to 0', () => {
    expect(service.maxFilesPerPrint()).toBe(0);
  });

  it('should default maxFileStorageBytes to 0', () => {
    expect(service.maxFileStorageBytes()).toBe(0);
  });

  it('should default usedFileStorageBytes to 0', () => {
    expect(service.usedFileStorageBytes()).toBe(0);
  });

  it('should default status to none', () => {
    expect(service.status()).toBe('none');
  });

  describe('loadSubscription', () => {
    it('should fetch subscription and update signals', () => {
      const mockDto: SubscriptionDto = {
        status: 'active',
        plan: 'pro_monthly',
        currentPeriodEnd: '2026-03-27T00:00:00Z',
        cancelAtPeriodEnd: false,
        isPro: true,
        maxImages: 20,
        maxImagesPerPrint: 20,
        maxFilesPerPrint: 5,
        maxFileStorageBytes: 53687091200,
        usedFileStorageBytes: 1048576,
      };

      service.loadSubscription();

      const req = httpMock.expectOne(planUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockDto);

      expect(service.isPro()).toBe(true);
      expect(service.status()).toBe('active');
      expect(service.plan()).toBe('pro_monthly');
    });

    // Ads wait on this, so a Pro user never sees one pushed and then removed.
    it('reports loaded only once /me has answered', () => {
      expect(service.loaded()).toBe(false);

      service.loadSubscription();
      const req = httpMock.expectOne(planUrl);
      expect(service.loaded()).toBe(false);

      req.flush({ isPro: false } as SubscriptionDto);
      expect(service.loaded()).toBe(true);
    });

    it('reports loaded after a failed /me, keeping the free defaults', () => {
      service.loadSubscription();
      httpMock
        .expectOne(planUrl)
        .flush('boom', { status: 500, statusText: 'Server Error' });

      expect(service.loaded()).toBe(true);
      expect(service.isPro()).toBe(false);
    });
  });

  describe('storage used', () => {
    const plan = (used: number | null): SubscriptionDto => ({
      status: 'active',
      plan: 'pro_monthly',
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      isPro: true,
      maxImages: 20,
      maxImagesPerPrint: 20,
      maxFilesPerPrint: 5,
      maxFileStorageBytes: 1000,
      usedFileStorageBytes: used,
    });

    it('is not part of the plan check, and loads once when asked for', () => {
      service.loadSubscription();
      httpMock.expectOne(planUrl).flush(plan(null));
      expect(service.isPro()).toBe(true);
      expect(service.storageUsageKnown()).toBe(false);

      service.loadStorageUsage();
      service.loadStorageUsage();
      httpMock.expectOne(`${baseUrl}/me`).flush(plan(400));
      service.loadStorageUsage();

      expect(service.storageUsageKnown()).toBe(true);
      expect(service.usedFileStorageBytes()).toBe(400);
    });

    it('needs no second request against an API that always sends it', () => {
      service.loadSubscription();
      httpMock.expectOne(planUrl).flush(plan(400));

      service.loadStorageUsage();

      expect(service.usedFileStorageBytes()).toBe(400);
    });

    it('survives a later plan check, with the uploads counted since', () => {
      service.loadStorageUsage();
      httpMock.expectOne(`${baseUrl}/me`).flush(plan(400));
      service.incrementUsedStorage(50);
      service.decrementUsedStorage(20);

      service.loadSubscription();
      httpMock.expectOne(planUrl).flush(plan(null));

      expect(service.usedFileStorageBytes()).toBe(430);
    });

    it('does not count an upload into a total it does not have', () => {
      service.loadSubscription();
      httpMock.expectOne(planUrl).flush(plan(null));

      service.incrementUsedStorage(50);
      service.decrementUsedStorage(10);

      expect(service.storageUsageKnown()).toBe(false);
    });

    it('can be asked for again after a failure', () => {
      service.loadStorageUsage();
      httpMock
        .expectOne(`${baseUrl}/me`)
        .flush(null, { status: 500, statusText: 'Server Error' });

      service.loadStorageUsage();
      httpMock.expectOne(`${baseUrl}/me`).flush(plan(400));

      expect(service.usedFileStorageBytes()).toBe(400);
    });
  });

  describe('createCheckoutSession', () => {
    it('should POST plan and return url', () => {
      service.createCheckoutSession('pro_monthly').subscribe((result) => {
        expect(result.url).toBe('https://checkout.stripe.com/test');
      });

      const req = httpMock.expectOne(`${baseUrl}/checkout`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ planId: 'pro_monthly' });
      req.flush({ url: 'https://checkout.stripe.com/test' });
    });
  });

  describe('createPortalSession', () => {
    it('should POST and return url', () => {
      service.createPortalSession().subscribe((result) => {
        expect(result.url).toBe('https://billing.stripe.com/test');
      });

      const req = httpMock.expectOne(`${baseUrl}/portal`);
      expect(req.request.method).toBe('POST');
      req.flush({ url: 'https://billing.stripe.com/test' });
    });
  });
});

describe('SubscriptionService in the iOS app', () => {
  let service: SubscriptionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: CAN_PURCHASE_PRO, useValue: false },
      ],
    });
    service = TestBed.inject(SubscriptionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  // The backstop behind every hidden button: App Store 3.1.1 (#366).
  it('refuses to open a Stripe checkout without making a request', () => {
    let failed = false;
    service.createCheckoutSession('pro_monthly').subscribe({
      error: () => (failed = true),
    });

    expect(failed).toBe(true);
    httpMock.expectNone(() => true);
  });

  it('refuses to open the billing portal without making a request', () => {
    let failed = false;
    service.createPortalSession().subscribe({ error: () => (failed = true) });

    expect(failed).toBe(true);
    httpMock.expectNone(() => true);
  });
});
