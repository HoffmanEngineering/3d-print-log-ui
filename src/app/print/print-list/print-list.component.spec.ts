import type { MockInstance, MockedObject } from 'vitest';
import { MediaMatcher } from '@angular/cdk/layout';
import {
  Component,
  NO_ERRORS_SCHEMA,
  output,
  ChangeDetectionStrategy,
} from '@angular/core';
import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { By, Title } from '@angular/platform-browser';
import {
  ActivatedRoute,
  Navigation,
  ParamMap,
  Params,
  Router,
  convertToParamMap,
} from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import {
  FilamentDetail,
  FilamentService,
  FilamentSummary,
} from 'src/app/core/services/filament.service';
import { LoggingService } from 'src/app/core/services/logging.service';
import {
  PrintFilamentSourceMeasurement,
  PrintService,
  PrintStatus,
  PrintSummary,
  PrintSummarySortColumn,
} from 'src/app/core/services/print.service';
import {
  resinPrintSummary,
  resinUsageRow,
  unlinkedResinUsageRow,
} from 'src/app/print/testing/resin-print-fixtures';
import { UserSettingService } from 'src/app/core/services/user-setting.service';
import { PagedList } from 'src/app/core/types/paging';
import { SortDirection } from 'src/app/core/types/sort-request';
import { DurationPipe } from 'src/app/shared/pipes/duration.pipe';
import { LocaleDatePipe } from 'src/app/shared/pipes/locale-date.pipe';
import { PrinterService } from 'src/app/core/services/printer.service';

import {
  DEFERRED_SKELETON_DELAY_MS,
  DEFERRED_SKELETON_MIN_VISIBLE_MS,
} from 'src/app/shared/skeleton/deferred-skeleton';
import {
  PrintListComponent,
  resetAddPrinterToastShown,
} from './print-list.component';
import { PRINT_LIST_VIEW_MODE_KEY } from '../resolvers/print-list.resolver';
import { ProjectService } from 'src/app/core/services/project.service';
import { PrintListHintSlotComponent } from './print-list-hint-slot/print-list-hint-slot.component';
import { PrintEmptyStateComponent } from './print-empty-state/print-empty-state.component';

@Component({
  selector: 'app-print-list-hint-slot',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
class StubHintSlotComponent {
  readonly checklistActive = output<boolean>();
  readonly printerAdded = output<void>();
}

/** The printer lookup the list makes: one row, and only the total matters. */
const printerCount = (totalCount: number) =>
  of({ items: [], paging: { totalCount } } as never);

describe('PrintListComponent', () => {
  let component: PrintListComponent;
  let fixture: ComponentFixture<PrintListComponent>;
  let mockPrintService: MockedObject<PrintService>;

  /**
   * The list renders either the table or the card view, never both, so the
   * width has to be stated rather than inherited from whatever size the test
   * iframe happens to be. Only the handset query is faked; the other media
   * queries the component asks about still go to the real browser.
   */
  const HANDSET_QUERY = '(max-width: 959.98px)';
  let isHandsetViewport: boolean;
  let handsetListeners: Array<(event: MediaQueryListEvent) => void>;

  /** Simulates a resize across the breakpoint after the component is built. */
  const setHandsetViewport = (matches: boolean) => {
    isHandsetViewport = matches;
    handsetListeners.forEach((listener) =>
      listener({ matches } as MediaQueryListEvent)
    );
  };

  beforeEach(async () => {
    isHandsetViewport = false;
    handsetListeners = [];

    const mockMediaMatcher: MediaMatcher = {
      matchMedia: (query: string) => {
        if (query !== HANDSET_QUERY) {
          return window.matchMedia(query);
        }

        return {
          media: query,
          get matches() {
            return isHandsetViewport;
          },
          addEventListener: (
            _: string,
            listener: (event: MediaQueryListEvent) => void
          ) => handsetListeners.push(listener),
          removeEventListener: (
            _: string,
            listener: (event: MediaQueryListEvent) => void
          ) => {
            handsetListeners = handsetListeners.filter((l) => l !== listener);
          },
        } as unknown as MediaQueryList;
      },
    } as MediaMatcher;

    const mockLogger = {
      logException: vi.fn().mockName('LoggingService.logException'),
      logEvent: vi.fn().mockName('LoggingService.logEvent'),
    };

    const mockPrinterService = {
      getCurrentUserPrinterSummaries: vi
        .fn()
        .mockName('PrinterService.getCurrentUserPrinterSummaries'),
    };
    mockPrinterService.getCurrentUserPrinterSummaries.mockReturnValue(
      printerCount(1)
    );

    const mockPrintPagedResult: PagedList<PrintSummary> = {
      items: [],
      paging: {
        currentPage: 1,
        pageSize: 10,
        totalCount: 0,
        totalPages: 1,
      },
    };

    const mockActivatedRoute = {
      data: of({
        printList: mockPrintPagedResult,
        printers: [],
        filaments: [],
      }),
      queryParamMap: of(convertToParamMap({})),
      snapshot: {},
    };

    const mockTitleService = {
      setTitle: vi.fn().mockName('Title.setTitle'),
    };

    const mockToastrService = {
      success: vi.fn().mockName('ToastrService.success'),
      error: vi.fn().mockName('ToastrService.error'),
      info: vi.fn().mockName('ToastrService.info'),
      remove: vi.fn().mockName('ToastrService.remove'),
    };

    mockPrintService = {
      deletePrint: vi.fn().mockName('PrintService.deletePrint'),
      getPrintSummaries: vi.fn().mockName('PrintService.getPrintSummaries'),
      updatePrintStatus: vi.fn().mockName('PrintService.updatePrintStatus'),
    } as unknown as MockedObject<PrintService>;
    mockPrintService.getPrintSummaries.mockReturnValue(
      of(mockPrintPagedResult)
    );

    const mockUserSettingService = {
      getCurrentUsersSettingByType: vi
        .fn()
        .mockName('UserSettingService.getCurrentUsersSettingByType'),
    };
    mockUserSettingService.getCurrentUsersSettingByType.mockReturnValue(
      Promise.resolve(null)
    );

    await TestBed.configureTestingModule({
      imports: [
        DurationPipe,
        LocaleDatePipe,
        RouterTestingModule,
        MatCheckboxModule,
        MatDialogModule,
        MatMenuModule,
        MatSortModule,
        MatTableModule,
        PrintEmptyStateComponent,
        PrintListComponent,
      ],
      providers: [
        { provide: LoggingService, useValue: mockLogger },
        { provide: MediaMatcher, useValue: mockMediaMatcher },
        { provide: PrinterService, useValue: mockPrinterService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: Title, useValue: mockTitleService },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: PrintService, useValue: mockPrintService },
        { provide: UserSettingService, useValue: mockUserSettingService },
        {
          provide: FilamentService,
          useValue: {
            getFilamentDetail: vi
              .fn()
              .mockName('FilamentService.getFilamentDetail'),
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(PrintListComponent, {
        remove: { imports: [PrintListHintSlotComponent] },
        add: { imports: [StubHintSlotComponent] },
      })
      .compileComponents();
  });

  beforeEach(() => {
    // The saved table layout outlives a spec otherwise, so a test that picks
    // its own columns would decide what every later test renders.
    localStorage.removeItem('print_table_displayed_columns');
    // The toast shows at most once per page load, so each spec starts a fresh "session".
    resetAddPrinterToastShown();

    fixture = TestBed.createComponent(PrintListComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  /**
   * The table and the card list are two renderings of the same rows, and only
   * the one that fits gets built. Hiding the other with CSS after the fact used
   * to flash it on screen whenever this subtree was rebuilt - switching back
   * from Grouped by Project - and paid to lay out a tree nobody sees.
   */
  describe('table and card view', () => {
    const table = () => fixture.debugElement.query(By.css('table'));
    const cardView = () =>
      fixture.debugElement.query(By.css('.mobile-card-view'));

    it('renders only the table above the handset breakpoint', () => {
      fixture.detectChanges();

      expect(table()).toBeTruthy();
      expect(cardView()).toBeFalsy();
    });

    it('renders only the card view below the handset breakpoint', () => {
      isHandsetViewport = true;
      fixture = TestBed.createComponent(PrintListComponent);
      component = fixture.componentInstance;

      fixture.detectChanges();

      expect(cardView()).toBeTruthy();
      expect(table()).toBeFalsy();
    });

    it('swaps the two when the viewport crosses the breakpoint', () => {
      fixture.detectChanges();

      setHandsetViewport(true);
      fixture.detectChanges();

      expect(cardView()).toBeTruthy();
      expect(table()).toBeFalsy();

      setHandsetViewport(false);
      fixture.detectChanges();

      expect(table()).toBeTruthy();
      expect(cardView()).toBeFalsy();
    });

    it('stops listening for width changes once destroyed', () => {
      fixture.detectChanges();

      fixture.destroy();

      expect(handsetListeners.length).toBe(0);
    });
  });

  /**
   * Start Date, Start Time and Start Date/Time all sort by the same column, and
   * MatSort throws when two headers register the same id. That throw lands while
   * the header row is initializing and takes the pass that fills the data cells
   * with it, so the table renders a page of blank rows.
   */
  it('renders row data when two displayed columns sort by the same column', () => {
    const print = {
      id: 7,
      title: 'Benchy',
      status: PrintStatus.Success,
      startDate: new Date('2021-05-27'),
      printer: { id: 1, name: 'Printer Name', make: 'Test', model: 'Test' },
      filamentUsage: [],
      commentCount: 0,
      sumActualFilamentWeightMg: 0,
      sumEstimatedFilamentWeightMg: 0,
      totalFilamentWeightMg: 0,
    } as unknown as PrintSummary;

    TestBed.inject(ActivatedRoute).data = of({
      printList: {
        items: [print],
        paging: { currentPage: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
      } as PagedList<PrintSummary>,
      printers: [],
      filaments: [],
    });
    // Through storage, because ngOnInit reads the saved layout back over
    // anything set on the instance.
    localStorage.setItem(
      'print_table_displayed_columns',
      JSON.stringify(['title', 'start-date', 'start-date-time', 'more'])
    );

    fixture.detectChanges();

    const row = fixture.debugElement.query(By.css('tr[mat-row]'))
      .nativeElement as HTMLElement;
    expect(row.textContent).toContain('Benchy');
  });

  // printlog-bridge#97: the server's gram total converts a resin print's mL through the bottle's
  // density (and is 0 with no bottle), so the Total Material cell shows the rows' mL instead.
  it('totals a resin print in mL in the Total Material column', () => {
    TestBed.inject(ActivatedRoute).data = of({
      printList: {
        items: [resinPrintSummary([resinUsageRow(), unlinkedResinUsageRow()])],
        paging: { currentPage: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
      } as PagedList<PrintSummary>,
      printers: [],
      filaments: [],
    });
    localStorage.setItem(
      'print_table_displayed_columns',
      JSON.stringify(['title', 'totalFilamentUsage', 'more'])
    );

    fixture.detectChanges();

    const cell = fixture.debugElement.query(
      By.css('td.mat-column-totalFilamentUsage')
    ).nativeElement as HTMLElement;
    expect(cell.textContent.trim()).toBe('85.0 mL*');
  });

  it('keeps the gram total for a filament print', () => {
    TestBed.inject(ActivatedRoute).data = of({
      printList: {
        items: [
          resinPrintSummary(
            [
              {
                id: 'pla',
                filament: null,
                amountMg: 12000,
                source: PrintFilamentSourceMeasurement.Weight,
                estimatedSource: PrintFilamentSourceMeasurement.Weight,
              },
            ],
            { totalFilamentWeightMg: 12000 }
          ),
        ],
        paging: { currentPage: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
      } as PagedList<PrintSummary>,
      printers: [],
      filaments: [],
    });
    localStorage.setItem(
      'print_table_displayed_columns',
      JSON.stringify(['title', 'totalFilamentUsage', 'more'])
    );

    fixture.detectChanges();

    const cell = fixture.debugElement.query(
      By.css('td.mat-column-totalFilamentUsage')
    ).nativeElement as HTMLElement;
    expect(cell.textContent.trim()).toBe('12');
  });

  it('sorts by start date whichever of its three columns is clicked', () => {
    fixture.detectChanges();

    Object.values(component.startDateSortHeaderIds).forEach((headerId) => {
      component.sortColumn = PrintSummarySortColumn.Title;

      component.sortData({ active: headerId, direction: 'asc' });

      expect(component.sortColumn as PrintSummarySortColumn, headerId).toBe(
        PrintSummarySortColumn.StartDate
      );
    });
  });

  it('should show the first-run empty state when there are no prints and no filters', () => {
    // Act
    fixture.detectChanges();

    // Assert
    const emptyState = fixture.debugElement.query(
      By.directive(PrintEmptyStateComponent)
    );
    expect(emptyState).toBeTruthy();

    const heading = emptyState.query(By.css('.empty-state__heading'))
      .nativeElement as HTMLElement;
    expect(heading.textContent.trim()).toEqual('Log your first print');

    expect(
      emptyState.query(By.css('[data-cy="empty-state-add-print"]'))
    ).toBeTruthy();
    expect(
      emptyState.query(By.css('[data-cy="empty-state-import-gcode"]'))
    ).toBeTruthy();
    expect(
      emptyState.query(By.css('[data-cy="empty-state-clear-filters"]'))
    ).toBeFalsy();
  });

  it('should show the filtered empty state and mention the active filter count', () => {
    // Arrange - ngOnInit resets the status filter, so apply filters after it runs
    fixture.detectChanges();
    component.filterByStatus.set(PrintStatus.Success);
    component.filterByPrinterIds.set([7]);
    component.searchText = 'benchy';

    // Act
    fixture.detectChanges();

    // Assert
    const emptyState = fixture.debugElement.query(
      By.directive(PrintEmptyStateComponent)
    );
    const heading = emptyState.query(By.css('.empty-state__heading'))
      .nativeElement as HTMLElement;
    const message = emptyState.query(By.css('.empty-state__message'))
      .nativeElement as HTMLElement;

    expect(heading.textContent.trim()).toEqual('No prints match your filters');
    expect(message.textContent).toContain('2 active filters');
    expect(message.textContent).toContain('a search for "benchy"');
    expect(
      emptyState.query(By.css('[data-cy="empty-state-add-print"]'))
    ).toBeFalsy();
  });

  it('should clear every filter when the empty state clear filters button is used', () => {
    // Arrange - ngOnInit resets the status filter, so apply filters after it runs
    fixture.detectChanges();
    component.filterByStatus.set(PrintStatus.Success);
    component.searchText = 'benchy';
    fixture.detectChanges();

    const clearButton = fixture.debugElement.query(
      By.css('[data-cy="empty-state-clear-filters"]')
    ).nativeElement as HTMLButtonElement;

    // Act
    clearButton.click();
    fixture.detectChanges();

    // Assert
    expect(component.searchText).toEqual('');
    expect(component.activeFilterCount()).toEqual(0);
  });

  it('should open the hidden g-code picker from the empty state import button', () => {
    // Arrange
    fixture.detectChanges();

    const fileInput = fixture.debugElement.query(By.css('input[type="file"]'))
      .nativeElement as HTMLInputElement;
    const clickSpy = vi.spyOn(fileInput, 'click').mockReturnValue(undefined);

    // Act
    const importButton = fixture.debugElement.query(
      By.css('[data-cy="empty-state-import-gcode"]')
    ).nativeElement as HTMLButtonElement;
    importButton.click();

    // Assert
    expect(clickSpy).toHaveBeenCalled();
  });

  it('should display a page worth of prints when passed in from the route resolver', () => {
    // Arrange
    const mockActivatedRoute = TestBed.inject(ActivatedRoute);
    const mockPrintPagedResult: PagedList<PrintSummary> = {
      items: [
        {
          id: 1,
          commentCount: 0,
          createdByUserId: 1,
          defaultPrintImageId: null,
          estimatedPrintTimeInSeconds: 1234,
          printTimeInSeconds: 1234,
          printer: {
            id: 1,
            isActive: true,
            make: 'Test',
            model: 'Test',
            name: 'Printer Name',
            category: {
              description: '',
              materialCategory: {
                description: 'true',
                hasDiameter: true,
                name: 'test',
                nickname: 'test',
                showBedTemperature: true,
                showInertGas: false,
                showMaterialRefreshRatio: false,
                showMeltingTemperature: false,
                showNozzleTemperature: false,
                showRecommendedInitialLayerTimeInSeconds: false,
                showRecommendedLayerTimeInSeconds: false,
              },
              name: 'test',
              nickname: 'test',
              showBeamDiameter: false,
              showBedSize: false,
              showFilamentDiameter: true,
              showHasHeatedBed: true,
              showHasHeatedChamber: true,
              showNozzleDiameter: true,
              showScreenResolution: false,
            },
          },
          status: PrintStatus.Success,
          title: 'Test Print',
          startDate: new Date('2021-05-27'),
          filamentUsage: [],
          sumActualFilamentWeightMg: 0,
          sumEstimatedFilamentWeightMg: 0,
          totalFilamentWeightMg: 0,
        },
      ],
      paging: {
        currentPage: 1,
        pageSize: 10,
        totalCount: 1,
        totalPages: 1,
      },
    };

    (mockActivatedRoute.data = of({
      printList: mockPrintPagedResult,
      printers: [],
      filaments: [],
    })),
      // Act
      fixture.detectChanges();

    // Assert
    const table = fixture.debugElement.queryAll(By.css('table > tbody tr'));
    expect(table.length).toEqual(mockPrintPagedResult.items.length);
  });

  /** Puts the component in the "user owns no printers" state. */
  const withNoPrinters = () => {
    const mockPrinterService = TestBed.inject(
      PrinterService
    ) as MockedObject<PrinterService>;
    mockPrinterService.getCurrentUserPrinterSummaries.mockReturnValue(
      printerCount(0)
    );

    const mockToastrService = TestBed.inject(
      ToastrService
    ) as MockedObject<ToastrService>;
    mockToastrService.info.mockReturnValue({
      onTap: of(),
      message: '',
      onAction: of(),
      title: '',
      toastId: 1,
      toastRef: {} as any,
      onHidden: of(),
      onShown: of(),
      portal: {} as any,
    });

    return mockToastrService;
  };

  /** Overrides the resolver payload so the list reports existing prints. */
  const withExistingPrints = (totalCount: number) => {
    const mockActivatedRoute = TestBed.inject(ActivatedRoute);
    mockActivatedRoute.data = of({
      printList: {
        items: [],
        paging: { currentPage: 1, pageSize: 10, totalCount, totalPages: 1 },
      },
      printers: [],
      filaments: [],
    });
  };

  it('should display a "No Active Printers" toast when the user has prints but no printer', () => {
    // Arrange - no empty state renders here, so the toast is the only guidance
    const mockToastrService = withNoPrinters();
    withExistingPrints(3);

    // Act
    fixture.detectChanges();

    // Assert
    expect(mockToastrService.info).toHaveBeenCalledWith(
      'Click here to add a new 3D Printer before logging prints.',
      'No Active Printers',
      expect.any(Object)
    );
    expect(component.printerRedirectToast).not.toBeNull();
  });

  it('should suppress the toast when the empty state already says to add a printer', () => {
    // Arrange - zero prints and zero printers
    const mockToastrService = withNoPrinters();

    // Act
    fixture.detectChanges();

    // Assert
    expect(component.printerRedirectToast).toBeNull();
    expect(mockToastrService.remove).not.toHaveBeenCalledWith(
      expect.anything()
    );

    const emptyState = fixture.debugElement.query(
      By.directive(PrintEmptyStateComponent)
    );
    const heading = emptyState.query(By.css('.empty-state__heading'))
      .nativeElement as HTMLElement;
    expect(heading.textContent.trim()).toEqual('Add a printer to get started');
  });

  describe('switching back from the grouped view', () => {
    // The setter persists the choice, and _viewMode initializes from storage —
    // so without this every later spec builds the component in grouped mode and
    // finds no table.
    afterEach(() => {
      localStorage.removeItem('print_list_view_mode');
    });

    // updateFilter() skips the flat fetch while grouped is selected, so the
    // rows on hand are whatever the last list-view load produced. A filter
    // changed in grouped mode leaves them stale, and nothing else refetches.
    it('refetches the flat page so the current filters are applied', async () => {
      fixture.detectChanges();
      component.viewMode = 'grouped';
      mockPrintService.getPrintSummaries.mockClear();

      component.viewMode = 'list';
      // The setter does not hand back updateFilter's promise, so let the real
      // router navigation settle on its own before asserting.
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockPrintService.getPrintSummaries).toHaveBeenCalled();
    });

    it('does not fetch the flat page when switching INTO the grouped view', async () => {
      fixture.detectChanges();
      mockPrintService.getPrintSummaries.mockClear();

      component.viewMode = 'grouped';
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockPrintService.getPrintSummaries).not.toHaveBeenCalled();
    });

    // The grouped view has its own feed and its own indicator; the flat page is
    // not fetched, so nothing must be left holding the list's busy state up.
    it('leaves no busy affordance running after a search in grouped mode', async () => {
      fixture.detectChanges();
      component.viewMode = 'grouped';

      await component.updateFilter();
      await new Promise((resolve) =>
        setTimeout(
          resolve,
          DEFERRED_SKELETON_DELAY_MS + DEFERRED_SKELETON_MIN_VISIBLE_MS + 60
        )
      );

      expect(component.isBusy()).toBe(false);
      expect(component.isLoading()).toBe(false);
    });
  });

  /** The resolver answers null here: see printListResolver. */
  describe('opened grouped by project, with no flat page loaded', () => {
    const openGrouped = (groupedTotal: number) => {
      localStorage.setItem(PRINT_LIST_VIEW_MODE_KEY, 'grouped');
      TestBed.inject(ActivatedRoute).data = of({
        printList: null,
        printers: [],
        filaments: [],
      });
      vi.spyOn(
        TestBed.inject(ProjectService),
        'getGroupedFeed'
      ).mockReturnValue(
        of({
          items: [],
          paging: {
            currentPage: 1,
            pageSize: 10,
            totalCount: groupedTotal,
            totalPages: 1,
          },
        })
      );
      fixture = TestBed.createComponent(PrintListComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };

    afterEach(() => localStorage.removeItem(PRINT_LIST_VIEW_MODE_KEY));

    it('fetches the flat page when switched to it, and shows its rows', async () => {
      openGrouped(3);
      expect(mockPrintService.getPrintSummaries).not.toHaveBeenCalled();
      mockPrintService.getPrintSummaries.mockReturnValue(
        of({
          items: [],
          paging: {
            currentPage: 1,
            pageSize: 10,
            totalCount: 7,
            totalPages: 1,
          },
        })
      );

      component.viewMode = 'list';
      await vi.waitFor(() => expect(component.totalCount()).toBe(7));

      expect(mockPrintService.getPrintSummaries).toHaveBeenCalledTimes(1);
      expect(component.isLoading()).toBe(false);
    });

    it('still prompts for a printer when the user has prints but no printer', () => {
      const mockToastrService = withNoPrinters();

      openGrouped(3);

      expect(mockToastrService.info).toHaveBeenCalledTimes(1);
    });

    it('leaves the prompt to the empty state when there are no prints either', () => {
      const mockToastrService = withNoPrinters();

      openGrouped(0);

      expect(mockToastrService.info).not.toHaveBeenCalled();
    });
  });

  it('should keep the toast when a filter empties the list for a user with no printer', async () => {
    // Arrange - the empty state shows filter guidance, not printer guidance
    withNoPrinters();
    fixture.detectChanges();
    expect(component.printerRedirectToast).toBeNull();

    // Act - assert on component state only; re-running change detection here
    // would trip NG0100 because searchText is bound with two-way ngModel.
    component.searchText = 'benchy';
    await component.updateFilter();

    // Assert
    expect(component.printerRedirectToast).not.toBeNull();
  });

  it('should fall back to the add print state when the printer lookup fails', () => {
    // Arrange
    const mockPrinterService = TestBed.inject(
      PrinterService
    ) as MockedObject<PrinterService>;
    mockPrinterService.getCurrentUserPrinterSummaries.mockReturnValue(
      throwError(() => new Error('printer lookup failed'))
    );

    // Act
    fixture.detectChanges();

    // Assert - a failed lookup must not leave the page blank
    expect(component.hasPrinters()).toBe(true);
    expect(
      fixture.debugElement.query(By.css('[data-cy="empty-state-add-print"]'))
    ).toBeTruthy();
  });

  it('should suppress the toast when the search text is only whitespace', async () => {
    // Arrange - the empty state still shows printer guidance for blank search
    withNoPrinters();
    fixture.detectChanges();

    // Act
    component.searchText = '   ';
    await component.updateFilter();

    // Assert
    expect(component.printerRedirectToast).toBeNull();
  });

  it('should show the add printer empty state instead of the add print CTA', () => {
    // Arrange
    withNoPrinters();

    // Act
    fixture.detectChanges();

    // Assert
    expect(
      fixture.debugElement.query(By.css('[data-cy="empty-state-add-printer"]'))
    ).toBeTruthy();
    expect(
      fixture.debugElement.query(By.css('[data-cy="empty-state-add-print"]'))
    ).toBeFalsy();
    expect(
      fixture.debugElement.query(By.css('[data-cy="empty-state-import-gcode"]'))
    ).toBeFalsy();
  });

  it('should keep the filter panel open when resetFilters is called', () => {
    // Arrange
    fixture.detectChanges();
    component.isFilterPanelOpen.set(true);

    // Act
    component.resetFilters();

    // Assert
    expect(component.isFilterPanelOpen()).toBe(true);
  });

  it('should redirect to printers/new when the Printer Redirect toast is tapped.', () => {
    // Arrange
    const router = TestBed.inject(Router);
    const routerSpy = vi.spyOn(router, 'navigate').mockReturnValue(undefined);

    const mockPrinterService = TestBed.inject(
      PrinterService
    ) as MockedObject<PrinterService>;
    mockPrinterService.getCurrentUserPrinterSummaries.mockReturnValue(
      printerCount(0)
    );

    const mockToastrService = TestBed.inject(
      ToastrService
    ) as MockedObject<ToastrService>;
    mockToastrService.info.mockReturnValue({
      onTap: of(true),
    } as any);

    // The toast only renders when no empty state gives the same guidance.
    withExistingPrints(3);

    // Act
    fixture.detectChanges();

    // Assert
    expect(routerSpy).toHaveBeenCalledWith(['printers', 'new'], {
      queryParams: { returnUrl: '/prints' },
    });
  });

  it('should look up printers with a one-row page', () => {
    const mockPrinterService = TestBed.inject(
      PrinterService
    ) as MockedObject<PrinterService>;

    fixture.detectChanges();

    expect(
      mockPrinterService.getCurrentUserPrinterSummaries
    ).toHaveBeenCalledWith(1, 1, '', false);
  });

  describe('while onboarding is active', () => {
    const hintSlot = () =>
      fixture.debugElement.query(By.directive(StubHintSlotComponent))
        .componentInstance as StubHintSlotComponent;

    it('does not show the toast while the checklist is active', () => {
      const mockToastrService = withNoPrinters();
      withExistingPrints(3);
      // The slot answers before the printer lookup lands.
      const lookup = new Subject<never>();
      (
        TestBed.inject(PrinterService) as MockedObject<PrinterService>
      ).getCurrentUserPrinterSummaries.mockReturnValue(lookup);
      fixture.detectChanges();

      hintSlot().checklistActive.emit(true);
      lookup.next({ items: [], paging: { totalCount: 0 } } as never);

      expect(component.onboardingActive()).toBe(true);
      expect(mockToastrService.info).not.toHaveBeenCalled();
      expect(component.printerRedirectToast).toBeNull();
    });

    it('dismisses a toast already showing when the checklist becomes active', () => {
      const mockToastrService = withNoPrinters();
      withExistingPrints(3);
      fixture.detectChanges();
      expect(component.printerRedirectToast).not.toBeNull();

      hintSlot().checklistActive.emit(true);

      expect(mockToastrService.remove).toHaveBeenCalledWith(1);
      expect(component.printerRedirectToast).toBeNull();
    });

    it('swaps the add-printer empty state for the first-print one after a quick add', () => {
      withNoPrinters();
      fixture.detectChanges();
      hintSlot().checklistActive.emit(true);
      fixture.detectChanges();
      expect(
        fixture.debugElement.query(
          By.css('[data-cy="empty-state-add-printer"]')
        )
      ).toBeTruthy();

      hintSlot().printerAdded.emit();
      fixture.detectChanges();

      expect(component.hasPrinters()).toBe(true);
      expect(
        fixture.debugElement.query(
          By.css('[data-cy="empty-state-add-printer"]')
        )
      ).toBeNull();
      expect(
        fixture.debugElement.query(By.css('[data-cy="empty-state-add-print"]'))
      ).toBeTruthy();
    });

    it('shows the toast when the slot reports the checklist inactive', () => {
      const mockToastrService = withNoPrinters();
      withExistingPrints(3);
      fixture.detectChanges();

      hintSlot().checklistActive.emit(false);

      expect(mockToastrService.info).toHaveBeenCalledTimes(1);
    });
  });

  it('shows the toast at most once per session', async () => {
    const mockToastrService = withNoPrinters();
    withExistingPrints(3);
    fixture.detectChanges();
    expect(mockToastrService.info).toHaveBeenCalledTimes(1);

    // A second visit to /prints in the same page load.
    fixture.destroy();
    const second = TestBed.createComponent(PrintListComponent);
    second.detectChanges();

    expect(mockToastrService.info).toHaveBeenCalledTimes(1);
    expect(second.componentInstance.printerRedirectToast).toBeNull();
  });

  describe('bulk selection', () => {
    const selectablePrint = {
      id: 7,
      title: 'Benchy',
      status: PrintStatus.Success,
      startDate: new Date('2021-05-27'),
      printer: { id: 1, name: 'Printer Name', make: 'Test', model: 'Test' },
      filamentUsage: [],
      commentCount: 0,
      sumActualFilamentWeightMg: 0,
      sumEstimatedFilamentWeightMg: 0,
      totalFilamentWeightMg: 0,
    } as unknown as PrintSummary;

    it('should always render the select column first, ahead of the configured columns', () => {
      fixture.detectChanges();
      component.displayedColumns.set(['title', 'status', 'more']);

      expect(component.tableColumns).toEqual([
        'select',
        'title',
        'status',
        'more',
      ]);
    });

    it('should keep the selection when the result set changes', () => {
      fixture.detectChanges();
      vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(
        Promise.resolve(true)
      );
      component.bulkActions.toggleSelection(selectablePrint);

      // Paging, searching, filtering and sorting all funnel through here. The
      // selection outlives them, so a batch can span more than one page.
      component.updateFilter();

      expect(component.bulkActions.isSelected(selectablePrint.id)).toBe(true);
    });

    it('should keep the selection when refreshing after a bulk action', () => {
      fixture.detectChanges();
      vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(
        Promise.resolve(true)
      );
      component.bulkActions.toggleSelection(selectablePrint);

      component.onBulkActionCompleted();

      expect(component.bulkActions.isSelected(selectablePrint.id)).toBe(true);
    });

    it('escapes the print title in the delete confirmation', () => {
      fixture.detectChanges();
      const open = vi.spyOn(component.dialog, 'open').mockReturnValue({
        componentInstance: {},
        afterClosed: () => of(false),
      } as MatDialogRef<unknown>);

      component.deletePrint({ ...selectablePrint, title: 'Spool <A> rack' });

      expect(
        (open.mock.lastCall![1] as { data: { body: string } }).data.body
      ).toContain('"Spool &lt;A&gt; rack"');
    });

    it('should drop a print from the selection when it is deleted on its own', () => {
      fixture.detectChanges();
      vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(
        Promise.resolve(true)
      );
      vi.spyOn(component.dialog, 'open').mockReturnValue({
        componentInstance: {},
        afterClosed: () => of(true),
      } as MatDialogRef<unknown>);
      const printService = TestBed.inject(
        PrintService
      ) as MockedObject<PrintService>;
      printService.deletePrint.mockReturnValue(of({} as PrintSummary));
      component.bulkActions.toggleSelection(selectablePrint);

      component.deletePrint(selectablePrint);

      expect(component.bulkActions.isSelected(selectablePrint.id)).toBe(false);
    });

    describe('row checkbox click handling', () => {
      /**
       * Renders a one-row table through the resolver so the row checkbox can be
       * clicked for real.
       */
      const renderSingleRow = (): HTMLInputElement => {
        TestBed.inject(ActivatedRoute).data = of({
          printList: {
            items: [selectablePrint],
            paging: {
              currentPage: 1,
              pageSize: 10,
              totalCount: 1,
              totalPages: 1,
            },
          } as PagedList<PrintSummary>,
          printers: [],
          filaments: [],
        });
        fixture.detectChanges();

        const input = fixture.nativeElement.querySelector(
          `[data-cy-select-print="${selectablePrint.id}"] input[type="checkbox"]`
        ) as HTMLInputElement | null;
        expect(input, 'row checkbox input').not.toBeNull();
        return input as HTMLInputElement;
      };

      it('should not cancel the checkbox activation, which would revert the tick', () => {
        const input = renderSingleRow();
        const cell = input.closest('td') as HTMLElement;
        let defaultPreventedAtCell: boolean | null = null;
        // Registered after the template listener on the same element, so it runs
        // second and sees whatever the template handler did to the event.
        cell.addEventListener('click', (event) => {
          defaultPreventedAtCell = event.defaultPrevented;
        });

        input.click();

        expect(component.bulkActions.isSelected(selectablePrint.id)).toBe(true);
        expect(
          defaultPreventedAtCell,
          'preventDefault runs the canceled-activation steps, which restore ' +
            'input.checked to false after Angular has already written true'
        ).toBe(false);
      });

      it('should not let a checkbox click reach the row, which would navigate', () => {
        const input = renderSingleRow();
        const table = fixture.nativeElement.querySelector(
          'table'
        ) as HTMLElement;
        let reachedTable = false;
        table.addEventListener('click', () => (reachedTable = true));

        input.click();

        expect(reachedTable).toBe(false);
      });
    });
  });

  it('should navigate to /projects/new when navigateToNewProject is called', () => {
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const navigateSpy = vi
      .spyOn(router, 'navigate')
      .mockReturnValue(Promise.resolve(true));
    component.navigateToNewProject();
    expect(navigateSpy).toHaveBeenCalledWith(['/projects', 'new']);
  });

  // Searching and paging refetch without a route change, so the list used to sit
  // there showing the previous results with no sign that anything was happening.
  describe('loading placeholders', () => {
    const rowFor = (id: number): PrintSummary =>
      ({
        id,
        title: `Print ${id}`,
        status: PrintStatus.Success,
        startDate: new Date('2026-03-14T00:00:00Z'),
        printer: { id: 1, name: '', make: 'Prusa', model: 'MK3S' },
        filamentSummary: [],
        commentCount: 0,
      }) as unknown as PrintSummary;

    const rowsOnScreen = (): void => {
      component.prints.set([rowFor(1), rowFor(2)]);
      component.totalCount.set(2);
      fixture.detectChanges();
    };

    /** A refetch that has gone out but not come back. */
    const pendingRefetch = (): Subject<PagedList<PrintSummary>> => {
      const pending = new Subject<PagedList<PrintSummary>>();
      mockPrintService.getPrintSummaries.mockReturnValue(
        pending.asObservable() as any
      );
      component.updateFilter();
      return pending;
    };

    // Real time rather than fake timers: updateFilter awaits router.navigate, which
    // does not settle under fake timers here.
    const waitPastSkeletonDelay = async (): Promise<void> => {
      await new Promise((resolve) =>
        setTimeout(resolve, DEFERRED_SKELETON_DELAY_MS + 30)
      );
      fixture.detectChanges();
    };

    const waitPastSkeletonDwell = async (): Promise<void> => {
      await new Promise((resolve) =>
        setTimeout(resolve, DEFERRED_SKELETON_MIN_VISIBLE_MS + 30)
      );
      fixture.detectChanges();
    };

    const table = (): HTMLElement =>
      fixture.debugElement.query(By.css('table')).nativeElement;

    // The flash this mechanism exists to remove. Most refetches on a warm
    // connection settle well inside the delay, and a busy affordance that
    // appears and vanishes in 20ms reads as a glitch.
    it('shows no busy affordance at all when a refetch lands inside the delay', async () => {
      fixture.detectChanges();
      rowsOnScreen();

      component.updateFilter();
      await waitPastSkeletonDelay();

      expect(component.showRefreshing()).toBe(false);
      expect(component.showSkeleton()).toBe(false);
      expect(fixture.debugElement.query(By.css('mat-progress-bar'))).toBeNull();
    });

    // The behavioral change: a refetch has rows worth keeping. Replacing them
    // with placeholders throws away the reader's place and scroll position to
    // say something the progress bar says without destroying anything.
    it('keeps the rows and runs a progress bar while a slow refetch is in flight', async () => {
      fixture.detectChanges();
      rowsOnScreen();

      const pending = pendingRefetch();
      await waitPastSkeletonDelay();

      expect(component.showRefreshing()).toBe(true);
      expect(
        fixture.debugElement.queryAll(By.css('app-print-list-skeleton')).length
      ).toBe(0);
      expect(fixture.debugElement.queryAll(By.css('tr[mat-row]')).length).toBe(
        2
      );
      expect(table().classList).not.toContain('loading');
      expect(table().classList).toContain('refreshing');
      expect(
        fixture.debugElement.query(By.css('mat-progress-bar'))
      ).toBeTruthy();

      pending.complete();
    });

    // A screen reader needs to know the region is being updated, but the rows
    // are staying put, so this is aria-busy's job rather than a placeholder's
    // role="status".
    it('marks the refreshing table busy for assistive technology', async () => {
      fixture.detectChanges();
      rowsOnScreen();
      expect(table().getAttribute('aria-busy')).toBeNull();

      const pending = pendingRefetch();
      await waitPastSkeletonDelay();

      expect(table().getAttribute('aria-busy')).toBe('true');
      pending.complete();
    });

    it('shows no skeleton once the results have landed', () => {
      fixture.detectChanges();
      component.isLoading.set(false);
      fixture.detectChanges();

      expect(
        fixture.debugElement.query(By.css('app-print-list-skeleton'))
      ).toBeNull();
    });

    // An empty state next to a screen of shimmering placeholders is a lie.
    // Gated on the raw isLoading rather than the deferred flag, so it stays
    // suppressed through the pre-skeleton window too.
    it('suppresses the empty state while loading', () => {
      fixture.detectChanges();
      component.isLoading.set(true);
      fixture.detectChanges();

      expect(
        fixture.debugElement.query(By.css('app-print-empty-state'))
      ).toBeNull();
    });

    // The minimum dwell keeps an indicator on screen for up to 400ms AFTER the
    // response lands, so isLoading going false is not enough to let the empty
    // state in — "no prints found" beside a running progress bar contradicts it.
    it('holds the empty state back while the indicator serves out its dwell', async () => {
      fixture.detectChanges();
      rowsOnScreen();

      const pending = pendingRefetch();
      await waitPastSkeletonDelay();
      expect(component.showRefreshing()).toBe(true);

      // The refetch comes back with nothing.
      pending.next({
        items: [],
        paging: {
          currentPage: 1,
          pageSize: 10,
          totalCount: 0,
          totalPages: 1,
        },
      });
      // An HttpClient response observable completes after its single emission,
      // and completion is what releases the refcounted indicator.
      pending.complete();
      fixture.detectChanges();

      expect(component.isLoading()).toBe(false);
      expect(component.isBusy()).toBe(true);
      expect(
        fixture.debugElement.query(By.css('app-print-empty-state'))
      ).toBeNull();

      await waitPastSkeletonDwell();

      expect(component.isBusy()).toBe(false);
      expect(
        fixture.debugElement.query(By.css('app-print-empty-state'))
      ).toBeTruthy();
      expect(fixture.debugElement.query(By.css('mat-progress-bar'))).toBeNull();
    });

    // The live region is silenced only for a first-paint skeleton, where the
    // table is losing its rows while the skeleton's own role="status" announces
    // "Loading prints" — two regions talking at once is worse than one. A
    // refetch keeps its rows and uses aria-busy, so the live region stays on to
    // announce the new rows when they land.
    it('leaves the table live region on through a refetch', async () => {
      fixture.detectChanges();
      rowsOnScreen();
      expect(table().getAttribute('aria-live')).toBe('polite');

      const pending = pendingRefetch();
      await waitPastSkeletonDelay();

      expect(table().getAttribute('aria-live')).toBe('polite');
      pending.complete();
    });

    it('shows the next page once it arrives', async () => {
      fixture.detectChanges();
      rowsOnScreen();

      const pending = pendingRefetch();
      await fixture.whenStable();
      pending.next({
        items: [rowFor(7)],
        paging: { currentPage: 2, pageSize: 10, totalCount: 11, totalPages: 2 },
      });
      pending.complete();
      fixture.detectChanges();

      const text = (fixture.nativeElement as HTMLElement).textContent;
      expect(text).toContain('Print 7');
      expect(text).not.toContain('Print 2');
    });

    it('shows a changed status once the server confirms it', () => {
      fixture.detectChanges();
      rowsOnScreen();
      const updated = new Subject<void>();
      mockPrintService.updatePrintStatus.mockReturnValue(updated as never);

      component.changeStatus(1, PrintStatus.Failed);
      updated.next();
      fixture.detectChanges();

      const firstRow = fixture.debugElement.query(By.css('tr[mat-row]'))
        .nativeElement as HTMLElement;
      expect(firstRow.textContent).toContain('Failed');
    });

    it('caps the placeholder count so a 100-per-page view is not a wall of grey', () => {
      component.pageSize.set(100);
      expect(component.skeletonRowCount()).toBe(10);
    });
  });

  // NO_ERRORS_SCHEMA keeps the real avatar out of this fixture, so this asserts the
  // markup is placed and bound, not what the avatar itself renders.
  it('shows a printer avatar beside the printer name in the table', () => {
    const print = {
      id: 7,
      title: 'Benchy',
      status: PrintStatus.Success,
      startDate: new Date('2021-05-27'),
      printer: { id: 1, name: 'Printer Name', make: 'Test', model: 'Test' },
      filamentUsage: [],
      commentCount: 0,
      sumActualFilamentWeightMg: 0,
      sumEstimatedFilamentWeightMg: 0,
      totalFilamentWeightMg: 0,
    } as unknown as PrintSummary;

    TestBed.inject(ActivatedRoute).data = of({
      printList: {
        items: [print],
        paging: { currentPage: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
      } as PagedList<PrintSummary>,
      printers: [],
      filaments: [],
    });

    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('td app-printer-avatar'))
    ).toBeTruthy();
  });

  describe('a page past the end', () => {
    const summary = (id: number) =>
      ({
        id,
        title: `Print ${id}`,
        status: PrintStatus.Success,
        startDate: new Date('2021-05-27'),
        printer: { id: 1, name: 'Printer Name', make: 'Test', model: 'Test' },
        filamentUsage: [],
        commentCount: 0,
      }) as unknown as PrintSummary;

    beforeEach(() => {
      vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(
        Promise.resolve(true)
      );
    });

    // 11 prints at 10 per page: deleting the one on page 2 refetches page 2,
    // and the API answers with no items but a total that still has a page 1.
    it('steps back to the last page that has prints and fetches it', async () => {
      TestBed.inject(ActivatedRoute).data = of({
        printList: {
          items: [summary(11)],
          paging: {
            currentPage: 2,
            pageSize: 10,
            totalCount: 11,
            totalPages: 2,
          },
        } as PagedList<PrintSummary>,
        printers: [],
        filaments: [],
      });
      mockPrintService.getPrintSummaries.mockImplementation(
        (pageNumber: number) =>
          of({
            items:
              pageNumber === 1
                ? Array.from({ length: 10 }, (_, i) => summary(i + 1))
                : [],
            paging: {
              currentPage: pageNumber,
              pageSize: 10,
              totalCount: 10,
              totalPages: 1,
            },
          } as PagedList<PrintSummary>)
      );
      fixture.detectChanges();

      await component.updateFilter();
      await fixture.whenStable();
      fixture.detectChanges();

      const pages = mockPrintService.getPrintSummaries.mock.calls.map(
        (call) => call[0]
      );
      expect(pages).toEqual([2, 1]);
      expect(component.currentPage()).toBe(1);
      const navigate = vi.mocked(TestBed.inject(Router).navigate);
      expect(navigate.mock.calls[0][1]?.replaceUrl).toBeFalsy();
      expect(navigate.mock.lastCall?.[1]?.replaceUrl).toBe(true);
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        'Print 10'
      );
    });

    it('does not keep refetching when page 1 is empty too', async () => {
      mockPrintService.getPrintSummaries.mockReturnValue(
        of({
          items: [],
          paging: {
            currentPage: 1,
            pageSize: 10,
            totalCount: 3,
            totalPages: 1,
          },
        } as PagedList<PrintSummary>)
      );
      fixture.detectChanges();

      await component.updateFilter();
      await fixture.whenStable();

      expect(mockPrintService.getPrintSummaries).toHaveBeenCalledTimes(1);
    });
  });

  describe('browser history', () => {
    const summary = (id: number) =>
      ({
        id,
        title: `Print ${id}`,
        status: PrintStatus.Success,
        startDate: new Date('2021-05-27'),
        printer: { id: 1, name: 'Printer Name', make: 'Test', model: 'Test' },
        filamentUsage: [],
        commentCount: 0,
      }) as unknown as PrintSummary;

    const filament = (id: string, displayName: string) =>
      ({ id, displayName }) as FilamentSummary;

    let queryParams$: BehaviorSubject<ParamMap>;
    let navigation: Navigation | null;
    let navigate: MockInstance<Router['navigate']>;
    let filamentService: MockedObject<FilamentService>;

    /** Back or Forward to an entry with these query params. */
    const traverseTo = async (params: Params) => {
      navigation = { trigger: 'popstate', extras: {} } as Navigation;
      queryParams$.next(convertToParamMap(params));
      navigation = null;
      // Not whenStable(): some of these specs fake the timers it waits on.
      await Promise.resolve();
      fixture.detectChanges();
    };

    const startWith = (params: Params, filaments: FilamentSummary[] = []) => {
      queryParams$.next(convertToParamMap(params));
      Object.assign(TestBed.inject(ActivatedRoute), {
        data: of({
          printList: {
            items: [summary(100)],
            paging: {
              currentPage: +(params.pageNumber ?? 1),
              pageSize: +(params.pageSize ?? 10),
              totalCount: 500,
              totalPages: 50,
            },
          } as PagedList<PrintSummary>,
          printers: [],
          filaments,
        }),
      });
      fixture.detectChanges();
    };

    const lastNavigationExtras = () => navigate.mock.lastCall?.[1];

    beforeEach(() => {
      queryParams$ = new BehaviorSubject(convertToParamMap({}));
      navigation = null;
      Object.assign(TestBed.inject(ActivatedRoute), {
        queryParamMap: queryParams$,
      });

      const router = TestBed.inject(Router);
      vi.spyOn(router, 'currentNavigation').mockImplementation(
        () => navigation
      );
      navigate = vi
        .spyOn(router, 'navigate')
        .mockReturnValue(Promise.resolve(true));

      filamentService = TestBed.inject(
        FilamentService
      ) as MockedObject<FilamentService>;

      // The API echoes the page asked for, with one row named after the page.
      mockPrintService.getPrintSummaries.mockImplementation(
        (pageNumber: number, pageSize: number) =>
          of({
            items: [summary(pageNumber)],
            paging: {
              currentPage: pageNumber,
              pageSize,
              totalCount: 500,
              totalPages: Math.ceil(500 / pageSize),
            },
          } as PagedList<PrintSummary>)
      );
    });

    afterEach(() => {
      localStorage.removeItem('print_list_page_size');
    });

    it('pushes a history entry for a filter, sort or page change', () => {
      startWith({});

      component.sortData({ active: '1', direction: 'asc' });
      expect(lastNavigationExtras()?.replaceUrl).toBeFalsy();

      component.pageChange({ pageIndex: 2, pageSize: 25, length: 500 });
      expect(lastNavigationExtras()?.replaceUrl).toBeFalsy();

      component.resetFilters();
      expect(lastNavigationExtras()?.replaceUrl).toBeFalsy();
    });

    it('restores every filter, the sort and the page on Back, and fetches that list', async () => {
      startWith({
        searchText: 'benchy',
        filterByStatus: `${PrintStatus.Failed}`,
        filterByPrinterId: ['4'],
        sortDirection: `${SortDirection.Asc}`,
        sortColumn: `${PrintSummarySortColumn.Title}`,
        pageNumber: '3',
        pageSize: '25',
      });
      expect(component.filterByStatus()).toBe(PrintStatus.Failed);

      await traverseTo({ searchText: 'ben', pageNumber: '2', pageSize: '50' });

      expect(component.searchText).toBe('ben');
      expect(component.filterByStatus()).toBeNull();
      expect(component.filterByPrinterIds()).toEqual([]);
      expect(component.filterByFilamentIds()).toEqual([]);
      expect(component.sortDirection).toBe(SortDirection.Desc);
      expect(component.sortColumn).toBe(PrintSummarySortColumn.StartDate);
      expect(component.currentPage()).toBe(2);
      expect(component.pageSize()).toBe(50);

      expect(mockPrintService.getPrintSummaries).toHaveBeenCalledTimes(1);
      expect(mockPrintService.getPrintSummaries.mock.lastCall).toEqual([
        2,
        50,
        'ben',
        null,
        [],
        [],
        SortDirection.Desc,
        PrintSummarySortColumn.StartDate,
        undefined,
      ]);
      // Restoring is not a new change: the URL is already right.
      expect(navigate).not.toHaveBeenCalled();

      const text = (fixture.nativeElement as HTMLElement).textContent;
      expect(text).toContain('Print 2');
      expect(text).not.toContain('Print 100');
    });

    it('restores a status, printers and the sort that the newer entry had cleared', async () => {
      startWith({});

      await traverseTo({
        filterByStatus: `${PrintStatus.Pending}`,
        filterByPrinterId: ['1', '2'],
        sortDirection: `${SortDirection.Asc}`,
        sortColumn: `${PrintSummarySortColumn.Title}`,
      });

      expect(component.filterByStatus()).toBe(PrintStatus.Pending);
      expect(component.filterByPrinterIds()).toEqual([1, 2]);
      expect(component.sortDirection).toBe(SortDirection.Asc);
      expect(component.sortColumn).toBe(PrintSummarySortColumn.Title);
      // No page in the URL is page 1, at the size already showing.
      expect(component.currentPage()).toBe(1);
      expect(mockPrintService.getPrintSummaries.mock.lastCall).toEqual([
        1,
        10,
        '',
        PrintStatus.Pending,
        [1, 2],
        [],
        SortDirection.Asc,
        PrintSummarySortColumn.Title,
        undefined,
      ]);
    });

    it('drops a search that is still waiting on its debounce', async () => {
      vi.useFakeTimers();
      startWith({});

      component.searchText = 'typed after';
      component.debouncedUpdateFilter();
      await traverseTo({ searchText: 'older' });
      await vi.advanceTimersByTimeAsync(400);

      expect(component.searchText).toBe('older');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('does not fetch twice for a navigation it started itself', async () => {
      startWith({});
      navigate.mockImplementation((_commands, extras) => {
        navigation = { trigger: 'imperative', extras } as Navigation;
        queryParams$.next(convertToParamMap(extras?.queryParams ?? {}));
        navigation = null;
        return Promise.resolve(true);
      });

      component.filterByStatus.set(PrintStatus.Failed);
      await component.updateFilter();

      expect(mockPrintService.getPrintSummaries).toHaveBeenCalledTimes(1);
    });

    // Close on a print uses location.back(), which builds the list afresh on a
    // popstate navigation. The resolver has already fetched that page.
    it('does not refetch what the resolver loaded when it is created by Back', () => {
      navigation = { trigger: 'popstate', extras: {} } as Navigation;
      startWith({
        searchText: 'benchy',
        filterByStatus: `${PrintStatus.Failed}`,
        pageNumber: '3',
        pageSize: '25',
      });
      navigation = null;

      expect(mockPrintService.getPrintSummaries).not.toHaveBeenCalled();
      expect(component.searchText).toBe('benchy');
      expect(component.filterByStatus()).toBe(PrintStatus.Failed);
      expect(component.currentPage()).toBe(3);
      expect(component.pageSize()).toBe(25);
    });

    it('restores filament chips from filaments it has already loaded', async () => {
      const pla = filament('f1', 'Red PLA');
      startWith({ filterByFilamentId: ['f1'] }, [pla]);

      component.removeFilamentFilter(pla);
      await traverseTo({ filterByFilamentId: ['f1'] });

      expect(component.filterByFilamentIds()).toEqual(['f1']);
      expect(component.filterByFilaments()).toEqual([pla]);
      expect(filamentService.getFilamentDetail).not.toHaveBeenCalled();
    });

    it('looks up a restored filament it has not loaded yet', async () => {
      filamentService.getFilamentDetail.mockReturnValue(
        of({ id: 'f9', displayName: 'Galaxy Black' } as FilamentDetail)
      );
      startWith({});

      await traverseTo({ filterByFilamentId: ['f9'] });

      expect(filamentService.getFilamentDetail).toHaveBeenCalledWith('f9');
      expect(component.filterByFilaments().map((f) => f.displayName)).toEqual([
        'Galaxy Black',
      ]);
      expect(mockPrintService.getPrintSummaries.mock.lastCall?.[5]).toEqual([
        'f9',
      ]);
    });

    it('drops a restored filament filter whose filament is gone, replacing the entry', async () => {
      filamentService.getFilamentDetail.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 404 }))
      );
      startWith({});

      await traverseTo({ filterByFilamentId: ['gone'] });
      await fixture.whenStable();

      expect(component.filterByFilamentIds()).toEqual([]);
      expect(lastNavigationExtras()?.queryParams?.filterByFilamentId).toEqual(
        []
      );
      expect(lastNavigationExtras()?.replaceUrl).toBe(true);
      expect(mockPrintService.getPrintSummaries.mock.lastCall?.[5]).toEqual([]);
    });

    describe('search typing', () => {
      let entryState: unknown;

      beforeEach(() => {
        vi.useFakeTimers();
        entryState = null;
        vi.spyOn(TestBed.inject(Location), 'getState').mockImplementation(
          () => entryState
        );
        // Each navigation leaves its state on the entry it creates or replaces.
        navigate.mockImplementation((_commands, extras) => {
          entryState = extras?.state ?? null;
          return Promise.resolve(true);
        });
      });

      const typeAndPause = async (text: string) => {
        component.searchText = text;
        component.debouncedUpdateFilter();
        await vi.advanceTimersByTimeAsync(400);
      };

      it('pushes the first search after a different kind of change', async () => {
        startWith({});

        await typeAndPause('ben');

        expect(navigate).toHaveBeenCalledTimes(1);
        expect(lastNavigationExtras()?.replaceUrl).toBeFalsy();
      });

      it('replaces the entry an earlier search created', async () => {
        startWith({});

        await typeAndPause('ben');
        await typeAndPause('benchy');

        expect(navigate).toHaveBeenCalledTimes(2);
        expect(navigate.mock.calls[0][1]?.replaceUrl).toBeFalsy();
        expect(navigate.mock.calls[1][1]?.replaceUrl).toBe(true);
        expect(navigate.mock.calls[1][1]?.queryParams?.searchText).toBe(
          'benchy'
        );
      });

      it('pushes a search that follows a filter change', async () => {
        startWith({});

        await typeAndPause('ben');
        component.sortData({ active: '1', direction: 'asc' });
        await vi.advanceTimersByTimeAsync(0);
        await typeAndPause('benchy');

        expect(navigate).toHaveBeenCalledTimes(3);
        expect(navigate.mock.calls[1][1]?.replaceUrl).toBeFalsy();
        expect(navigate.mock.calls[2][1]?.replaceUrl).toBeFalsy();
      });
    });
  });

  // filamentFilterResolver leaves out a filament the API no longer has, so the
  // filter on it has no chip to remove; drop it and fetch without it.
  it('drops a filament filter whose filament could not be found', async () => {
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockReturnValue(Promise.resolve(true));
    Object.assign(TestBed.inject(ActivatedRoute), {
      queryParamMap: of(convertToParamMap({ filterByFilamentId: ['gone'] })),
    });

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.filterByFilamentIds()).toEqual([]);
    expect(
      navigate.mock.lastCall?.[1]?.queryParams?.filterByFilamentId
    ).toEqual([]);
    // An automatic correction, not a user's choice: Back must not land on the
    // broken URL and bounce forward again.
    expect(navigate.mock.lastCall?.[1]?.replaceUrl).toBe(true);
    expect(mockPrintService.getPrintSummaries.mock.lastCall?.[5]).toEqual([]);
  });

  it('falls back to the default columns when the saved layout is not JSON', () => {
    localStorage.setItem('print_table_displayed_columns', '{not json');

    expect(() => fixture.detectChanges()).not.toThrow();
    expect(component.displayedColumns()).toContain('title');
    localStorage.removeItem('print_table_displayed_columns');
  });
});
