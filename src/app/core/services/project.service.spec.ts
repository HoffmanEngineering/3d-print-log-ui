import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController,
} from '@angular/common/http/testing';
import {
  ProjectService,
  ProjectStatus,
  ProjectViewStatus,
  AddProjectDto,
  PutProjectDto,
} from './project.service';
import { environment } from 'src/environments/environment.unittest';

describe('ProjectService', () => {
  let service: ProjectService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ProjectService],
    });
    service = TestBed.inject(ProjectService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('asks for the prints of a project, as a visitor may', () => {
    let titles: (string | undefined)[] = [];
    service
      .getProjectPrints('some-guid')
      .subscribe((page) => (titles = page.items.map((p) => p.title)));

    const req = httpMock.expectOne(
      `${environment.printLogApiUrl}/api/Projects/some-guid/prints?PageNumber=1&PageSize=100`
    );
    expect(req.request.headers.has('allow-anonymous-request')).toBe(true);
    req.flush({ items: [{ id: 1, title: 'Benchy' }], paging: {} });
    expect(titles).toEqual(['Benchy']);
  });

  it('should create a project', () => {
    const dto: AddProjectDto = {
      name: 'Voron Build',
      status: ProjectStatus.InProgress,
      viewStatus: ProjectViewStatus.Private,
      startDateOverride: null,
      finishDateOverride: null,
    };
    service.createProject(dto).subscribe((result) => {
      expect(result.name).toBe('Voron Build');
    });

    const req = httpMock.expectOne(
      `${environment.printLogApiUrl}/api/Projects`
    );
    expect(req.request.method).toBe('POST');
    req.flush({
      id: 'some-guid',
      name: 'Voron Build',
      status: 1,
      viewStatus: 3,
      printCount: 0,
    });
  });

  it('should get project summaries', () => {
    service.getProjectSummaries(1, 10).subscribe((result) => {
      expect(result.items.length).toBe(0);
    });
    const req = httpMock.expectOne((r) => r.url.includes('/api/Projects'));
    expect(req.request.method).toBe('GET');
    req.flush({
      items: [],
      paging: { totalCount: 0, pageNumber: 1, pageSize: 10 },
    });
  });

  describe('getProjectLookup', () => {
    const listUrl = `${environment.printLogApiUrl}/api/Projects`;
    const lookupUrl = `${listUrl}/lookup`;
    const page = (name: string) => ({
      items: [{ id: 'p1', name, status: ProjectStatus.InProgress }],
      paging: { totalCount: 1, currentPage: 1, totalPages: 1, pageSize: 25 },
    });
    const at = (url: string) => (r: { url: string }) => r.url === url;

    it('asks the lookup with the same filters, and never the full list', () => {
      let names: string[] = [];
      service
        .getProjectLookup(1, 25, {
          search: 'lamp',
          status: ProjectStatus.InProgress,
          sortBy: 'updatedDate',
        })
        .subscribe((r) => (names = r.items.map((p) => p.name)));

      const req = httpMock.expectOne(at(lookupUrl));
      expect(req.request.params.toString()).toBe(
        'pageNumber=1&pageSize=25&search=lamp&status=1&sortBy=updatedDate'
      );
      req.flush(page('Lamp'));
      httpMock.expectNone(at(listUrl));
      expect(names).toEqual(['Lamp']);
    });

    it.each([400, 404])(
      'uses the full list on an API without the lookup (%i), and remembers',
      (status) => {
        let names: string[] = [];
        const search = (term: string) =>
          service
            .getProjectLookup(1, 25, { search: term })
            .subscribe((r) => (names = r.items.map((p) => p.name)));

        search('la');
        httpMock
          .expectOne(at(lookupUrl))
          .flush(null, { status, statusText: 'Refused' });
        const first = httpMock.expectOne(at(listUrl));
        expect(first.request.params.get('search')).toBe('la');
        first.flush(page('Lamp'));
        expect(names).toEqual(['Lamp']);

        search('lamp');
        httpMock.expectNone(at(lookupUrl));
        httpMock.expectOne(at(listUrl)).flush(page('Lamp two'));
        expect(names).toEqual(['Lamp two']);
      }
    );

    it('reports any other failure, and tries the lookup again next time', () => {
      let failed = false;
      service
        .getProjectLookup(1, 25)
        .subscribe({ error: () => (failed = true) });
      httpMock
        .expectOne(at(lookupUrl))
        .flush(null, { status: 500, statusText: 'Server Error' });
      expect(failed).toBe(true);
      httpMock.expectNone(at(listUrl));

      service.getProjectLookup(1, 25).subscribe();
      httpMock.expectOne(at(lookupUrl)).flush(page('Lamp'));
    });
  });

  describe('getProjectImage', () => {
    it('fetches image blob and returns base64 data URL', async () => {
      const projectId = 'abc-123';
      const imageId = 7;
      const fakeBlob = new Blob(['fake'], { type: 'image/png' });

      service.getProjectImage(projectId, imageId).subscribe((result) => {
        expect(result).toContain('data:');
      });

      const req = httpMock.expectOne(
        `${environment.printLogApiUrl}/api/Projects/${projectId}/images/${imageId}`
      );
      expect(req.request.headers.has('allow-anonymous-request')).toBe(true);
      req.flush(fakeBlob);
    });

    it('returns empty string on HTTP error', async () => {
      service.getProjectImage('abc-123', 7).subscribe((result) => {
        expect(result).toBe('');
      });

      httpMock
        .expectOne(
          `${environment.printLogApiUrl}/api/Projects/abc-123/images/7`
        )
        .flush(new Blob(), { status: 404, statusText: 'Not Found' });
    });
  });

  describe('date overrides', () => {
    const basePutDto: PutProjectDto = {
      id: 'abc',
      name: 'Voron Build',
      status: ProjectStatus.InProgress,
      viewStatus: ProjectViewStatus.Private,
      startDateOverride: null,
      finishDateOverride: null,
    };

    it('sends date overrides in the update payload', () => {
      const dto: PutProjectDto = {
        ...basePutDto,
        startDateOverride: '2026-02-01',
        finishDateOverride: null,
      };

      service.updateProject('abc', dto).subscribe();

      const req = httpMock.expectOne(
        `${environment.printLogApiUrl}/api/Projects/abc`
      );
      expect(req.request.method).toBe('PUT');
      expect(req.request.body.startDateOverride).toBe('2026-02-01');
      expect(req.request.body.finishDateOverride).toBeNull();
      req.flush({});
    });

    it('sends an explicit null rather than omitting the key when clearing', () => {
      service.updateProject('abc', { ...basePutDto }).subscribe();

      const req = httpMock.expectOne(
        `${environment.printLogApiUrl}/api/Projects/abc`
      );
      // PUT is a full replace: a payload that omits the key cannot clear an override, it
      // just leaves whatever the server already had.
      expect('startDateOverride' in req.request.body).toBe(true);
      expect(req.request.body.startDateOverride).toBeNull();
      expect('finishDateOverride' in req.request.body).toBe(true);
      expect(req.request.body.finishDateOverride).toBeNull();
      req.flush({});
    });

    it('sends overrides as YYYY-MM-DD strings, never as instants', () => {
      const dto: PutProjectDto = {
        ...basePutDto,
        startDateOverride: '2026-02-01',
        finishDateOverride: '2026-03-01',
      };

      service.updateProject('abc', dto).subscribe();

      const req = httpMock.expectOne(
        `${environment.printLogApiUrl}/api/Projects/abc`
      );
      // An ISO instant here would reintroduce the per-viewer day shift that carrying these
      // as civil dates exists to prevent.
      expect(req.request.body.startDateOverride).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(req.request.body.finishDateOverride).toMatch(
        /^\d{4}-\d{2}-\d{2}$/
      );
      req.flush({});
    });
  });

  describe('getProjectImage', () => {
    const api = environment.printLogApiUrl;
    const png = () => new Blob(['x'], { type: 'image/png' });
    const read = (source: ReturnType<ProjectService['getProjectImage']>) =>
      new Promise<string>((resolve) => source.subscribe(resolve));

    it('fetches the full image when no thumbnail is given', async () => {
      const result = read(service.getProjectImage('abc', 7));
      httpMock.expectOne(`${api}/api/Projects/abc/images/7`).flush(png());
      expect(await result).toMatch(/^data:image\/png;base64,/);
    });

    it('fetches the thumbnail when the API reported one', async () => {
      const result = read(
        service.getProjectImage(
          'abc',
          7,
          '/api/Projects/abc/images/7/thumbnail'
        )
      );
      const req = httpMock.expectOne(
        `${api}/api/Projects/abc/images/7/thumbnail`
      );
      expect(req.request.headers.get('allow-anonymous-request')).toBe('true');
      req.flush(png());
      expect(await result).toMatch(/^data:image\/png;base64,/);
    });

    it('falls back to the full image when the thumbnail fails', async () => {
      const result = read(
        service.getProjectImage(
          'abc',
          7,
          '/api/Projects/abc/images/7/thumbnail'
        )
      );
      httpMock
        .expectOne(`${api}/api/Projects/abc/images/7/thumbnail`)
        .flush(null, { status: 500, statusText: 'Error' });
      httpMock.expectOne(`${api}/api/Projects/abc/images/7`).flush(png());
      expect(await result).toMatch(/^data:image\/png;base64,/);
    });
  });
});
