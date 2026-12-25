import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { FilamentService } from './filament.service';
import {
  provideHttpClient,
  withInterceptorsFromDi,
  withXhr,
} from '@angular/common/http';
import { environment } from 'src/environments/environment.unittest';

describe('FilamentServiceService', () => {
  let service: FilamentService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(FilamentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('posts the image as multipart form data', () => {
    const file = new File(['x'], 'spool.png', { type: 'image/png' });

    service.uploadFilamentImage('abc-123', file).subscribe();

    const req = httpMock.expectOne(
      `${environment.printLogApiUrl}/api/Filaments/abc-123/images`
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    expect((req.request.body as FormData).get('file')).toEqual(file);
    req.flush({
      id: 1,
      url: 'u',
      thumbnailUrl: 't',
      isDefault: true,
      displayOrder: 0,
    });
  });

  it('deletes the requested filament image', () => {
    service.deleteFilamentImage('abc-123', 7).subscribe();

    const req = httpMock.expectOne(
      `${environment.printLogApiUrl}/api/Filaments/abc-123/images/7`
    );
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('sends the complete ordered id list when reordering', () => {
    service.reorderFilamentImages('abc-123', [3, 1, 2]).subscribe();

    const req = httpMock.expectOne(
      `${environment.printLogApiUrl}/api/Filaments/abc-123/images/reorder`
    );
    expect(req.request.method).toBe('PUT');
    // The API requires an exact, duplicate-free set; a partial list is a 400.
    expect(req.request.body).toEqual([3, 1, 2]);
    req.flush(null);
  });

  it('sets the requested filament image as default', () => {
    service.setFilamentImageAsDefault('abc-123', 7).subscribe();

    const req = httpMock.expectOne(
      `${environment.printLogApiUrl}/api/Filaments/abc-123/images/7/set-as-default`
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush(null);
  });

  describe('markEmpty', () => {
    const markEmpty = (filamentRemaining: number | null) => {
      service.markEmpty('f1', 'Marked empty').subscribe();
      httpMock
        .expectOne((r) => r.method === 'GET')
        .flush({
          id: 'f1',
          filamentRemaining,
          filamentAdjustments: [{ id: 'a1', amountMg: -5 }],
          isActive: true,
        });
      const put = httpMock.expectOne((r) => r.method === 'PUT');
      put.flush({});
      return put.request.body;
    };

    it('adjusts by the remaining amount the API reports and deactivates', () => {
      const body = markEmpty(980_000);

      expect(body.filamentAdjustments.length).toBe(2);
      expect(body.filamentAdjustments[1]).toEqual(
        expect.objectContaining({ amountMg: -980_000, notes: 'Marked empty' })
      );
      expect(body.isActive).toBe(false);
    });

    it('adds no adjustment to a spool already at zero, or untracked', () => {
      for (const remaining of [0, null]) {
        const body = markEmpty(remaining);

        expect(body.filamentAdjustments.length).toBe(1);
        expect(body.isActive).toBe(false);
      }
    });
  });

  describe('tags', () => {
    const base = () => `${environment.printLogApiUrl}/api/Filaments`;

    it('getFilamentByTag returns the spool', () => {
      let result: unknown;
      service.getFilamentByTag('04A23F11').subscribe((r) => (result = r));

      httpMock
        .expectOne(`${base()}/by-tag/04A23F11`)
        .flush({ id: 'f1', displayName: 'Galaxy Black' });

      expect(result).toEqual(
        expect.objectContaining({ id: 'f1', displayName: 'Galaxy Black' })
      );
    });

    it('getFilamentByTag returns null on 404', () => {
      let result: unknown = 'unset';
      service.getFilamentByTag('04A23F11').subscribe((r) => (result = r));

      httpMock
        .expectOne(`${base()}/by-tag/04A23F11`)
        .flush(null, { status: 404, statusText: 'Not Found' });

      expect(result).toBeNull();
    });

    it('getFilamentByTag rethrows other errors', () => {
      let status = 0;
      service.getFilamentByTag('04A23F11').subscribe({
        error: (e) => (status = e.status),
      });

      httpMock
        .expectOne(`${base()}/by-tag/04A23F11`)
        .flush(null, { status: 500, statusText: 'Server Error' });

      expect(status).toBe(500);
    });

    it('addTagToFilament PUTs the loaded spool with the UID appended', () => {
      service.addTagToFilament('f1', '04A23F11').subscribe();

      httpMock
        .expectOne(`${base()}/f1`)
        .flush({ id: 'f1', notes: 'keep', tagUids: ['AABB'] });
      const put = httpMock.expectOne(`${base()}/f1`);

      expect(put.request.method).toBe('PUT');
      expect(put.request.body).toEqual(
        expect.objectContaining({
          id: 'f1',
          notes: 'keep',
          tagUids: ['AABB', '04A23F11'],
        })
      );
      put.flush({});
    });

    it('addTagToFilament does not duplicate a UID already present', () => {
      service.addTagToFilament('f1', '04A23F11').subscribe();

      httpMock
        .expectOne(`${base()}/f1`)
        .flush({ id: 'f1', tagUids: ['04A23F11'] });
      const put = httpMock.expectOne(`${base()}/f1`);

      expect(put.request.body.tagUids).toEqual(['04A23F11']);
      put.flush({});
    });

    it('addTagToFilament starts a list for a spool without tags', () => {
      service.addTagToFilament('f1', '04A23F11').subscribe();

      httpMock.expectOne(`${base()}/f1`).flush({ id: 'f1' });
      const put = httpMock.expectOne(`${base()}/f1`);

      expect(put.request.body.tagUids).toEqual(['04A23F11']);
      put.flush({});
    });

    it('addTagToFilament sends the reading for the UID once', () => {
      const reading = { format: 'snapmaker', brand: 'Snapmaker' };
      service.addTagToFilament('f1', '04A23F11', reading).subscribe();

      httpMock.expectOne(`${base()}/f1`).flush({ id: 'f1' });
      const put = httpMock.expectOne(`${base()}/f1`);

      expect(put.request.body.tagReadings).toEqual([
        { uid: '04A23F11', reading },
      ]);
      expect(
        put.request.body.tagUids.filter((u: string) => u === '04A23F11')
      ).toHaveLength(1);
      put.flush({});
    });

    it('addTagToFilament sends no tagReadings key without a reading', () => {
      service.addTagToFilament('f1', '04A23F11').subscribe();

      httpMock.expectOne(`${base()}/f1`).flush({ id: 'f1' });
      const put = httpMock.expectOne(`${base()}/f1`);

      expect('tagReadings' in put.request.body).toBe(false);
      put.flush({});
    });

    it('resolveTagRead posts uid, techs and memory', () => {
      const memory = {
        kind: 'type2' as const,
        data: 'AAEC',
        unreadable: [] as number[],
      };
      let result: unknown;
      service
        .resolveTagRead({
          uid: '04A23F11',
          tech: 'nfca',
          techs: ['nfca'],
          memory,
        })
        .subscribe((r) => (result = r));

      const req = httpMock.expectOne(`${base()}/tag-reads`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        uid: '04A23F11',
        techs: ['nfca'],
        memory,
      });
      req.flush({ status: 'unknown', suggestions: [] });
      expect(result).toEqual(expect.objectContaining({ status: 'unknown' }));
    });

    it('resolveTagRead omits memory when not given', () => {
      service
        .resolveTagRead({ uid: '04A23F11', tech: 'nfca', techs: ['nfca'] })
        .subscribe();

      const req = httpMock.expectOne(`${base()}/tag-reads`);
      expect('memory' in req.request.body).toBe(false);
      expect(req.request.body).toEqual({ uid: '04A23F11', techs: ['nfca'] });
      req.flush({});
    });

    it('resolveTagRead omits techs when not given', () => {
      service.resolveTagRead({ uid: '04A23F11', tech: 'nfca' }).subscribe();

      const req = httpMock.expectOne(`${base()}/tag-reads`);
      expect('techs' in req.request.body).toBe(false);
      expect(req.request.body).toEqual({ uid: '04A23F11' });
      req.flush({});
    });

    it('getReaderConfig GETs the reader config', () => {
      let result: unknown;
      service.getReaderConfig().subscribe((r) => (result = r));

      const req = httpMock.expectOne(
        `${environment.printLogApiUrl}/api/FilamentTags/reader-config`
      );
      expect(req.request.method).toBe('GET');
      req.flush({ formats: [] });
      expect(result).toEqual({ formats: [] });
    });
    it("getTagWriteOptions gets the spool's formats", () => {
      service.getTagWriteOptions('f1').subscribe();
      const req = httpMock.expectOne(`${base()}/f1/tag-write-options`);
      expect(req.request.method).toBe('GET');
      req.flush({ recommendedFormat: null, formats: [] });
    });

    it('prepareTagWrite posts the format, the read and the overwrite go-ahead', () => {
      const memory = { kind: 'type2' as const, data: 'AAEC' };
      service
        .prepareTagWrite(
          'f1',
          'openspool',
          { uid: '04A23F11', tech: 'nfca', techs: ['nfca'], memory },
          true
        )
        .subscribe();
      const req = httpMock.expectOne(`${base()}/f1/tag-writes`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        format: 'openspool',
        uid: '04A23F11',
        techs: ['nfca'],
        memory,
        overwriteUnknown: true,
      });
      req.flush({ format: 'openspool', uid: '04A23F11', pages: [] });
    });

    it('prepareTagWrite leaves out what the read lacks and defaults to no overwrite', () => {
      service
        .prepareTagWrite('f1', 'openspool', { uid: '04A23F11', tech: 'nfca' })
        .subscribe();
      const req = httpMock.expectOne(`${base()}/f1/tag-writes`);
      expect(req.request.body).toEqual({
        format: 'openspool',
        uid: '04A23F11',
        overwriteUnknown: false,
      });
      req.flush({});
    });

    it('confirmTagWrite posts the read-back', () => {
      const memory = { kind: 'type2' as const, data: 'AAEC' };
      service
        .confirmTagWrite('f1', 'anycubic-ace', '04A23F11', memory)
        .subscribe();
      const req = httpMock.expectOne(`${base()}/f1/tag-writes/confirm`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        format: 'anycubic-ace',
        uid: '04A23F11',
        memory,
      });
      req.flush({});
    });
  });
});
