import type { Mock, MockedObject } from 'vitest';
import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  HttpErrorResponse,
  provideHttpClient,
  withXhr,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { ProjectDetailComponent } from './project-detail.component';
import {
  ProjectService,
  ProjectDetailDto,
  ProjectStatus,
  ProjectViewStatus,
} from 'src/app/core/services/project.service';
import {
  PrintService,
  PrintSummary,
  PrintStatus,
} from 'src/app/core/services/print.service';
import { AdEligibilityService } from '../../shared/ad/ad-eligibility.service';
import { AuthService } from 'src/app/core/services/auth.service';
import { ActivatedRoute } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { Title } from '@angular/platform-browser';
import { MetaTagService } from 'src/app/core/services/meta-tag.service';
import { environment } from 'src/environments/environment';
import { ToastrService } from 'ngx-toastr';
import { SubscriptionService } from 'src/app/core/services/subscription.service';
import { CAN_PURCHASE_PRO } from 'src/app/core/pricing/pro-purchase';
import {
  SeoLookup,
  SeoMetadata,
  SeoService,
} from 'src/app/core/services/seo.service';

const mockProject: ProjectDetailDto = {
  id: 'abc-123',
  name: 'Test Voron Build',
  status: ProjectStatus.InProgress,
  viewStatus: ProjectViewStatus.Private,
  createdDate: new Date(),
  createdByUserId: 1,
  printCount: 2,
  totalPrintTimeInSeconds: 7200,
  totalEstimatedPrintTimeInSeconds: 8000,
  totalFilamentWeightMg: 250000,
  images: [],
  startDate: '2026-03-02',
  finishDate: '2026-03-06',
  startDateOverride: null,
  finishDateOverride: null,
};

function toastrStub() {
  return {
    success: vi.fn().mockName('ToastrService.success'),
    error: vi.fn().mockName('ToastrService.error'),
    warning: vi.fn().mockName('ToastrService.warning'),
    info: vi.fn().mockName('ToastrService.info'),
  };
}

describe('ProjectDetailComponent', () => {
  let fixture: ComponentFixture<ProjectDetailComponent>;
  let component: ProjectDetailComponent;
  let mockProjectService: MockedObject<ProjectService>;
  let mockPrintService: MockedObject<PrintService>;
  let currentUser: WritableSignal<any>;

  beforeEach(async () => {
    mockProjectService = {
      getProjectPrints: vi.fn().mockReturnValue(
        of({
          items: [],
          paging: {
            totalCount: 0,
            currentPage: 1,
            pageSize: 100,
            totalPages: 0,
          },
        })
      ),
      getProjectById: vi.fn().mockName('ProjectService.getProjectById'),
      deleteProject: vi.fn().mockName('ProjectService.deleteProject'),
      updateProject: vi.fn().mockName('ProjectService.updateProject'),
      uploadImage: vi.fn().mockName('ProjectService.uploadImage'),
      deleteImage: vi.fn().mockName('ProjectService.deleteImage'),
      reorderImages: vi.fn().mockName('ProjectService.reorderImages'),
      setDefaultImage: vi.fn().mockName('ProjectService.setDefaultImage'),
    } as unknown as MockedObject<ProjectService>;
    mockProjectService.getProjectById.mockReturnValue(of(mockProject));

    mockPrintService = {
      getPrintSummaries: vi.fn().mockName('PrintService.getPrintSummaries'),
      deletePrint: vi.fn().mockName('PrintService.deletePrint'),
      updatePrintStatus: vi.fn().mockName('PrintService.updatePrintStatus'),
    } as unknown as MockedObject<PrintService>;
    mockPrintService.getPrintSummaries.mockReturnValue(
      of({
        items: [],
        paging: { totalCount: 0, currentPage: 1, pageSize: 100, totalPages: 0 },
      })
    );
    mockPrintService.deletePrint.mockReturnValue(of(null));
    mockPrintService.updatePrintStatus.mockReturnValue(of(null));

    currentUser = signal({ id: 1 });
    const mockAuthService = { userProfile: currentUser };

    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent, NoopAnimationsModule],
      providers: [
        { provide: ProjectService, useValue: mockProjectService },
        { provide: PrintService, useValue: mockPrintService },
        // The AuthService stub has no isLoggedIn; ads are AdComponent's concern.
        {
          provide: AdEligibilityService,
          useValue: { canShowAds: signal(false) },
        },
        { provide: AuthService, useValue: mockAuthService },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: { id: 'abc-123' } } },
        },
        {
          provide: MatDialog,
          useValue: {
            open: vi.fn().mockName('MatDialog.open'),
          },
        },
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: ToastrService, useValue: toastrStub() },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();
    component = fixture.componentInstance;
  });

  it('should display project name', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Test Voron Build');
  });

  it('should display print count', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('2');
  });

  it('should show edit button for owner', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const editButton = fixture.nativeElement.querySelector(
      '[data-testid="edit-button"]'
    );
    expect(editButton).toBeTruthy();
  });

  it('should not show edit button for non-owner', async () => {
    currentUser.set({ id: 99 });
    await fixture.whenStable();
    fixture.detectChanges();
    const editButton = fixture.nativeElement.querySelector(
      '[data-testid="edit-button"]'
    );
    expect(editButton).toBeNull();
  });

  it('should enter edit mode and show form when edit button clicked', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const editButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[data-testid="edit-button"]'
    );
    editButton.click();
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('app-project-edit-form');
    expect(form).toBeTruthy();
  });

  it('should exit edit mode on cancel', async () => {
    await fixture.whenStable();
    component.onEditClick();
    fixture.detectChanges();
    component.onCancelEdit();
    fixture.detectChanges();
    expect(component.isEditing()).toBe(false);
  });

  it('should call updateProject and re-fetch project on save', async () => {
    mockProjectService.updateProject.mockReturnValue(of(mockProject));
    mockProjectService.uploadImage = vi
      .fn()
      .mockReturnValue(
        of({ id: 10, isDefault: false, displayOrder: 0 } as any)
      );
    mockProjectService.reorderImages.mockReturnValue(of(void 0));
    mockProjectService.setDefaultImage.mockReturnValue(of(void 0));
    mockProjectService.deleteImage.mockReturnValue(of(void 0));

    await fixture.whenStable();
    fixture.detectChanges();
    component.onEditClick();

    component.onSave({
      name: 'Updated Name',
      reference: '',
      description: '',
      url: '',
      viewStatus: ProjectViewStatus.Public,
      startDateOverride: null,
      finishDateOverride: null,
    });

    await fixture.whenStable();

    expect(mockProjectService.updateProject).toHaveBeenCalledWith(
      'abc-123',
      expect.objectContaining({
        name: 'Updated Name',
        status: ProjectStatus.InProgress,
      })
    );
    // Called once on init, once after save
    expect(mockProjectService.getProjectById).toHaveBeenCalledTimes(2);
    expect(component.isEditing()).toBe(false);
    expect(component.isSaving()).toBe(false);
  });

  it('should call PrintService.deletePrint when onPrintDeleted is called and confirmed', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const mockDialogRef = {
      afterClosed: () => of(true),
      componentInstance: {},
    } as any;
    (TestBed.inject(MatDialog).open as Mock).mockReturnValue(mockDialogRef);

    const print: PrintSummary = {
      id: 7,
      title: 'Test Print',
      printer: { id: 1, make: 'Prusa', model: 'MK4', name: '' } as any,
      status: PrintStatus.Success,
      defaultPrintImageId: 0,
      createdByUserId: 1,
      estimatedPrintTimeInSeconds: 0,
      printTimeInSeconds: 0,
      sumActualFilamentWeightMg: 0,
      sumEstimatedFilamentWeightMg: 0,
      totalFilamentWeightMg: 0,
      filamentUsage: [],
      commentCount: 0,
    };

    component.onPrintDeleted(print);
    await fixture.whenStable();

    expect(mockPrintService.deletePrint).toHaveBeenCalledWith(7);
  });

  describe('the model source link', () => {
    const sourceLink = async (url: string) => {
      await fixture.whenStable();
      component.project.set({ ...mockProject, url });
      fixture.detectChanges();
      return Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('a')
      ).find((a) => a.textContent!.includes('View model source'));
    };

    it('links a scheme-less URL to that site, not to a path under /projects', async () => {
      const link = await sourceLink('printables.com/model/12345');

      expect(link!.getAttribute('href')).toBe(
        'https://printables.com/model/12345'
      );
      expect(link!.rel).toContain('noreferrer');
    });

    it('does not link a URL with another scheme', async () => {
      expect(await sourceLink('data:text/html,<h1>hi</h1>')).toBeUndefined();
    });
  });

  describe('confirm dialogs', () => {
    const body = () =>
      (TestBed.inject(MatDialog).open as Mock).mock.lastCall![1].data
        .body as string;

    beforeEach(async () => {
      await fixture.whenStable();
      (TestBed.inject(MatDialog).open as Mock).mockReturnValue({
        afterClosed: () => of(false),
      });
    });

    it('escapes the print title', () => {
      component.onPrintDeleted({ id: 7, title: 'Spool <A> rack' } as never);

      expect(body()).toContain('"Spool &lt;A&gt; rack"');
    });

    it('escapes the project name', () => {
      component.project.set({ ...mockProject, name: '<a href="x">y</a>' });

      component.onDeleteProject();

      expect(body()).toContain(
        '<strong>&lt;a href=&quot;x&quot;&gt;y&lt;/a&gt;</strong>'
      );
    });
  });

  it('should call PrintService.updatePrintStatus when onPrintStatusChanged is called', async () => {
    component.onPrintStatusChanged({ id: 7, status: PrintStatus.Failed });
    await fixture.whenStable();
    expect(mockPrintService.updatePrintStatus).toHaveBeenCalledWith(
      7,
      PrintStatus.Failed
    );
  });

  it('should show "Edit Project" as card title when editing', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    component.onEditClick();
    fixture.detectChanges();
    const title = fixture.nativeElement.querySelector('mat-card-title');
    expect(title?.textContent?.trim()).toBe('Edit Project');
  });

  it('should include an ad component', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const ad = fixture.nativeElement.querySelector('app-ad');
    expect(ad).toBeTruthy();
  });

  it('should include a sidebar ad component', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const sidebarAd = fixture.nativeElement.querySelector('app-sidebar-ad');
    expect(sidebarAd).toBeTruthy();
  });

  // 3d-print-log-api#294: a project's resin total is in mL.
  describe('material used', () => {
    const stat = () =>
      (
        fixture.nativeElement.querySelector(
          '[data-cy="project-material-used"]'
        ) as HTMLElement
      ).textContent!.trim();

    it('shows grams alone for a filament-only project', () => {
      component.project.set({ ...mockProject, totalFilamentVolumeMl: 0 });
      fixture.detectChanges();

      expect(stat()).toBe('250g');
      expect(fixture.nativeElement.textContent).toContain('Filament Used');
    });

    it('shows grams alone against an API without the mL total', () => {
      component.project.set({ ...mockProject });
      fixture.detectChanges();

      expect(stat()).toBe('250g');
    });

    it('shows both for a project with filament and resin', () => {
      component.project.set({ ...mockProject, totalFilamentVolumeMl: 20 });
      fixture.detectChanges();

      expect(stat()).toBe('250g · 20.0 mL');
      expect(fixture.nativeElement.textContent).toContain('Material Used');
    });

    it('shows mL alone for a resin project with no grams', () => {
      component.project.set({
        ...mockProject,
        totalFilamentWeightMg: 0,
        totalFilamentVolumeMl: 72.75,
      });
      fixture.detectChanges();

      expect(stat()).toBe('72.8 mL');
    });
  });

  describe('project dates', () => {
    const baseFormValue = {
      name: 'Test Voron Build',
      reference: '',
      description: '',
      url: '',
      viewStatus: ProjectViewStatus.Private,
      startDateOverride: null,
      finishDateOverride: null,
    };

    beforeEach(async () => {
      // onStatusChange pipes the result, so a spy with no return value throws on undefined.
      mockProjectService.updateProject.mockReturnValue(of(mockProject));
      mockProjectService.uploadImage = vi
        .fn()
        .mockReturnValue(
          of({ id: 10, isDefault: false, displayOrder: 0 } as any)
        );
      mockProjectService.reorderImages.mockReturnValue(of(void 0));
      mockProjectService.setDefaultImage.mockReturnValue(of(void 0));
      mockProjectService.deleteImage.mockReturnValue(of(void 0));
      await fixture.whenStable();
      fixture.detectChanges();
    });

    /**
     * The regression this whole task exists for. PUT is a full replace and onStatusChange
     * builds its payload independently of the edit form, so omitting the override fields
     * there wipes a user's manual dates every time they change a project's status.
     */
    it('preserves date overrides when only the status changes', () => {
      component.project.set({
        ...mockProject,
        startDateOverride: '2026-02-01',
        finishDateOverride: '2026-03-01',
      });

      component.onStatusChange(ProjectStatus.Complete);

      const dto = vi.mocked(mockProjectService.updateProject).mock.lastCall[1];
      expect(dto.startDateOverride).toBe('2026-02-01');
      expect(dto.finishDateOverride).toBe('2026-03-01');
    });

    it('leaves automatic dates automatic when only the status changes', () => {
      component.project.set({
        ...mockProject,
        startDateOverride: null,
        finishDateOverride: null,
      });

      component.onStatusChange(ProjectStatus.Complete);

      const dto = vi.mocked(mockProjectService.updateProject).mock.lastCall[1];
      expect(dto.startDateOverride).toBeNull();
      expect(dto.finishDateOverride).toBeNull();
    });

    it('forwards date overrides from the edit form on update', () => {
      component.project.set(mockProject);
      component.onEditClick();

      component.onSave({
        ...baseFormValue,
        startDateOverride: '2026-02-01',
        finishDateOverride: null,
      });

      const dto = vi.mocked(mockProjectService.updateProject).mock.lastCall[1];
      expect(dto.startDateOverride).toBe('2026-02-01');
      expect(dto.finishDateOverride).toBeNull();
    });

    /**
     * The date pickers make a 400 an ordinary outcome of this form rather than only a
     * server fault, so the save error has to reach the user. Swallowing it leaves the
     * form open, no longer spinning, with nothing said about why.
     */
    it('shows the API message when a save is rejected as an inverted range', async () => {
      const message =
        "A project's finish date cannot be before its start date.";
      mockProjectService.updateProject.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: message,
            })
        )
      );

      component.project.set(mockProject);
      component.onEditClick();
      component.onSave({
        ...baseFormValue,
        startDateOverride: '2026-03-01',
        finishDateOverride: '2026-02-01',
      });
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.saveErrorMessage()).toBe(message);
      expect(component.isSaving()).toBe(false);
      // Stays open so the user can correct the dates rather than re-entering the whole form.
      expect(component.isEditing()).toBe(true);

      const el = fixture.nativeElement.querySelector(
        '[data-cy="project-save-error"]'
      );
      expect(el.textContent.trim()).toBe(message);
    });

    it('falls back to generic copy for a non-400 save failure', async () => {
      mockProjectService.updateProject.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 }))
      );

      component.project.set(mockProject);
      component.onEditClick();
      component.onSave(baseFormValue);
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.saveErrorMessage()).toBe(
        'This project could not be saved. Please try again.'
      );
    });

    it('clears a previous save error when the next save starts', async () => {
      mockProjectService.updateProject.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 400, error: 'nope' }))
      );
      component.project.set(mockProject);
      component.onEditClick();
      component.onSave(baseFormValue);
      await fixture.whenStable();
      expect(component.saveErrorMessage()).toBe('nope');

      mockProjectService.updateProject.mockReturnValue(of(mockProject));
      component.onSave(baseFormValue);
      await fixture.whenStable();

      expect(component.saveErrorMessage()).toBe('');
    });

    it('renders the resolved dates', () => {
      component.project.set({
        ...mockProject,
        startDate: '2026-03-02',
        finishDate: '2026-03-06',
      });
      fixture.detectChanges();

      const text = fixture.nativeElement.textContent;
      expect(text).toContain('Mar 2, 2026');
      expect(text).toContain('Mar 6, 2026');
    });

    it('renders an em dash for a project with no finish date', () => {
      component.project.set({
        ...mockProject,
        startDate: '2026-03-02',
        finishDate: null,
      });
      fixture.detectChanges();

      const cell = fixture.nativeElement.querySelector(
        '[data-cy="project-finish-date"]'
      );
      expect(cell.textContent.trim()).toBe('\u2014');
    });

    it('does not shift the rendered day into the previous one', () => {
      // '2026-03-02' through a plain Date would parse as UTC midnight and render as Mar 1
      // for every viewer west of UTC.
      component.project.set({
        ...mockProject,
        startDate: '2026-03-02',
        finishDate: null,
      });
      fixture.detectChanges();

      const cell = fixture.nativeElement.querySelector(
        '[data-cy="project-start-date"]'
      );
      expect(cell.textContent.trim()).toBe('Mar 2, 2026');
    });
  });
});

describe('ProjectDetailComponent — create mode (id === "new")', () => {
  let fixture: ComponentFixture<ProjectDetailComponent>;
  let component: ProjectDetailComponent;
  let mockProjectService: MockedObject<ProjectService>;

  beforeEach(async () => {
    mockProjectService = {
      getProjectPrints: vi.fn().mockReturnValue(
        of({
          items: [],
          paging: {
            totalCount: 0,
            currentPage: 1,
            pageSize: 100,
            totalPages: 0,
          },
        })
      ),
      getProjectById: vi.fn().mockName('ProjectService.getProjectById'),
      createProject: vi.fn().mockName('ProjectService.createProject'),
      deleteProject: vi.fn().mockName('ProjectService.deleteProject'),
      updateProject: vi.fn().mockName('ProjectService.updateProject'),
      uploadImage: vi.fn().mockName('ProjectService.uploadImage'),
      deleteImage: vi.fn().mockName('ProjectService.deleteImage'),
      reorderImages: vi.fn().mockName('ProjectService.reorderImages'),
      setDefaultImage: vi.fn().mockName('ProjectService.setDefaultImage'),
    } as unknown as MockedObject<ProjectService>;
    mockProjectService.createProject.mockReturnValue(
      of({ ...mockProject, id: 'new-guid-123' })
    );
    mockProjectService.getProjectById.mockReturnValue(
      of({ ...mockProject, id: 'new-guid-123' })
    );

    const mockPrintService = {
      getPrintSummaries: vi.fn().mockName('PrintService.getPrintSummaries'),
      deletePrint: vi.fn().mockName('PrintService.deletePrint'),
      updatePrintStatus: vi.fn().mockName('PrintService.updatePrintStatus'),
    };
    mockPrintService.getPrintSummaries.mockReturnValue(
      of({
        items: [],
        paging: { totalCount: 0, currentPage: 1, pageSize: 100, totalPages: 0 },
      })
    );

    const currentUser = signal({ id: 1 });
    const mockAuthService = {
      userProfile: currentUser,
    };

    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent, NoopAnimationsModule],
      providers: [
        { provide: ProjectService, useValue: mockProjectService },
        { provide: PrintService, useValue: mockPrintService },
        // The AuthService stub has no isLoggedIn; ads are AdComponent's concern.
        {
          provide: AdEligibilityService,
          useValue: { canShowAds: signal(false) },
        },
        { provide: AuthService, useValue: mockAuthService },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: { id: 'new' } } },
        },
        {
          provide: MatDialog,
          useValue: {
            open: vi.fn().mockName('MatDialog.open'),
          },
        },
        {
          provide: Router,
          useValue: {
            navigate: vi.fn().mockName('Router.navigate'),
          },
        },
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: ToastrService, useValue: toastrStub() },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();
    component = fixture.componentInstance;
  });

  it('should show "New Project" as card title in create mode', () => {
    fixture.detectChanges();
    const title = fixture.nativeElement.querySelector('mat-card-title');
    expect(title?.textContent?.trim()).toBe('New Project');
  });

  it('should not call getProjectById', () => {
    expect(mockProjectService.getProjectById).not.toHaveBeenCalled();
  });

  it('should be in editing mode immediately', () => {
    expect(component.isEditing()).toBe(true);
  });

  it('isCreating should be true', () => {
    expect(component.isCreating()).toBe(true);
  });

  it('should not be loading', () => {
    expect(component.loading()).toBe(false);
  });

  it('should navigate to /prints when onCancelEdit is called in create mode', () => {
    const router = TestBed.inject(Router) as MockedObject<Router>;
    component.onCancelEdit();
    expect(router.navigate).toHaveBeenCalledWith(['/prints']);
  });

  it('should call createProject with form values on save', async () => {
    mockProjectService.reorderImages.mockReturnValue(of(void 0));

    component.onSave({
      name: 'My New Project',
      reference: '',
      description: '',
      url: '',
      viewStatus: ProjectViewStatus.Private,
      startDateOverride: null,
      finishDateOverride: null,
    });

    await fixture.whenStable();

    expect(mockProjectService.createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'My New Project',
        status: ProjectStatus.InProgress,
        viewStatus: ProjectViewStatus.Private,
        startDateOverride: null,
        finishDateOverride: null,
      })
    );
  });

  it('forwards non-null date overrides from the create form', async () => {
    // Asserting only the null case would stay green even if both create-payload
    // assignments were deleted, since an absent key reads as undefined either way.
    mockProjectService.reorderImages.mockReturnValue(of(void 0));

    component.onSave({
      name: 'Pinned Project',
      reference: '',
      description: '',
      url: '',
      viewStatus: ProjectViewStatus.Private,
      startDateOverride: '2026-02-01',
      finishDateOverride: '2026-03-01',
    });

    await fixture.whenStable();

    const dto = vi.mocked(mockProjectService.createProject).mock.lastCall[0];
    expect(dto.startDateOverride).toBe('2026-02-01');
    expect(dto.finishDateOverride).toBe('2026-03-01');
  });

  it('should exit edit mode, set the created project, and update the URL after successful creation', async () => {
    const router = TestBed.inject(Router) as MockedObject<Router>;
    mockProjectService.reorderImages.mockReturnValue(of(void 0));

    component.onSave({
      name: 'My New Project',
      reference: '',
      description: '',
      url: '',
      viewStatus: ProjectViewStatus.Private,
      startDateOverride: null,
      finishDateOverride: null,
    });

    await fixture.whenStable();

    expect(component.isEditing()).toBe(false);
    expect(component.isSaving()).toBe(false);
    expect(component.project()?.id).toBe('new-guid-123');
    expect(component.isCreating()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(
      ['/projects', 'new-guid-123'],
      { replaceUrl: true }
    );
  });
});

describe('ProjectDetailComponent — metadata from /seo', () => {
  let fixture: ComponentFixture<ProjectDetailComponent>;
  let metaTags: MockedObject<MetaTagService>;
  let seoService: MockedObject<SeoService>;
  let title: MockedObject<Title>;

  const projectSeo: SeoMetadata = {
    type: 'project',
    title: 'Voron 2.4 | 3D Print Log',
    description: 'A printer, printed',
    canonicalUrl: 'https://www.3dprintlog.com/projects/abc-123',
    image: null,
    author: null,
    publishedAt: null,
    updatedAt: null,
    facts: [],
  };

  const create = async (
    seo: () => ReturnType<SeoService['forProject']>,
    id = 'abc-123'
  ) => {
    const projectService = {
      getProjectPrints: vi.fn().mockReturnValue(
        of({
          items: [],
          paging: {
            totalCount: 0,
            currentPage: 1,
            pageSize: 100,
            totalPages: 0,
          },
        })
      ),
      getProjectById: vi.fn().mockName('ProjectService.getProjectById'),
    };
    projectService.getProjectById.mockReturnValue(of(mockProject));
    const printService = {
      getPrintSummaries: vi.fn().mockName('PrintService.getPrintSummaries'),
    };
    printService.getPrintSummaries.mockReturnValue(
      of({
        items: [],
        paging: { totalCount: 0, currentPage: 1, pageSize: 100, totalPages: 0 },
      })
    );
    metaTags = {
      applySeoMetadata: vi.fn().mockName('MetaTagService.applySeoMetadata'),
      preventIndexing: vi.fn().mockName('MetaTagService.preventIndexing'),
      restoreShellRobots: vi.fn().mockName('MetaTagService.restoreShellRobots'),
    } as unknown as MockedObject<MetaTagService>;
    seoService = {
      forProject: vi.fn().mockName('SeoService.forProject'),
    } as unknown as MockedObject<SeoService>;
    seoService.forProject.mockImplementation(seo);
    title = {
      setTitle: vi.fn().mockName('Title.setTitle'),
      getTitle: vi.fn().mockName('Title.getTitle'),
    } as unknown as MockedObject<Title>;

    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent, NoopAnimationsModule],
      providers: [
        { provide: ProjectService, useValue: projectService },
        { provide: PrintService, useValue: printService },
        // The AuthService stub has no isLoggedIn; ads are AdComponent's concern.
        {
          provide: AdEligibilityService,
          useValue: { canShowAds: signal(false) },
        },
        { provide: AuthService, useValue: { userProfile: signal(null) } },
        { provide: MetaTagService, useValue: metaTags },
        { provide: SeoService, useValue: seoService },
        { provide: Title, useValue: title },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { id } } } },
        {
          provide: MatDialog,
          useValue: {
            open: vi.fn().mockName('MatDialog.open'),
          },
        },
        {
          provide: Router,
          useValue: {
            navigate: vi.fn().mockName('Router.navigate'),
          },
        },
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: ToastrService, useValue: toastrStub() },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('asks the API for the project on the route', async () => {
    await create(() => of<SeoLookup>({ kind: 'unavailable' }));
    expect(seoService.forProject).toHaveBeenCalledWith('abc-123');
  });

  it('applies the /seo answer for a public project', async () => {
    await create(() => of<SeoLookup>({ kind: 'ok', seo: projectSeo }));
    expect(metaTags.applySeoMetadata).toHaveBeenCalledWith(projectSeo);
  });

  // The project's own title is set when it loads; the /seo answer must still win, whichever
  // arrives first.
  it('applies /seo after the project title when /seo answers first', async () => {
    await create(() => of<SeoLookup>({ kind: 'ok', seo: projectSeo }));
    expect(title.setTitle).toHaveBeenCalledWith(
      'Test Voron Build | 3D Print Log'
    );
    expect(
      Math.min(...vi.mocked(title.setTitle).mock.invocationCallOrder)
    ).toBeLessThan(
      Math.min(...vi.mocked(metaTags.applySeoMetadata).mock.invocationCallOrder)
    );
    expect(
      vi.mocked(metaTags.applySeoMetadata).mock.calls.length
    ).toBeGreaterThan(0);
  });

  it('keeps the client-side title and marks the page noindex for a project that is not public', async () => {
    await create(() => of<SeoLookup>({ kind: 'not-public' }));
    expect(metaTags.preventIndexing).toHaveBeenCalled();
    expect(metaTags.applySeoMetadata).not.toHaveBeenCalled();
    expect(title.setTitle).toHaveBeenCalledWith(
      'Test Voron Build | 3D Print Log'
    );
  });

  it('keeps the client-side title, without noindex, when /seo is unavailable', async () => {
    await create(() => of<SeoLookup>({ kind: 'unavailable' }));
    expect(metaTags.preventIndexing).not.toHaveBeenCalled();
    expect(metaTags.applySeoMetadata).not.toHaveBeenCalled();
    expect(title.setTitle).toHaveBeenCalledWith(
      'Test Voron Build | 3D Print Log'
    );
  });

  it('does not ask for metadata while creating a project', async () => {
    await create(() => of<SeoLookup>({ kind: 'unavailable' }), 'new');
    expect(seoService.forProject).not.toHaveBeenCalled();
  });

  it("restores the shell's robots tags when the page is left", async () => {
    await create(() => of<SeoLookup>({ kind: 'ok', seo: projectSeo }));
    metaTags.restoreShellRobots.mockClear();
    fixture.destroy();
    expect(metaTags.restoreShellRobots).toHaveBeenCalled();
  });
});

/**
 * Project images share the per-entity cap prints and printers have: 5 on Free, 20 on Pro.
 * The page enforces it as the print page does (the add control goes away at the cap, a
 * selection past it is trimmed with a toast), and an API that refuses an upload anyway
 * (another tab, a lapsed Pro plan) still leaves a saved project, not a failed save.
 */
describe('ProjectDetailComponent — image limit', () => {
  let fixture: ComponentFixture<ProjectDetailComponent>;
  let component: ProjectDetailComponent;
  let projectService: MockedObject<ProjectService>;
  let toastr: ReturnType<typeof toastrStub>;
  let subscription: {
    isPro: WritableSignal<boolean>;
    maxImages: WritableSignal<number>;
    loadSubscription: Mock;
  };

  const formValue = {
    name: 'Test Voron Build',
    reference: '',
    description: '',
    url: '',
    viewStatus: ProjectViewStatus.Private,
    startDateOverride: null,
    finishDateOverride: null,
  };

  const imagesOf = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: 100 + i,
      isDefault: i === 0,
      displayOrder: i,
    }));

  const pngFile = (name: string) =>
    new File(['png'], name, { type: 'image/png' });

  const selectFiles = (files: File[]) =>
    component.onFileSelected({
      target: { files, value: 'C:\\fakepath\\x.png' },
    } as unknown as Event);

  const limitRefusal = (max: number) =>
    throwError(
      () =>
        new HttpErrorResponse({
          status: 400,
          error: `Maximum of ${max} images per project allowed`,
        })
    );

  const create = async (
    opts: {
      imageCount?: number;
      isPro?: boolean;
      maxImages?: number;
      canPurchasePro?: boolean;
      id?: string;
    } = {}
  ) => {
    const project = { ...mockProject, images: imagesOf(opts.imageCount ?? 0) };
    projectService = {
      getProjectPrints: vi.fn().mockReturnValue(
        of({
          items: [],
          paging: {
            totalCount: 0,
            currentPage: 1,
            pageSize: 100,
            totalPages: 0,
          },
        })
      ),
      getProjectById: vi.fn().mockName('ProjectService.getProjectById'),
      createProject: vi.fn().mockName('ProjectService.createProject'),
      updateProject: vi.fn().mockName('ProjectService.updateProject'),
      uploadImage: vi.fn().mockName('ProjectService.uploadImage'),
      deleteImage: vi.fn().mockName('ProjectService.deleteImage'),
      reorderImages: vi.fn().mockName('ProjectService.reorderImages'),
      setDefaultImage: vi.fn().mockName('ProjectService.setDefaultImage'),
    } as unknown as MockedObject<ProjectService>;
    projectService.getProjectById.mockReturnValue(of(project));
    projectService.createProject.mockReturnValue(
      of({ ...mockProject, id: 'new-guid-123' })
    );
    projectService.updateProject.mockReturnValue(of(project));
    projectService.reorderImages.mockReturnValue(of(void 0));
    projectService.setDefaultImage.mockReturnValue(of(void 0));
    projectService.deleteImage.mockReturnValue(of(void 0));

    toastr = toastrStub();
    subscription = {
      isPro: signal(opts.isPro ?? false),
      maxImages: signal(opts.maxImages ?? 5),
      loadSubscription: vi
        .fn()
        .mockName('SubscriptionService.loadSubscription'),
    };

    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent, NoopAnimationsModule],
      providers: [
        { provide: ProjectService, useValue: projectService },
        {
          provide: PrintService,
          useValue: {
            getPrintSummaries: vi.fn().mockReturnValue(
              of({
                items: [],
                paging: {
                  totalCount: 0,
                  currentPage: 1,
                  pageSize: 100,
                  totalPages: 0,
                },
              })
            ),
          },
        },
        {
          provide: AdEligibilityService,
          useValue: { canShowAds: signal(false) },
        },
        { provide: AuthService, useValue: { userProfile: signal({ id: 1 }) } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: { id: opts.id ?? 'abc-123' } } },
        },
        { provide: MatDialog, useValue: { open: vi.fn() } },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: ToastrService, useValue: toastr },
        { provide: SubscriptionService, useValue: subscription },
        { provide: CAN_PURCHASE_PRO, useValue: opts.canPurchasePro ?? true },
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const startEditing = () => {
    component.onEditClick();
    fixture.detectChanges();
  };

  const el = (): HTMLElement => fixture.nativeElement;
  const thumbnails = () => el().querySelectorAll('li.thumbnail').length;
  const addButton = () => el().querySelector('.add-button');
  const limitMessage = () =>
    el().querySelector('.limit-message')?.textContent?.trim() ?? null;

  describe('the add control', () => {
    it('is replaced by the limit message once a Free project has 5 images', async () => {
      await create({ imageCount: 5 });
      startEditing();

      expect(thumbnails()).toBe(5);
      expect(addButton()).toBeNull();
      expect(limitMessage()).toBe('Maximum 5 images reached');
    });

    it('stays for a Pro project with 5 images, up to the Pro cap', async () => {
      await create({ imageCount: 5, isPro: true, maxImages: 20 });
      startEditing();

      expect(addButton()).not.toBeNull();
      expect(limitMessage()).toBeNull();
    });

    it('is replaced at 20 images for Pro', async () => {
      await create({ imageCount: 20, isPro: true, maxImages: 20 });
      startEditing();

      expect(addButton()).toBeNull();
      expect(limitMessage()).toBe('Maximum 20 images reached');
    });
  });

  describe('a project already over the cap', () => {
    it('still shows every image when viewing', async () => {
      await create({ imageCount: 12 });

      const carousel = el().querySelector('app-image-carousel');
      expect(carousel).not.toBeNull();
      expect(component.carouselImages().length).toBe(12);
    });

    it('lists every image when editing, without an add control', async () => {
      await create({ imageCount: 12 });
      startEditing();

      expect(thumbnails()).toBe(12);
      expect(el().querySelectorAll('.delete-btn').length).toBe(12);
      expect(addButton()).toBeNull();
      expect(limitMessage()).toBe('Maximum 5 images reached');
    });

    it('offers the add control again once deleted below the cap', async () => {
      await create({ imageCount: 7 });
      startEditing();

      for (let i = 0; i < 3; i++) {
        (el().querySelector('.delete-btn') as HTMLButtonElement).click();
        fixture.detectChanges();
      }

      expect(thumbnails()).toBe(4);
      expect(addButton()).not.toBeNull();
    });
  });

  describe('selecting files', () => {
    it('refuses a file at the cap with the upgrade prompt for Free', async () => {
      await create({ imageCount: 5 });
      startEditing();

      selectFiles([pngFile('a.png')]);
      fixture.detectChanges();

      expect(thumbnails()).toBe(5);
      expect(toastr.info).toHaveBeenCalledWith(
        'Free accounts allow 5 images per project. Upgrade to Pro for more.',
        'Image Limit Reached'
      );
    });

    it('leaves out the upgrade sentence where Pro cannot be bought', async () => {
      await create({ imageCount: 5, canPurchasePro: false });
      startEditing();

      selectFiles([pngFile('a.png')]);

      expect(toastr.info).toHaveBeenCalledWith(
        'Free accounts allow 5 images per project.',
        'Image Limit Reached'
      );
    });

    it('refuses a file at the cap with a plain warning for Pro', async () => {
      await create({ imageCount: 20, isPro: true, maxImages: 20 });
      startEditing();

      selectFiles([pngFile('a.png')]);

      expect(toastr.warning).toHaveBeenCalledWith(
        'Maximum 20 images allowed',
        'Limit Reached'
      );
      expect(toastr.info).not.toHaveBeenCalled();
    });

    it('stages several selected files at once', async () => {
      await create({ imageCount: 1 });
      startEditing();

      selectFiles([pngFile('a.png'), pngFile('b.png')]);
      fixture.detectChanges();

      expect(thumbnails()).toBe(3);
      expect(toastr.info).not.toHaveBeenCalled();
    });

    it('stages only the files that fit and says why the rest were left out', async () => {
      await create({ imageCount: 3 });
      startEditing();

      selectFiles([pngFile('a.png'), pngFile('b.png'), pngFile('c.png')]);
      fixture.detectChanges();

      expect(thumbnails()).toBe(5);
      expect(component.images().map((i) => i.file?.name)).toEqual([
        undefined,
        undefined,
        undefined,
        'a.png',
        'b.png',
      ]);
      expect(limitMessage()).toBe('Maximum 5 images reached');
      expect(toastr.info).toHaveBeenCalledWith(
        'Free accounts allow 5 images per project. Upgrade to Pro for more.',
        'Image Limit Reached'
      );
    });

    it('accepts more than one file in the picker', async () => {
      await create({ imageCount: 1 });
      startEditing();

      const input = el().querySelector(
        'input[type="file"]'
      ) as HTMLInputElement;
      expect(input.multiple).toBe(true);
    });
  });

  describe('saving', () => {
    it('deletes removed images before uploading new ones, so a full project can swap images', async () => {
      await create({ imageCount: 5 });
      startEditing();
      const calls: string[] = [];
      projectService.deleteImage.mockImplementation(() => {
        calls.push('delete');
        return of(void 0);
      });
      projectService.uploadImage.mockImplementation(() => {
        calls.push('upload');
        return of({ id: 500, isDefault: false, displayOrder: 5 });
      });

      component.onImageDeleted({ id: 104 });
      selectFiles([pngFile('a.png')]);
      component.onSave(formValue);
      await fixture.whenStable();

      expect(calls).toEqual(['delete', 'upload']);
    });

    it('keeps the images that fit when the API refuses one past its cap', async () => {
      await create({ imageCount: 2, isPro: true, maxImages: 20 });
      startEditing();
      projectService.uploadImage
        .mockReturnValueOnce(of({ id: 200, isDefault: false, displayOrder: 2 }))
        .mockReturnValueOnce(limitRefusal(3))
        .mockReturnValue(of({ id: 999, isDefault: false, displayOrder: 9 }));

      selectFiles([pngFile('a.png'), pngFile('b.png'), pngFile('c.png')]);
      component.onSave(formValue);
      await fixture.whenStable();
      fixture.detectChanges();

      // Stops at the refusal: every later upload would be refused too.
      expect(projectService.uploadImage).toHaveBeenCalledTimes(2);
      expect(projectService.reorderImages).toHaveBeenCalledWith(
        'abc-123',
        [100, 101, 200]
      );
      expect(component.isEditing()).toBe(false);
      expect(component.saveErrorMessage()).toBe('');
      expect(el().querySelector('[data-cy="project-save-error"]')).toBeNull();
      expect(toastr.warning).toHaveBeenCalledWith(
        'Maximum 3 images allowed',
        'Limit Reached'
      );
      // The plan the page thought it had was out of date.
      expect(subscription.loadSubscription).toHaveBeenCalled();
    });

    it('shows the Free upgrade prompt when the API refuses a Free upload', async () => {
      await create({ imageCount: 4 });
      startEditing();
      projectService.uploadImage.mockReturnValue(limitRefusal(5));

      selectFiles([pngFile('a.png')]);
      component.onSave(formValue);
      await fixture.whenStable();

      expect(component.isEditing()).toBe(false);
      expect(toastr.info).toHaveBeenCalledWith(
        'Free accounts allow 5 images per project. Upgrade to Pro for more.',
        'Image Limit Reached'
      );
    });

    it('still reports any other refused upload as a failed save', async () => {
      await create({ imageCount: 0 });
      startEditing();
      projectService.uploadImage.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: 'Image must be under 10MB.',
            })
        )
      );

      selectFiles([pngFile('a.png')]);
      component.onSave(formValue);
      await fixture.whenStable();

      expect(component.isEditing()).toBe(true);
      expect(component.saveErrorMessage()).toBe('Image must be under 10MB.');
    });

    it('retries a failed save without deleting or uploading anything twice', async () => {
      await create({ imageCount: 3 });
      startEditing();
      projectService.uploadImage
        .mockReturnValueOnce(of({ id: 300, isDefault: false, displayOrder: 2 }))
        .mockReturnValueOnce(
          throwError(() => new HttpErrorResponse({ status: 500 }))
        )
        .mockReturnValueOnce(
          of({ id: 301, isDefault: false, displayOrder: 3 })
        );

      component.onImageDeleted({ id: 102 });
      selectFiles([pngFile('a.png'), pngFile('b.png')]);
      component.onSave(formValue);
      await fixture.whenStable();

      expect(component.isEditing()).toBe(true);
      expect(component.saveErrorMessage()).not.toBe('');

      component.onSave(formValue);
      await fixture.whenStable();

      expect(projectService.deleteImage).toHaveBeenCalledTimes(1);
      expect(projectService.uploadImage).toHaveBeenCalledTimes(3);
      expect(
        vi.mocked(projectService.uploadImage).mock.calls.map((c) => c[1].name)
      ).toEqual(['a.png', 'b.png', 'b.png']);
      expect(projectService.reorderImages).toHaveBeenLastCalledWith(
        'abc-123',
        [100, 101, 300, 301]
      );
      expect(component.isEditing()).toBe(false);
    });

    it('creates the project with the images that fit when the API refuses the rest', async () => {
      await create({ id: 'new', isPro: true, maxImages: 20 });
      projectService.getProjectById.mockReturnValue(
        of({ ...mockProject, id: 'new-guid-123' })
      );
      projectService.uploadImage
        .mockReturnValueOnce(of({ id: 300, isDefault: true, displayOrder: 0 }))
        .mockReturnValueOnce(limitRefusal(1));
      const router = TestBed.inject(Router) as MockedObject<Router>;

      selectFiles([pngFile('a.png'), pngFile('b.png')]);
      component.onSave(formValue);
      await fixture.whenStable();

      expect(projectService.reorderImages).toHaveBeenCalledWith(
        'new-guid-123',
        [300]
      );
      expect(router.navigate).toHaveBeenCalledWith(
        ['/projects', 'new-guid-123'],
        { replaceUrl: true }
      );
      expect(toastr.warning).toHaveBeenCalledWith(
        'Maximum 1 images allowed',
        'Limit Reached'
      );
    });
  });
});

describe('ProjectDetailComponent — what it loads', () => {
  const thumbnailPath = (id: number) =>
    `/api/Projects/abc-123/images/${id}/thumbnail`;

  let fixture: ComponentFixture<ProjectDetailComponent>;
  let component: ProjectDetailComponent;
  let http: HttpTestingController;
  let project$: Subject<ProjectDetailDto>;
  let prints$: Subject<{ items: PrintSummary[] }>;
  let getPrintSummaries: Mock;

  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const withImages = (count: number, thumbnails = true): ProjectDetailDto => ({
    ...mockProject,
    images: Array.from({ length: count }, (_, i) => ({
      id: 100 + i,
      isDefault: i === 0,
      displayOrder: i,
      ...(thumbnails ? { thumbnailUrl: thumbnailPath(100 + i) } : {}),
    })),
  });

  /** Ids of the full-size images asked for and not yet answered. */
  const fullSizeRequests = () =>
    http
      .match((r) => /\/images\/\d+$/.test(r.url))
      .map((req) => ({
        id: Number(req.request.url.split('/').pop()),
        req,
      }));

  const print = (title: string) =>
    ({
      id: 1,
      title,
      printer: { id: 1, make: 'Prusa', model: 'MK4', name: '' },
      filamentUsage: [],
    }) as unknown as PrintSummary;

  beforeEach(async () => {
    project$ = new Subject();
    prints$ = new Subject();
    getPrintSummaries = vi.fn().mockReturnValue(of({ items: [print('old')] }));

    await TestBed.configureTestingModule({
      imports: [ProjectDetailComponent, NoopAnimationsModule],
      providers: [
        {
          provide: ProjectService,
          useValue: {
            getProjectById: vi.fn().mockReturnValue(project$),
            getProjectPrints: vi.fn().mockReturnValue(prints$),
          },
        },
        { provide: PrintService, useValue: { getPrintSummaries } },
        {
          provide: AdEligibilityService,
          useValue: { canShowAds: signal(false) },
        },
        { provide: AuthService, useValue: { userProfile: signal({ id: 1 }) } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: { id: 'abc-123' } } },
        },
        { provide: MatDialog, useValue: { open: vi.fn() } },
        { provide: ToastrService, useValue: toastrStub() },
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProjectDetailComponent);
    component = fixture.componentInstance;
    await settle();
  });

  it('asks for the prints without waiting for the project', async () => {
    expect(
      TestBed.inject(ProjectService).getProjectPrints
    ).toHaveBeenCalledExactlyOnceWith('abc-123');

    prints$.next({ items: [print('new')] });
    project$.next(withImages(0));
    await settle();

    expect(component.prints().map((p) => p.title)).toEqual(['new']);
    expect(getPrintSummaries).not.toHaveBeenCalled();
  });

  it('falls back to the print summary, with the owner, on an older API', async () => {
    prints$.error(new HttpErrorResponse({ status: 404 }));
    await settle();
    expect(getPrintSummaries).not.toHaveBeenCalled();

    project$.next(withImages(0));
    await settle();

    expect(getPrintSummaries).toHaveBeenCalledTimes(1);
    expect(getPrintSummaries.mock.lastCall!.slice(-2)).toEqual([1, 'abc-123']);
    expect(component.prints().map((p) => p.title)).toEqual(['old']);
  });

  it('loads the selected image full size, then the next one, and no others', async () => {
    project$.next(withImages(4));
    await settle();

    const first = fullSizeRequests();
    expect(first.map((r) => r.id)).toEqual([100]);
    // The strip's four slots and the carousel's preview are thumbnails.
    expect(
      new Set(
        http
          .match((r) => r.url.endsWith('/thumbnail'))
          .map((r) => r.request.url)
      )
    ).toEqual(
      new Set(
        [100, 101, 102, 103].map(
          (id) => `${environment.printLogApiUrl}${thumbnailPath(id)}`
        )
      )
    );

    first[0].req.flush(new Blob(['a']));
    await settle();
    const second = fullSizeRequests();
    expect(second.map((r) => r.id)).toEqual([101]);

    second[0].req.flush(new Blob(['b']));
    await settle();
    expect(fullSizeRequests()).toEqual([]);
  });

  it('loads an image when it is chosen, and does not load it twice', async () => {
    project$.next(withImages(4));
    await settle();
    fullSizeRequests().forEach((r) => r.req.flush(new Blob(['a'])));
    await settle();
    fullSizeRequests().forEach((r) => r.req.flush(new Blob(['b'])));

    component.onImageSelected({ id: 103 });
    await settle();
    const chosen = fullSizeRequests();
    expect(chosen.map((r) => r.id)).toEqual([103]);
    chosen[0].req.flush(new Blob(['d']));
    await settle();
    const shown = () =>
      (
        fixture.nativeElement.querySelector(
          '.carousel-image'
        ) as HTMLImageElement
      ).src;
    expect(shown()).toMatch(/^blob:/);

    component.onImageSelected({ id: 100 });
    await settle();
    expect(shown()).toMatch(/^blob:/);
    expect(fullSizeRequests()).toEqual([]);
  });

  it('shows full-size images loaded after editing began', async () => {
    project$.next(withImages(2));
    await settle();
    component.onEditClick();
    await settle();

    const pending = fullSizeRequests();
    expect(pending.map((r) => r.id)).toEqual([100]);
    http.match((r) => r.url.endsWith('/thumbnail'));
    pending[0].req.flush(new Blob(['a']));
    await settle();

    expect(
      (
        fixture.nativeElement.querySelector(
          '.carousel-image'
        ) as HTMLImageElement
      ).src
    ).toMatch(/^blob:/);
  });

  it('keeps the page up when an image fails, and tries again when it is chosen', async () => {
    project$.next(withImages(2));
    await settle();
    fullSizeRequests()[0].req.error(new ProgressEvent('error'));
    await settle();
    expect(fullSizeRequests()).toEqual([]);

    component.onImageSelected({ id: 101 });
    await settle();
    expect(fullSizeRequests().map((r) => r.id)).toEqual([101]);
    component.onImageSelected({ id: 100 });
    await settle();
    expect(fullSizeRequests().map((r) => r.id)).toEqual([100]);
  });

  it('still fills the strip from full images when the API sends no thumbnails', async () => {
    project$.next(withImages(3, false));
    await settle();

    expect(new Set(fullSizeRequests().map((r) => r.id))).toEqual(
      new Set([100, 101, 102])
    );
  });
});
