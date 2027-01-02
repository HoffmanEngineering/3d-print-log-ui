import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  inject,
  DestroyRef,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { parseDurationAsSeconds } from 'src/app/core/utils/duration';
import { environment } from 'src/environments/environment';
import { apiUrl } from 'src/app/core/utils/api-url';

import { MatDialog } from '@angular/material/dialog';
import { Title } from '@angular/platform-browser';
import {
  CdkDragDrop,
  moveItemInArray,
  CdkDropList,
  CdkDrag,
  CdkDragHandle,
} from '@angular/cdk/drag-drop';
import {
  concat,
  defer,
  forkJoin,
  Observable,
  of,
  Subject,
  Subscription,
} from 'rxjs';
import {
  catchError,
  defaultIfEmpty,
  filter,
  map,
  mergeMap,
  switchMap,
  take,
  tap,
  timeout,
  toArray,
} from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ComponentCanDeactivate } from 'src/app/core/guards/pending-changes.guard';
import { FilamentSummary } from 'src/app/core/services/filament.service';
import { LoggingService } from 'src/app/core/services/logging.service';
import {
  PrinterFilamentSummaryDto,
  PrinterService,
  PrinterSummary,
} from 'src/app/core/services/printer.service';
import {
  UserSetting,
  UserSettingService,
  UserSettingType,
} from 'src/app/core/services/user-setting.service';
import { FilamentSearchModalComponent } from 'src/app/shared/filament-search-modal/filament-search-modal.component';
import { openSimpleDialog } from 'src/app/shared/simple-dialog/simple-dialog.component';
import {
  EMPTY_GUID,
  ElectricityCost,
  FilamentPrice,
  FilamentPriceInvalid,
  PrintDetail,
  PrintFilamentSourceMeasurement,
  PrintFilamentSummaryDto,
  PrintImage,
  PrintService,
  PrintStatus,
  PrintViewStatus,
} from '../../core/services/print.service';
import { CopiedPhotos } from 'src/app/print/services/print-detail-loader.service';
import { DeferredSkeletonController } from 'src/app/shared/skeleton/deferred-skeleton';
import { AchievementService } from 'src/app/core/services/achievement.service';
import {
  ONBOARDING_LOOKUP_TIMEOUT_MS,
  OnboardingService,
} from 'src/app/onboarding/onboarding.service';
import {
  GETTING_STARTED_KEYS,
  INELIGIBLE_STATUS,
} from 'src/app/onboarding/onboarding-api.service';
import { withTimeout } from 'src/app/core/utils/with-timeout';
import { openQuickAddPrinterDialog } from 'src/app/onboarding/quick-add-printer/quick-add-printer-dialog.component';
import {
  PrinterCatalogService,
  PrinterModel,
  PrinterModelMatch,
} from 'src/app/core/services/printer-catalog.service';
import { convertFilamentValue } from 'src/app/shared/utils/filament-display.utils';
import { ThumbnailImage } from 'src/app/shared/image-thumbnail-strip/image-thumbnail-strip.component';
import {
  Currencies,
  Currency,
} from 'src/app/core/resolvers/currencies.resolver';
import { GoogleAnalyticsService } from 'src/app/core/services/google-analytics.service';
import { isCordovaAndroid } from 'src/app/core/utils/platform';
import { CAN_PURCHASE_PRO } from 'src/app/core/pricing/pro-purchase';
import { SubscriptionService } from 'src/app/core/services/subscription.service';
import {
  ProjectService,
  ProjectStatus,
  ProjectViewStatus,
} from 'src/app/core/services/project.service';
import { buildPrintPatch } from './print-patch';
import {
  ProjectSelectorComponent,
  ProjectSelection,
} from 'src/app/shared/project-selector/project-selector.component';
import {
  MatCard,
  MatCardTitle,
  MatCardContent,
  MatCardActions,
} from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { MatButton } from '@angular/material/button';
import { ImageCarouselComponent } from '../../shared/image-carousel/image-carousel.component';
import { PrintImageComponent } from '../../shared/print-image/print-image.component';
import { ImageThumbnailStripComponent } from '../../shared/image-thumbnail-strip/image-thumbnail-strip.component';
import {
  MatFormField,
  MatLabel,
  MatError,
  MatSuffix,
  MatHint,
} from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect, MatOption } from '@angular/material/select';
import { PrinterAvatarComponent } from '../../shared/printer-avatar/printer-avatar.component';
import {
  MatDatepickerInput,
  MatDatepickerToggle,
  MatDatepicker,
} from '@angular/material/datepicker';
import { MatTooltip } from '@angular/material/tooltip';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { MatCheckbox } from '@angular/material/checkbox';
import { FileAttachmentSectionComponent } from '../../shared/file-attachment-section/file-attachment-section.component';
import { AdComponent } from '../../shared/ad/ad.component';
import { SidebarAdComponent } from '../../shared/ad/sidebar-ad.component';
import { TitleCasePipe } from '@angular/common';
import {
  isRemainingTracked,
  RemainingPipe,
} from 'src/app/shared/pipes/remaining.pipe';
import { FilamentColorSwatchStylePipe } from '../../shared/pipes/filament-color-swatch-style.pipe';

/** The printer select's "+ Add a printer" option. Never a real printer id. */
export const ADD_PRINTER_SENTINEL = -1;

/** How long the form waits for the catalog to name a slicer file's printer before giving up. */
export const PRINTER_DETECTION_TIMEOUT_MS = 3000;

export interface PrintImageValue {
  id?: number;
  url?: string;
  /** Absolute URL of a saved image's thumbnail, when the API reports one (#281). */
  thumbnailUrl?: string;
  file?: File;
  isDefault?: boolean;
  displayOrder?: number;
}

export type FilamentUsageFormGroup = FormGroup<{
  id: FormControl<string>;
  amountG: FormControl<number | null>;
  lengthInM: FormControl<number | null>;
  volumeMl: FormControl<number | null>;
  source: FormControl<PrintFilamentSourceMeasurement>;
  estimatedAmountG: FormControl<number | null>;
  estimatedLengthInM: FormControl<number | null>;
  estimatedVolumeMl: FormControl<number | null>;
  estimatedSource: FormControl<PrintFilamentSourceMeasurement>;
  filament: FormControl<FilamentSummary | null>;
  notes: FormControl<string | null>;
  slot: FormControl<number | null>;
  actualIsEstimate: FormControl<boolean>;
}>;

/**
 * An amount the print does not have (a G-code import sets no actual amount) loads as empty.
 * Dividing it gave NaN, which a usage row's Weight input then rejected.
 */
function milligramsToGrams(mg: number | null | undefined): number | null {
  return mg == null ? null : mg / 1000;
}

/**
 * Re-runs the validators of every control under `control`, children first. A validator a
 * template input attached is removed with that input, but Angular does not re-check the
 * control, so it keeps whatever status that validator last gave it.
 */
function revalidateAll(control: AbstractControl): void {
  if (control instanceof FormGroup || control instanceof FormArray) {
    Object.values(control.controls).forEach(revalidateAll);
  }
  control.updateValueAndValidity({ onlySelf: true, emitEvent: false });
}

/** Paths of the invalid controls under `control`, such as `filamentUsage.3.amountG`. */
function invalidControlPaths(control: AbstractControl, path = ''): string[] {
  if (!control.invalid) {
    return [];
  }
  if (control instanceof FormGroup || control instanceof FormArray) {
    const children = Object.entries(control.controls).flatMap(([key, child]) =>
      invalidControlPaths(child, path ? `${path}.${key}` : key)
    );
    if (children.length > 0) {
      return children;
    }
  }
  // A field, or a group whose own validator failed rather than a child's.
  return [path || 'form'];
}

@Component({
  selector: 'app-print-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './edit-print-detail.component.html',
  styleUrls: ['./edit-print-detail.component.scss'],
  host: {
    '(window:beforeunload)': 'canDeactivate()',
  },
  imports: [
    MatCard,
    FormsModule,
    ReactiveFormsModule,
    MatCardTitle,
    MatIcon,
    MatButton,
    ImageCarouselComponent,
    PrintImageComponent,
    ImageThumbnailStripComponent,
    MatCardContent,
    MatFormField,
    MatLabel,
    MatInput,
    MatError,
    MatSelect,
    MatOption,
    PrinterAvatarComponent,
    ProjectSelectorComponent,
    MatDatepickerInput,
    MatDatepickerToggle,
    MatSuffix,
    MatDatepicker,
    RouterLink,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    MatTooltip,
    MatMenuTrigger,
    MatMenu,
    MatMenuItem,
    CdkTextareaAutosize,
    MatHint,
    MatCheckbox,
    FileAttachmentSectionComponent,
    MatCardActions,
    AdComponent,
    SidebarAdComponent,
    RemainingPipe,
    TitleCasePipe,
    FilamentColorSwatchStylePipe,
  ],
})
export class EditPrintDetailComponent
  implements OnInit, ComponentCanDeactivate, OnDestroy
{
  /** False for a spool with no starting weight, whose remaining is null. */
  protected readonly isRemainingTracked = isRemainingTracked;

  public static OTHER_FILAMENT_OPTION: Partial<FilamentSummary> = {
    id: EMPTY_GUID,
    displayName: 'Other',
  } as const;

  /**
   * True for a row that points at one of the user's spools. False for no
   * filament and for OTHER_FILAMENT_OPTION (a legacy print's converted usage),
   * which has no materials page and no remaining amount.
   */
  protected hasRealSpool(
    filament: Partial<FilamentSummary> | null | undefined
  ): boolean {
    return !!filament?.id && filament.id !== EMPTY_GUID;
  }

  private static readonly MEASURE_TYPE_MAP: Record<
    string,
    PrintFilamentSourceMeasurement
  > = {
    Weight: PrintFilamentSourceMeasurement.Weight,
    Length: PrintFilamentSourceMeasurement.Length,
    Volume: PrintFilamentSourceMeasurement.Volume,
  };

  private static readonly MATERIAL_CATEGORY_TO_USER_SETTING: Record<
    string,
    UserSettingType
  > = {
    filament: UserSettingType.Prints_LastSelectedFilamentMeasureType,
    resin: UserSettingType.Prints_LastSelectedResinMeasureType,
    powder: UserSettingType.Prints_LastSelectedPowderMeasureType,
    wire: UserSettingType.Prints_LastSelectedWireMeasureType,
  };

  /**
   * Whether the upload buttons open the capture input. Android app only: there it is what
   * adds Camera to the chooser, while on iOS capture drops the photo library.
   */
  public useCaptureInput = isCordovaAndroid;

  /** False in the iOS app, where Pro is never sold (#366). */
  private readonly canPurchasePro = inject(CAN_PURCHASE_PRO);

  private freeImageLimitMessage(): string {
    const limit = `Free accounts allow ${this.maxImages()} images per print.`;
    return this.canPurchasePro ? `${limit} Upgrade to Pro for more.` : limit;
  }

  public readonly preferredFilamentUnit =
    signal<PrintFilamentSourceMeasurement>(
      PrintFilamentSourceMeasurement.AsRecorded
    );

  public printDetail: PrintDetail | null = null;

  public pendingProjectSelection: ProjectSelection | null = null;

  /**
   * An existing print as the form read it on load, which a save diffs against so it sends only
   * what the user changed (#263). Null for a new print.
   */
  private printOnLoad: Omit<PrintDetail, 'comments'> | null = null;

  /** The print this form created, when a photo step after it failed and the form stayed open. */
  private createdPrintId: number | null = null;

  /**
   * Usage rows a printer's loaded spools added. Picking another printer removes the ones
   * nobody has touched, so the old printer's extra spools are not deducted on save.
   */
  private readonly rowsAddedFromPrinter = new Set<AbstractControl>();

  /** Printer ids to refill the usage rows from; switchMap drops an earlier printer's answer. */
  private readonly usageRefills = new Subject<number | null>();

  public printers: PrinterSummary[] = [];

  private printerLabelCache = new Map<number, string>();
  private priceCache = new Map<string, string>();

  public printForm!: FormGroup<{
    id: FormControl<number | null>;
    title: FormControl<string>;
    printerId: FormControl<number | null>;
    startDate: FormControl<Date>;
    startTime: FormControl<string>;
    estimatedPrintTimeInSeconds: FormControl<string | null>;
    estimatedFilamentUsageG: FormControl<number | null>;
    printTimeInSeconds: FormControl<string | null>;
    filamentUsageG: FormControl<number | null>;
    filamentType: FormControl<string>;
    filamentUsage: FormArray<FormGroup>;
    notes: FormControl<string>;
    url: FormControl<string>;
    fileName: FormControl<string>;
    status: FormControl<PrintStatus>;
    viewStatus: FormControl<PrintViewStatus>;
    images: FormArray<FormControl<PrintImageValue>>;
    allowComments: FormControl<boolean>;
    allowFileDownloads: FormControl<boolean>;
  }>;

  public printStatusTypes = PrintStatus;
  public printViewStatusTypes = PrintViewStatus;
  public printFilamentSourceMeasurementTypes = PrintFilamentSourceMeasurement;

  public selectedImage: FormControl<PrintImageValue> | null = null;
  public selectedImageIndex = 0;

  public defaultImageIdOnLoad: number | null = null;

  private imageIdsToDelete: number[] = [];

  /**
   * Cached images for thumbnail strip - memoized to prevent re-creation
   * during drag-drop operations which would break CDK drag state
   */
  public cachedImagesForStrip: ThumbnailImage[] = [];

  /**
   * If the form is currently saving.
   */
  readonly saving = signal(false);

  /** True while the photos of the print being copied are on their way. */
  readonly copyingPhotos = signal(false);
  protected readonly copyingPhotosNotice = new DeferredSkeletonController();
  private photoCopy: Subscription | undefined;
  /** Save was pressed while the photos were still being copied, so it runs when they are in. */
  private saveOncePhotosAreCopied = false;

  /**
   * Set when Save is pressed by a user with no printers: the "add your printer" block then
   * shows its error. A print needs a printer, and that block stands in for the printer select,
   * so it is where the user has to be sent. Cleared when a printer is added.
   */
  readonly printerRequiredShown = signal(false);

  public lastSelectedPrinterSetting: UserSetting | null = null;

  readonly defaultPrintViewStatusSetting = signal<UserSetting | null>(null);

  public lastAllowCommentsSetting: UserSetting | null = null;

  public lastMaterialMeasureSettings: {
    [materialCategoryNickname: string]: UserSetting | null;
  } = {};

  protected readonly ADD_PRINTER_SENTINEL = ADD_PRINTER_SENTINEL;

  /** The printer selected before "+ Add a printer", restored while the dialog is open. */
  private previousPrinterId: number | null = null;

  private addPrinterDialogOpen = false;
  /** Whether the printer select's panel is open: only a pick from it can mean "+ Add a printer". */
  private printerSelectOpen = false;
  /** The printer control's pristine state before the latest pick, restored with the value. */
  private printerPristineBeforePick = true;

  /** Opened from the welcome flow (`?onboarding=1`): pre-fills a first print. */
  readonly onboardingMode = signal(false);

  /**
   * The catalog model a slicer file named, when the user owns no printer of it. The printer field
   * then offers to add one.
   */
  readonly detectedPrinterHint = signal<PrinterModel | null>(null);

  /**
   * Whether the user had earned the first-print badge before this new print. Null while unknown
   * or when the lookup failed, which keeps the conversion firing as it did before.
   */
  public hadFirstPrint: boolean | null = null;

  private firstPrintLookupStarted = false;

  /** The estimated datetime of completion. Used just as display, based on the startDate and EstimatedPrintTimeInSeconds controls. */
  public estimatedCompletedDate: Date | null = null;
  estimatedCompletedDateSubscription: Subscription | undefined;
  /** The actual datetime of completion. Used as a display and input, but any changes will drive the PrintTimeInSeconds control. */
  public actualCompletedDate: Date | null = null;
  actualCompletedDateSubscription: Subscription | undefined;
  /** Raw user-entered completion date (calendar day only). Tracked separately to avoid millisecond-truncation
   * corrupting the date when updating time independently of date. */
  private rawCompletionDate: Date | null = null;
  /** Raw user-entered completion time string (HH:mm:ss). Stored so time entered before date is not lost. */
  private rawCompletionTime: string | null = null;

  public currencies: Currencies;

  public preferredCurrency: Currency | undefined = undefined;

  public preferredCurrencyNameSetting: UserSetting | null = null;

  public defaultFilamentPriceSetting: UserSetting | null = null;

  public defaultElectricityKwhRateSetting: UserSetting | null = null;

  public defaultElectricityWattageSetting: UserSetting | null = null;

  /**
   * The name of the selected printer's material category. Defaults to 'material' is none is selected
   */
  public materialCategoryNameForSelectedPrinter: string = 'material';

  /**
   * Whether a file is being dragged over the drop zone
   */
  public isDragOver = false;

  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly printService = inject(PrintService);
  private readonly printerService = inject(PrinterService);
  private readonly toastr = inject(ToastrService);
  private readonly titleService = inject(Title);
  private readonly userSettingService = inject(UserSettingService);
  private readonly onboardingService = inject(OnboardingService);
  private readonly achievementService = inject(AchievementService);
  private readonly loggingService = inject(LoggingService);
  private readonly el = inject(ElementRef);
  public readonly dialog = inject(MatDialog);
  /**
   * The form and the photo list are not signals. Callbacks that change them
   * outside a template event (an HTTP answer, a dialog result, a file read)
   * mark the view for check themselves.
   */
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly analyticsService = inject(GoogleAnalyticsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly projectService = inject(ProjectService);
  private readonly printerCatalog = inject(PrinterCatalogService);

  public readonly maxImages = this.subscriptionService.maxImagesPerPrint;

  // Help to get all photos controls as form array.
  get images(): FormArray<FormControl<PrintImageValue>> {
    return this.printForm.get('images') as FormArray<
      FormControl<PrintImageValue>
    >;
  }

  // Help to get all print filament usage controls as form array.
  get filamentUsage(): FormArray<FilamentUsageFormGroup> {
    return this.printForm.get(
      'filamentUsage'
    ) as FormArray<FilamentUsageFormGroup>;
  }

  ngOnDestroy(): void {
    this.estimatedCompletedDateSubscription?.unsubscribe?.();

    this.actualCompletedDateSubscription?.unsubscribe?.();

    this.photoCopy?.unsubscribe();
    this.copyingPhotosNotice.destroy();
  }

  canDeactivate(): boolean {
    return !this.printForm.dirty;
  }

  async ngOnInit() {
    this.titleService.setTitle('Print Details - 3D Print Log');
    this.onboardingMode.set(
      this.activatedRoute.snapshot.queryParamMap.get('onboarding') === '1'
    );
    this.subscribeToUsageRefills();

    this.activatedRoute.data.subscribe((data) => {
      if (this.leaveWhenPrintFailedToLoad(data.print.print)) {
        // The template needs a form for the moment before the navigation lands.
        this.printForm ??= this.buildFormFromPrintDetail(null);
        return;
      }
      this.preferredCurrencyNameSetting = data.preferredCurrencyNameSetting;
      this.currencies = data.currencies;

      const preferredCurrencyName =
        this.preferredCurrencyNameSetting?.value ?? 'USD';
      this.preferredCurrency = this.currencies[preferredCurrencyName];

      this.printers = data.printers;

      // Build printer label cache for performance
      this.buildPrinterLabelCache();

      this.lastSelectedPrinterSetting = data.lastSelectedPrintSetting;
      this.defaultPrintViewStatusSetting.set(
        data.defaultPrintViewStatusSetting
      );
      this.lastAllowCommentsSetting = data.lastAllowCommentsSetting;
      this.lastMaterialMeasureSettings = data.lastMaterialMeasureSettings;

      this.defaultFilamentPriceSetting = data.defaultFilamentPriceSetting;

      this.defaultElectricityKwhRateSetting =
        data.defaultElectricityKwhRateSetting;

      this.defaultElectricityWattageSetting =
        data.defaultElectricityWattageSetting;

      this.printDetail = data.print.print;
      if (data.print.print?.projectId) {
        this.pendingProjectSelection = {
          type: 'existing',
          projectId: data.print.print.projectId,
          projectName: data.print.print.projectName ?? '',
        };
      }
      this.printForm = this.buildFormFromPrintDetail(data.print.print);
      this.updateCachedImagesForStrip();
      this.copyPhotos(data.print.copiedPhotos);
      this.printOnLoad = this.readPrintOnLoad(data.print.print);

      // update print form with the last loaded filament
      const printIsNew = this.printForm.get('id').value === null;
      if (printIsNew) {
        this.applyOnboardingDefaults(data.print.print);
        this.loadHadFirstPrint();
        // Warms the cache, so "+ Add a printer" opens its dialog without waiting on it.
        void this.onboardingService.status();
      }
      const filamentIsEmpty =
        this.filamentUsage.length === 0 ||
        this.filamentUsage.at(0)?.get('filament')?.value ===
          EditPrintDetailComponent.OTHER_FILAMENT_OPTION ||
        this.filamentUsage.at(0)?.get('filament')?.value?.id === EMPTY_GUID;

      const printerHasBeenSelected =
        this.printForm.get('printerId').value !== null;

      this.setMaterialCategoryNameForPrinterId(
        this.printForm.get('printerId').value
      );

      if (printIsNew && filamentIsEmpty && printerHasBeenSelected) {
        const printerIdOnLoad = this.printForm.get('printerId').value;
        this.printerService
          .getLoadedFilamentForPrinter(printerIdOnLoad)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((loadedFilament) => {
            // Slicer detection may have switched the printer while this was in flight; that
            // printer's own refill owns the rows then.
            if (this.printForm.get('printerId').value !== printerIdOnLoad) {
              return;
            }
            if (this.applySlottedUsage(loadedFilament, true)) {
              this.filamentUsage.markAsPristine();
              return;
            }
            const defaultMeasureType =
              this.getDefaultMeasureTypeForSelectedPrinter(printerIdOnLoad);

            for (let i = 1; i <= loadedFilament.length; i++) {
              // If there is a filament usage with OTHER in this index, just update the filament
              const filament = loadedFilament[i - 1].filament;

              if (
                this.filamentUsage.length >= i &&
                (this.filamentUsage.at(i - 1).get('filament').value ===
                  EditPrintDetailComponent.OTHER_FILAMENT_OPTION ||
                  this.filamentUsage.at(i - 1).get('filament').value?.id ===
                    EMPTY_GUID)
              ) {
                this.filamentUsage
                  .at(i - 1)
                  .get('filament')
                  .setValue(filament);
              }
              // Else, add a new control:
              else {
                const newFormGroup = this.GetNewFilamentUsageForm(
                  EMPTY_GUID,
                  0,
                  0,
                  0,
                  defaultMeasureType,
                  0,
                  0,
                  0,
                  defaultMeasureType,
                  filament,
                  ''
                );

                this.filamentUsage.push(newFormGroup);
                this.rowsAddedFromPrinter.add(newFormGroup);
              }
            }

            this.filamentUsage.markAsPristine();
            // Reactive forms are not signals, and this lands outside any
            // template event, so the view has to be told.
            this.changeDetector.markForCheck();
          });
      }

      this.onChanges();
      this.getEstimatedCompletedDate();
      this.getActualCompletedDate();

      if (printIsNew) {
        this.detectSlicerPrinter(
          data.print.detectedPrinterNames ?? [],
          data.print.print
        );
      }

      // The form and the print are plain fields, and the data emits again when
      // this component is reused for another print's edit route.
      this.changeDetector.markForCheck();
    });

    this.userSettingService
      .getCurrentUsersSettingByType(
        UserSettingType.Prints_PreferredFilamentDisplayUnit
      )
      .then((setting) => {
        if (setting) {
          this.preferredFilamentUnit.set(
            +setting.value as PrintFilamentSourceMeasurement
          );
        }
      });
  }

  /**
   * `/prints/:id/edit` gets a null print when the fetch failed (the loader never errors), and a
   * null print is a new one: the form showed a blank New Print whose Save created a print. It
   * goes to the print's page instead, which explains a print that is not there.
   */
  private leaveWhenPrintFailedToLoad(print: PrintDetail | null): boolean {
    const requestedId = Number(
      this.activatedRoute.snapshot.paramMap?.get('id') ?? NaN
    );
    if (print !== null || !Number.isInteger(requestedId)) {
      return false;
    }
    this.toastr.error(
      "That print couldn't be loaded, so it can't be edited.",
      'Print not loaded'
    );
    void this.router.navigate(['/prints', requestedId], { replaceUrl: true });
    return true;
  }

  getDefaultMeasureTypeForSelectedPrinter(printerId: number | null) {
    // Get the printer by Id
    const { userSetting: lastMeasureSetting } =
      this.getMeasureUserSettingForPrinterMaterial(printerId);

    // Get the default measure type for that material category using lookup map
    const defaultMeasureType =
      EditPrintDetailComponent.MEASURE_TYPE_MAP[lastMeasureSetting?.value] ??
      PrintFilamentSourceMeasurement.Weight;

    return defaultMeasureType;
  }

  private getMeasureUserSettingForPrinterMaterial(printerId: number | null) {
    const printer = this.printers.find((p) => p.id === printerId);

    // Get the material category name for that printer
    const materialCategoryName = (
      printer?.category?.materialCategory?.nickname ?? 'filament'
    ).toLowerCase();

    // Get the last filament measure setting for that material category
    const lastMeasureSetting =
      this.lastMaterialMeasureSettings?.[materialCategoryName];
    return { materialCategoryName, userSetting: lastMeasureSetting };
  }

  /**
   * Build cache of printer labels for performance optimization in templates
   */
  private buildPrinterLabelCache(): void {
    this.printerLabelCache.clear();
    this.printers.forEach((printer) => {
      const label =
        printer.name && printer.name !== ''
          ? `${printer.name} - (${(printer.make + ' ' + printer.model).trim()})`
          : `${(printer.make + ' ' + printer.model).trim()}`;
      this.printerLabelCache.set(printer.id, label);
    });
  }

  /**
   * Generate cache key for price calculations
   */
  private getPriceCacheKey(
    filamentId: string | undefined,
    source: PrintFilamentSourceMeasurement,
    weightG: number | null,
    lengthM: number | null,
    volumeMl: number | null,
    type: 'estimated' | 'actual'
  ): string {
    return `${type}_${filamentId}_${source}_${weightG}_${lengthM}_${volumeMl}`;
  }

  /**
   * Clear price cache when form values change
   */
  private clearPriceCache(): void {
    this.priceCache.clear();
  }

  private onChanges() {
    this.SaveSettingWhenSelectedPrinterIdChanges();
    this.SaveSettingWhenAllowCommentsChanges();
    this.loadLoadedFilamentOnPrinterChange();
    this.getEstimatedCompletedDateChanges();
    this.getActualCompletedDateChanges();
    this.clearPriceCacheOnFilamentChanges();
  }

  /**
   * Clear price cache when filament usage form values change
   */
  private clearPriceCacheOnFilamentChanges(): void {
    this.filamentUsage.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.clearPriceCache();
      });
  }

  private getEstimatedCompletedDateChanges() {
    this.estimatedCompletedDateSubscription = new Subscription();

    this.estimatedCompletedDateSubscription.add(
      this.printForm.get('startDate').valueChanges.subscribe(() => {
        this.getEstimatedCompletedDate();
      })
    );

    this.estimatedCompletedDateSubscription.add(
      this.printForm.get('startTime').valueChanges.subscribe(() => {
        this.getEstimatedCompletedDate();
      })
    );

    this.estimatedCompletedDateSubscription.add(
      this.printForm
        .get('estimatedPrintTimeInSeconds')
        .valueChanges.subscribe(() => {
          this.getEstimatedCompletedDate();
        })
    );
  }

  private getActualCompletedDateChanges() {
    this.actualCompletedDateSubscription = new Subscription();

    this.actualCompletedDateSubscription.add(
      this.printForm.get('startDate').valueChanges.subscribe(() => {
        this.getActualCompletedDate();
      })
    );

    this.actualCompletedDateSubscription.add(
      this.printForm.get('startTime').valueChanges.subscribe(() => {
        this.getActualCompletedDate();
      })
    );

    this.actualCompletedDateSubscription.add(
      this.printForm.get('printTimeInSeconds').valueChanges.subscribe(() => {
        this.getActualCompletedDate();
      })
    );
  }

  loadLoadedFilamentOnPrinterChange() {
    this.printForm
      .get('printerId')
      .valueChanges.pipe(
        filter((printerId) => printerId !== ADD_PRINTER_SENTINEL),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((newPrinterId: number | null) => {
        if (this.canRefillUsageFromPrinter()) {
          this.refillUsageFromLoadedFilament(newPrinterId);
        }
      });
  }

  /**
   * One pipeline for every refill, so picking printer A then B cannot let a slow answer for A
   * land after B's and put A's spools back. Set up once: ngOnInit's data handler runs again
   * when the route is reused.
   */
  private subscribeToUsageRefills(): void {
    this.usageRefills
      .pipe(
        switchMap((printerId) =>
          this.printerService
            .getLoadedFilamentForPrinter(printerId)
            .pipe(map((loadedFilament) => ({ printerId, loadedFilament })))
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ printerId, loadedFilament }) =>
        this.applyLoadedFilament(printerId, loadedFilament)
      );
  }

  /** A new print whose usage rows the user has not touched takes the printer's loaded spools. */
  private canRefillUsageFromPrinter(): boolean {
    return (
      this.printForm.get('id')?.value === null && this.filamentUsage.pristine
    );
  }

  /** Puts the printer's loaded filament into the usage rows, adding a row per extra spool. */
  private refillUsageFromLoadedFilament(printerId: number | null): void {
    this.usageRefills.next(printerId);
  }

  /**
   * A slicer's per-tool rows define which slots were used. Never fill a missing slot from a
   * neighbour or add unused tools; payloads without slots keep the legacy positional refill.
   */
  private applySlottedUsage(
    loadedFilament: PrinterFilamentSummaryDto[],
    onlyEmptyRows = false
  ): boolean {
    const rows = this.filamentUsage.controls;
    if (!rows.some((row) => row.controls.slot.value !== null)) {
      return false;
    }

    rows.forEach((row, index) => {
      const filament = row.controls.filament.value;
      if (onlyEmptyRows && filament && filament.id !== EMPTY_GUID) {
        return;
      }
      const slot = row.controls.slot.value;
      const loaded =
        slot === null
          ? loadedFilament[index]
          : loadedFilament.find((spool) => spool.slot === slot);
      row.controls.filament.setValue(
        loaded?.filament ??
          (EditPrintDetailComponent.OTHER_FILAMENT_OPTION as FilamentSummary)
      );
    });
    this.changeDetector.markForCheck();
    return true;
  }

  private applyLoadedFilament(
    printerId: number | null,
    loadedFilament: PrinterFilamentSummaryDto[]
  ): void {
    if (this.applySlottedUsage(loadedFilament)) {
      return;
    }
    const defaultMeasureType =
      this.getDefaultMeasureTypeForSelectedPrinter(printerId);

    for (let i = 1; i <= loadedFilament.length; i++) {
      const filament = loadedFilament[i - 1].filament;

      if (this.filamentUsage.length >= i) {
        this.filamentUsage
          .at(i - 1)
          .get('filament')
          .setValue(filament);
      }
      // Else, add a new control:
      else {
        const newFormGroup = this.GetNewFilamentUsageForm(
          EMPTY_GUID,
          0,
          0,
          0,
          defaultMeasureType,
          0,
          0,
          0,
          defaultMeasureType,
          filament,
          ''
        );

        this.filamentUsage.push(newFormGroup);
        this.rowsAddedFromPrinter.add(newFormGroup);
      }
    }

    // Rows an earlier printer's spools added, past this printer's, would otherwise stay and be
    // deducted from that printer's spools on save. Only rows nobody has edited go; a row the
    // user added, or one from the slicer file, is never in the set.
    for (
      let i = this.filamentUsage.length - 1;
      i >= loadedFilament.length;
      i--
    ) {
      const row = this.filamentUsage.at(i);
      if (this.rowsAddedFromPrinter.has(row) && row.pristine) {
        this.filamentUsage.removeAt(i);
        this.rowsAddedFromPrinter.delete(row);
      }
    }
    this.changeDetector.markForCheck();
  }
  public HandleFilamentMeasureTypeChange(
    source: PrintFilamentSourceMeasurement
  ) {
    const newValue =
      source === PrintFilamentSourceMeasurement.Weight
        ? 'Weight'
        : source === PrintFilamentSourceMeasurement.Length
          ? 'Length'
          : 'Volume';

    // Find the last filament measure setting for the selected printer's material category
    const { materialCategoryName, userSetting } =
      this.getMeasureUserSettingForPrinterMaterial(
        this.printForm.get('printerId').value
      );

    const materialUserSettingType: UserSettingType | undefined =
      userSetting?.userSettingTypeId ??
      EditPrintDetailComponent.MATERIAL_CATEGORY_TO_USER_SETTING[
        materialCategoryName
      ];

    if (!materialUserSettingType) {
      this.loggingService.logEvent('EditPrintDetail_UnknownMaterialType', {
        materialCategoryName,
      });
      return;
    }

    void this.userSettingService
      .addOrUpdateSetting(materialUserSettingType, newValue)
      .then((setting) => {
        this.lastMaterialMeasureSettings[materialCategoryName] = setting;
      });
  }

  private SaveSettingWhenSelectedPrinterIdChanges() {
    const printerControl = this.printForm.get('printerId');
    this.previousPrinterId = printerControl.value;
    this.printerPristineBeforePick = printerControl.pristine;
    printerControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((newPrinterId: number | null) => {
        // "+ Add a printer" is an action, not a value: put the old printer back (and its
        // pristine state, which the pick just cleared), so the sentinel never reaches the saved
        // setting, the form or the leave prompt. Only a pick from the open panel opens the
        // dialog; arrow keys on the closed select step over it.
        if (newPrinterId === ADD_PRINTER_SENTINEL) {
          printerControl.setValue(this.previousPrinterId, { emitEvent: false });
          if (this.printerPristineBeforePick) {
            printerControl.markAsPristine();
          }
          if (this.printerSelectOpen) {
            void this.openAddPrinter();
          }
          return;
        }
        this.previousPrinterId = newPrinterId;
        this.printerPristineBeforePick = printerControl.pristine;

        // Save the name of the selected printer's material category. Defaults to 'material' is none is selected
        this.setMaterialCategoryNameForPrinterId(newPrinterId);

        // Save the last selected printer setting.
        void this.userSettingService
          .addOrUpdateSetting(
            UserSettingType.Prints_LastSelectedPrinterId,
            newPrinterId.toString()
          )
          .then((setting) => {
            this.lastSelectedPrinterSetting = setting;
          });
      });
  }

  private setMaterialCategoryNameForPrinterId(newPrinterId: number | null) {
    const printer = this.printers.find((p) => p.id === newPrinterId);
    this.materialCategoryNameForSelectedPrinter =
      printer?.category?.materialCategory.name ?? 'material';
  }

  private SaveSettingWhenAllowCommentsChanges() {
    this.printForm
      .get('allowComments')
      .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((allowComments: boolean) => {
        void this.userSettingService
          .addOrUpdateSetting(
            UserSettingType.Prints_LastSelectedAllowComments,
            allowComments.toString()
          )
          .then((setting) => {
            this.lastAllowCommentsSetting = setting;
          });
      });
  }

  changeDefaultViewStatus(newViewStatus: PrintViewStatus) {
    this.loggingService.logEvent('ChangedDefaultViewStatus', {
      status: newViewStatus,
    });
    void this.userSettingService
      .addOrUpdateSetting(
        UserSettingType.Prints_DefaultPrintViewStatus,
        newViewStatus.toString()
      )
      .then((setting) => {
        this.defaultPrintViewStatusSetting.set(setting);
      });
  }

  buildFormFromPrintDetail(print: PrintDetail): FormGroup<{
    id: FormControl<number | null>;
    title: FormControl<string>;
    printerId: FormControl<number | null>;
    startDate: FormControl<Date>;
    startTime: FormControl<string>;
    estimatedPrintTimeInSeconds: FormControl<string | null>;
    estimatedFilamentUsageG: FormControl<number | null>;
    printTimeInSeconds: FormControl<string | null>;
    filamentUsageG: FormControl<number | null>;
    filamentType: FormControl<string>;
    filamentUsage: FormArray<FormGroup>;
    notes: FormControl<string>;
    url: FormControl<string>;
    fileName: FormControl<string>;
    status: FormControl<PrintStatus>;
    viewStatus: FormControl<PrintViewStatus>;
    images: FormArray<FormControl<PrintImageValue>>;
    allowComments: FormControl<boolean>;
    allowFileDownloads: FormControl<boolean>;
  }> {
    const imageArray = this.formBuilder.array<FormControl<PrintImageValue>>([]);

    if (print && print.images) {
      // Sort images by displayOrder before adding to form array
      const sortedImages = print.images.toSorted(
        (a, b) => a.displayOrder - b.displayOrder
      );

      sortedImages.forEach((image) => {
        const newImage: PrintImageValue = {
          id: image.id,
          url: image.id
            ? `${environment.printLogApiUrl}/api/Prints/${print.id}/image/${image.id}`
            : image.url,
          thumbnailUrl: image.id ? apiUrl(image.thumbnailUrl) : undefined,
          file: null,
          isDefault: image.isDefault,
          displayOrder: image.displayOrder,
        };
        const newControl = this.createItem(newImage);
        imageArray.push(newControl);

        if (newImage.isDefault) {
          this.selectedImage = newControl;
          this.defaultImageIdOnLoad = image.id;
        }
      });
    }

    // Handle PrintFilament Usage
    const printFilamentUsageArray = this.formBuilder.array<FormGroup>([]);

    if (print && print.filamentUsage && print.filamentUsage.length >= 0) {
      print.filamentUsage.forEach((pf) => {
        const newFormGroup = this.GetNewFilamentUsageForm(
          pf.id,
          milligramsToGrams(pf.amountMg),
          pf.lengthInM,
          pf.volumeMl,
          pf.source,
          milligramsToGrams(pf.estimatedAmountMg),
          pf.estimatedLengthInM,
          pf.estimatedVolumeMl,
          pf.estimatedSource,
          pf.filament,
          pf.notes,
          pf.slot ?? null,
          pf.actualIsEstimate === true
        );

        printFilamentUsageArray.push(newFormGroup);
      });
    }

    // Convert the old filamentType/FilamentUsage properties into the new Filament Usage format.
    // Skip when modern filament usage records already exist to avoid duplicate entries.
    const estimatedFilamentUsageMg = print?.estimatedFilamentUsageMg ?? null;
    if (
      print &&
      printFilamentUsageArray.length === 0 &&
      (!(print.filamentType === null || print.filamentType === '') ||
        print.filamentUsageMg > 0 ||
        (estimatedFilamentUsageMg ?? 0) > 0)
    ) {
      const newFormGroup = this.GetNewFilamentUsageForm(
        EMPTY_GUID,
        milligramsToGrams(print.filamentUsageMg),
        null,
        null,
        PrintFilamentSourceMeasurement.Weight,
        milligramsToGrams(estimatedFilamentUsageMg),
        null,
        null,
        PrintFilamentSourceMeasurement.Weight,
        EditPrintDetailComponent.OTHER_FILAMENT_OPTION as FilamentSummary,
        print.filamentType
      );

      printFilamentUsageArray.push(newFormGroup);
    }

    return this.formBuilder.group({
      id: [print ? print.id : null],
      title: [print ? print.title : '', Validators.required],
      printerId: [
        print && print.printerId !== null
          ? print.printerId
          : this.lastSelectedPrinterSetting
            ? +this.lastSelectedPrinterSetting.value
            : null,
        Validators.required,
      ],
      startDate: [
        print
          ? print.startDate
            ? new Date(print.startDate)
            : new Date()
          : new Date(),
        Validators.required,
      ],
      startTime: [
        print
          ? print.startDate
            ? new Date(print.startDate).toTimeString().slice(0, 8)
            : new Date().toTimeString().slice(0, 8)
          : new Date().toTimeString().slice(0, 8),
        Validators.required,
      ],
      estimatedPrintTimeInSeconds: [
        print ? this.parseIntoString(print.estimatedPrintTimeInSeconds) : null,
      ],
      estimatedFilamentUsageG: [
        print?.estimatedFilamentUsageMg != null
          ? print.estimatedFilamentUsageMg / 1000
          : null,
        [Validators.min(0)],
      ],
      printTimeInSeconds: [
        print ? this.parseIntoString(print.printTimeInSeconds) : null,
      ],
      filamentUsageG: [
        milligramsToGrams(print?.filamentUsageMg),
        [Validators.min(0)],
      ],
      filamentType: [print ? print.filamentType : ''],
      filamentUsage: printFilamentUsageArray,
      notes: [print?.notes ?? ''],
      url: [print ? print.url : ''],
      fileName: [print?.fileName ?? ''],
      status: [print ? print.status : PrintStatus.Pending],
      viewStatus: [
        print && print.viewStatus !== null
          ? print.viewStatus
          : this.defaultPrintViewStatusSetting()
            ? +this.defaultPrintViewStatusSetting().value
            : PrintViewStatus.Private,
      ],
      images: imageArray,
      allowComments: [
        print && print.allowComments != null
          ? print.allowComments
          : this.lastAllowCommentsSetting
            ? // Settings are strings, and `!!"false"` is true.
              this.lastAllowCommentsSetting.value === 'true'
            : true,
      ],
      allowFileDownloads: new FormControl<boolean>(
        print?.allowFileDownloads ?? false,
        { nonNullable: true }
      ),
    });
  }

  private GetNewFilamentUsageForm(
    id: string,
    amountG: number | null,
    lengthInM: number | null,
    volumeMl: number | null,
    source: PrintFilamentSourceMeasurement,
    estimatedAmountG: number | null,
    estimatedLengthInM: number | null,
    estimatedVolumeMl: number | null,
    estimatedSource: PrintFilamentSourceMeasurement,
    filament: FilamentSummary | null,
    notes: string | null,
    // Not editable here; carried so a save does not drop the tool a connector recorded.
    slot: number | null = null,
    // Not editable either; carried so a save does not turn a connector's estimate into a
    // measurement (api#282). buildPrintPatch clears it when the actual figure is edited.
    actualIsEstimate = false
  ): FilamentUsageFormGroup {
    return this.formBuilder.group({
      id: this.formBuilder.control(id, { nonNullable: true }),
      amountG: this.formBuilder.control<number | null>(amountG),
      lengthInM: this.formBuilder.control<number | null>(lengthInM),
      volumeMl: this.formBuilder.control<number | null>(volumeMl),
      source: this.formBuilder.control(source, { nonNullable: true }),
      estimatedAmountG: this.formBuilder.control<number | null>(
        estimatedAmountG
      ),
      estimatedLengthInM: this.formBuilder.control<number | null>(
        estimatedLengthInM
      ),
      estimatedVolumeMl: this.formBuilder.control<number | null>(
        estimatedVolumeMl
      ),
      estimatedSource: this.formBuilder.control(estimatedSource, {
        nonNullable: true,
      }),
      filament: this.formBuilder.control<FilamentSummary | null>(filament),
      notes: this.formBuilder.control<string | null>(notes),
      slot: this.formBuilder.control<number | null>(slot),
      actualIsEstimate: this.formBuilder.control(actualIsEstimate, {
        nonNullable: true,
      }),
    });
  }

  /**
   * A connector logged this row's actual figure as the slicer's estimate (api#282), and the user
   * has not typed over it yet. Once they do, the save sends it as a measurement.
   */
  public showsEstimateHint(
    printFilamentGroup: FilamentUsageFormGroup
  ): boolean {
    const controls = printFilamentGroup.controls;
    return (
      controls.actualIsEstimate.value === true &&
      controls.amountG.pristine &&
      controls.lengthInM.pristine &&
      controls.volumeMl.pristine &&
      controls.source.pristine
    );
  }

  public getEstimatedPrice(printFilamentGroup: FilamentUsageFormGroup): string {
    const filament = printFilamentGroup.get('filament')!
      .value as FilamentSummary;
    const source = printFilamentGroup.get('estimatedSource').value;
    const weightG = printFilamentGroup.get('estimatedAmountG').value;
    const lengthM = printFilamentGroup.get('estimatedLengthInM').value;
    const volumeMl = printFilamentGroup.get('estimatedVolumeMl').value;

    // Generate cache key
    const cacheKey = this.getPriceCacheKey(
      filament?.id,
      source,
      weightG,
      lengthM,
      volumeMl,
      'estimated'
    );

    // Check cache first
    if (this.priceCache.has(cacheKey)) {
      return this.priceCache.get(cacheKey)!;
    }

    // Calculate and cache
    const defaultPrice = this.defaultFilamentPriceSetting?.value ?? null;
    const symbol = this.preferredCurrency.symbol;

    const result = this.formatFilamentPrice(
      this.printService.calculatePrintCost({
        filament,
        source,
        weightG,
        lengthM,
        volumeMl,
        currencySymbol: symbol,
        defaultFilamentPrice: defaultPrice,
      })
    );

    this.priceCache.set(cacheKey, result);
    return result;
  }

  public getActualPrice(printFilamentGroup: FilamentUsageFormGroup): string {
    const filament = printFilamentGroup.get('filament')!
      .value as FilamentSummary;
    const source = printFilamentGroup.get('source').value;
    const weightG = printFilamentGroup.get('amountG').value;
    const lengthM = printFilamentGroup.get('lengthInM').value;
    const volumeMl = printFilamentGroup.get('volumeMl').value;

    // Generate cache key
    const cacheKey = this.getPriceCacheKey(
      filament?.id,
      source,
      weightG,
      lengthM,
      volumeMl,
      'actual'
    );

    // Check cache first
    if (this.priceCache.has(cacheKey)) {
      return this.priceCache.get(cacheKey)!;
    }

    // Calculate and cache
    const defaultPrice = this.defaultFilamentPriceSetting?.value ?? null;
    const symbol = this.preferredCurrency.symbol;

    const result = this.formatFilamentPrice(
      this.printService.calculatePrintCost({
        filament,
        source,
        weightG,
        lengthM,
        volumeMl,
        currencySymbol: symbol,
        defaultFilamentPrice: defaultPrice,
      })
    );

    this.priceCache.set(cacheKey, result);
    return result;
  }

  public formatFilamentPrice(price: FilamentPrice) {
    if (price.valid) {
      let result = price.formattedPrice;
      if (price.usesDefaultPrice) {
        result += '*';
      }
      return result;
    } else {
      return (price as FilamentPriceInvalid).message;
    }
  }

  public getElectricityPreview(): ElectricityCost {
    const selectedPrinterId = this.printForm.controls.printerId.value;
    const selectedPrinter = this.printers.find(
      (p) => p.id === selectedPrinterId
    );

    const actualTimeSeconds = this.parseAsSeconds(
      this.printForm.controls.printTimeInSeconds.value
    );
    const estimatedTimeSeconds = this.parseAsSeconds(
      this.printForm.controls.estimatedPrintTimeInSeconds.value
    );
    const timeSeconds = actualTimeSeconds ?? estimatedTimeSeconds ?? null;

    return this.printService.calculateElectricityCost({
      printTimeSeconds: timeSeconds,
      kwhRate: this.defaultElectricityKwhRateSetting?.value,
      printerWattageW: selectedPrinter?.wattageW,
      defaultWattageW: this.defaultElectricityWattageSetting?.value,
      currencySymbol: this.preferredCurrency?.symbol ?? '$',
    });
  }

  public isEstimatedElectricityPreview(): boolean {
    const actualTimeSeconds = this.parseAsSeconds(
      this.printForm.controls.printTimeInSeconds.value
    );
    return !actualTimeSeconds || actualTimeSeconds <= 0;
  }

  // We will create multiple form controls inside defined form controls photos.
  /** Loads the photos of the print being copied into this new one, by value. */
  private copyPhotos(copied: CopiedPhotos | undefined): void {
    this.photoCopy?.unsubscribe();
    this.saveOncePhotosAreCopied = false;
    if (this.copyingPhotos()) {
      this.copyingPhotos.set(false);
      this.copyingPhotosNotice.stop();
    }
    if (!copied?.images.length) {
      return;
    }

    this.copyingPhotos.set(true);
    this.copyingPhotosNotice.start();
    this.photoCopy = forkJoin(
      copied.images.map((image) =>
        this.printService.getPrintImage(copied.printId, image.id).pipe(
          catchError(() => of('')),
          map((url) => ({ url, isDefault: image.isDefault }))
        )
      )
    ).subscribe((photos) => {
      photos
        // '' is a photo that could not be fetched. Uploading that would fail after the new
        // print was created, so the copy goes without it.
        .filter(({ url }) => url !== '')
        .forEach(({ url, isDefault }, displayOrder) => {
          const control = this.createItem({
            id: undefined,
            url,
            file: null,
            isDefault,
            displayOrder,
          });
          this.images.push(control);
          if (isDefault || !this.selectedImage) {
            this.selectedImage = control;
          }
        });
      this.updateCachedImagesForStrip();
      this.syncSelectedImageIndex();
      this.copyingPhotos.set(false);
      this.copyingPhotosNotice.stop();
      this.changeDetector.markForCheck();

      if (this.saveOncePhotosAreCopied) {
        this.saveOncePhotosAreCopied = false;
        this.onSubmit();
      }
    });
  }

  createItem(data: PrintImageValue): FormControl<PrintImageValue> {
    const newItem = this.formBuilder.control(data);

    return newItem;
  }

  detectFiles(event: Event) {
    const target = event.target as HTMLInputElement;
    const files = target.files;
    if (files) {
      const currentCount = this.images.length;
      const maxAllowed = this.maxImages() - currentCount;

      if (maxAllowed <= 0) {
        if (this.subscriptionService.isPro()) {
          this.toastr.warning(
            `Maximum ${this.maxImages()} images allowed`,
            'Limit Reached'
          );
        } else {
          this.toastr.info(this.freeImageLimitMessage(), 'Image Limit Reached');
          this.loggingService.logEvent('EditPrint_ImageLimitUpgradePrompt', {
            currentCount: this.images.length,
            maxImages: this.maxImages(),
          });
        }
        return;
      }

      const filesToProcess = Array.from(files).slice(0, maxAllowed);

      for (const file of filesToProcess) {
        if (!file.type.match(/image.*/)) {
          this.toastr.error(
            'Please select an image.',
            'Selected file is not an Image'
          );
          continue;
        }

        const reader = new FileReader();
        reader.onload = (e: any) => {
          const maxOrder = this.images.controls.reduce(
            (max, ctrl) => Math.max(max, ctrl.value.displayOrder ?? -1),
            -1
          );

          const newItem = this.createItem({
            file,
            url: e.target.result, // Base64 string for preview image
            isDefault: this.images.length === 0,
            id: undefined,
            displayOrder: maxOrder + 1,
          });

          newItem.markAllAsTouched();
          newItem.markAsDirty();
          this.images.push(newItem);
          this.updateCachedImagesForStrip();

          if (!this.selectedImage) {
            this.selectedImage = newItem;
          }
          this.changeDetector.markForCheck();
        };
        reader.readAsDataURL(file);
      }
    }
    target.value = '';
  }

  onImagesReordered(event: {
    previousIndex: number;
    currentIndex: number;
  }): void {
    const { previousIndex, currentIndex } = event;

    // Get all current form values to preserve data
    const allValues = this.images.controls.map((ctrl) => ctrl.getRawValue());

    // Reorder the values array
    const reorderedValues = [...allValues];
    const [movedValue] = reorderedValues.splice(previousIndex, 1);
    reorderedValues.splice(currentIndex, 0, movedValue);

    // Update displayOrder for all values
    reorderedValues.forEach((value, index) => {
      value.displayOrder = index;
    });

    // Rebuild the FormArray with reordered values
    // Clear existing controls
    while (this.images.length > 0) {
      this.images.removeAt(0);
    }

    // Add controls back in new order
    reorderedValues.forEach((value) => {
      this.images.push(this.createItem(value));
    });

    this.images.markAsDirty();
    this.updateCachedImagesForStrip();
    this.syncSelectedImageIndex();
  }

  onDefaultChanged(image: ThumbnailImage): void {
    const control = this.images.controls.find(
      (c) => c.value.id === image.id || c.value.url === image.url
    );

    if (!control) {
      return;
    }

    // Clear existing default - must preserve all other properties when patching
    this.images.controls.forEach((ctrl) => {
      if (ctrl.value.isDefault) {
        ctrl.setValue({ ...ctrl.value, isDefault: false });
      }
    });

    // Set new default - must preserve all other properties when patching
    control.setValue({ ...control.value, isDefault: true });
    this.selectedImage = control;

    this.images.markAsDirty();
    this.updateCachedImagesForStrip();
  }

  onImageDeleted(image: ThumbnailImage): void {
    const index = this.images.controls.findIndex(
      (c) => c.value.id === image.id || c.value.url === image.url
    );
    if (index === -1) return;

    const control = this.images.at(index);
    const wasDefault = control.value.isDefault;

    // Track for API deletion if existing image
    if (control.value.id) {
      this.imageIdsToDelete.push(control.value.id);
    }

    this.images.removeAt(index);

    // If deleted was default, promote next image
    if (wasDefault && this.images.length > 0) {
      const nextDefault = this.images.at(0);
      nextDefault.setValue({ ...nextDefault.value, isDefault: true });
      this.selectedImage = nextDefault;
    } else if (this.images.length === 0) {
      this.selectedImage = null;
    }

    this.images.markAsDirty();
    this.updateCachedImagesForStrip();
    this.syncSelectedImageIndex();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.copyingPhotos() && this.images.length < this.maxImages()) {
      this.isDragOver = true;
    }
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (
      !event.relatedTarget ||
      !(event.currentTarget as Element).contains(event.relatedTarget as Node)
    ) {
      this.isDragOver = false;
    }
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = false;

    const files = event.dataTransfer?.files;
    if (files && !this.copyingPhotos()) {
      this.processDroppedFiles(files);
    }
  }

  private processDroppedFiles(files: FileList): void {
    const currentCount = this.images.length;
    const maxAllowed = this.maxImages() - currentCount;

    if (maxAllowed <= 0) {
      if (this.subscriptionService.isPro()) {
        this.toastr.warning(
          `Maximum ${this.maxImages()} images allowed`,
          'Limit Reached'
        );
      } else {
        this.toastr.info(this.freeImageLimitMessage(), 'Image Limit Reached');
        this.loggingService.logEvent('EditPrint_ImageLimitUpgradePrompt', {
          currentCount: this.images.length,
          maxImages: this.maxImages(),
        });
      }
      return;
    }

    const filesToProcess = Array.from(files).slice(0, maxAllowed);

    for (const file of filesToProcess) {
      if (!file.type.match(/image.*/)) {
        this.toastr.error(`${file.name} is not an image`, 'Invalid File');
        continue;
      }

      const reader = new FileReader();
      reader.onload = (e: any) => {
        const maxOrder = this.images.controls.reduce(
          (max, ctrl) => Math.max(max, ctrl.value.displayOrder ?? -1),
          -1
        );

        const newItem = this.createItem({
          file,
          url: e.target.result,
          isDefault: this.images.length === 0,
          displayOrder: maxOrder + 1,
        });
        newItem.markAllAsTouched();
        newItem.markAsDirty();
        this.images.push(newItem);
        this.updateCachedImagesForStrip();

        if (!this.selectedImage) {
          this.selectedImage = newItem;
        }
        this.changeDetector.markForCheck();
      };
      reader.readAsDataURL(file);
    }
  }

  /**
   * Update the cached images for strip. Called whenever images change.
   * This is separate from the template to prevent re-creation during change detection.
   */
  private updateCachedImagesForStrip(): void {
    this.cachedImagesForStrip = this.images.controls
      .map((ctrl, index) => ({
        id: ctrl.value.id,
        url: ctrl.value.url,
        thumbnailUrl: ctrl.value.thumbnailUrl,
        isDefault: ctrl.value.isDefault,
        displayOrder: ctrl.value.displayOrder,
        _index: index, // Keep track of original index for stable sorting
      }))
      .sort((a, b) => {
        const orderA = a.displayOrder ?? a._index;
        const orderB = b.displayOrder ?? b._index;
        if (orderA !== orderB) return orderA - orderB;
        // Stable sort: if displayOrder is the same, use original index
        return a._index - b._index;
      })
      .map(({ _index, ...item }) => item); // Remove _index from final array
  }

  getImagesForStrip(): ThumbnailImage[] {
    return this.cachedImagesForStrip;
  }

  /**
   * Recalculate selectedImageIndex to match the current position of selectedImage
   * in cachedImagesForStrip. Called after reorder or delete operations.
   */
  private syncSelectedImageIndex(): void {
    const selId = this.selectedImage?.value.id;
    const selUrl = this.selectedImage?.value.url;
    const idx = this.cachedImagesForStrip.findIndex(
      (i) => (selId !== undefined && i.id === selId) || i.url === selUrl
    );
    this.selectedImageIndex = idx === -1 ? 0 : idx;
  }

  onThumbnailSelected(image: ThumbnailImage): void {
    const control = this.images.controls.find(
      (c) =>
        (image.id !== undefined && c.value.id === image.id) ||
        c.value.url === image.url
    );
    if (control) {
      this.selectedImage = control;
      this.selectedImageIndex = this.getImagesForStrip().findIndex(
        (i) =>
          (image.id !== undefined && i.id === image.id) || i.url === image.url
      );
    }
  }

  onCarouselIndexChange(index: number): void {
    this.selectedImageIndex = index;
    const image = this.getImagesForStrip()[index];
    if (!image) return;
    const control = this.images.controls.find(
      (c) =>
        (image.id !== undefined && c.value.id === image.id) ||
        c.value.url === image.url
    ) as FormControl<PrintImageValue>;
    if (control) {
      this.selectedImage = control;
    }
  }

  /**
   * Upload new images for a print
   */
  private uploadImages(
    printId: number,
    newImages: FormControl<PrintImageValue>[]
  ): Observable<PrintDetail> {
    if (newImages.length === 0) {
      return of({ id: printId } as PrintDetail);
    }

    // Sort by displayOrder to ensure correct sequence
    const sortedImages = newImages.toSorted(
      (a, b) => (a.value.displayOrder ?? 0) - (b.value.displayOrder ?? 0)
    );

    // Deferred, so a data URL that cannot be read fails this stream rather than throwing.
    const imagesToUpload = sortedImages.map((image) =>
      defer(() =>
        image.value.file !== null && image.value.file !== undefined
          ? this.printService.uploadPrintImage(
              printId,
              image.value.file,
              image.value.isDefault ?? false
            )
          : // otherwise, assume its a new image from a data url:
            this.printService.uploadPrintImageFromDataUrl(
              printId,
              image.value.url,
              image.value.isDefault ?? false
            )
      ).pipe(
        // Each photo takes its id as soon as it is uploaded, so when a later one fails, Save
        // again uploads only the photos still without one.
        tap((response: any) => {
          if (response && response.id !== undefined) {
            image.setValue({ ...image.value, id: response.id });
          }
        })
      )
    );

    // Upload images sequentially to preserve displayOrder
    return concat(...imagesToUpload).pipe(
      toArray(),
      map(() => ({ id: printId }) as PrintDetail)
    );
  }

  /**
   * Set a different image as default if selected
   */
  private setDefaultImage(
    printId: number,
    imageId: number | null
  ): Observable<PrintDetail> {
    if (!imageId) {
      return of({ id: printId } as PrintDetail);
    }

    return this.printService
      .setImageAsDefault(printId, imageId)
      .pipe(map(() => ({ id: printId }) as PrintDetail));
  }

  /**
   * Delete images marked for deletion
   */
  private deleteImages(printId: number): Observable<PrintDetail> {
    if (this.imageIdsToDelete.length === 0) {
      return of({ id: printId } as PrintDetail);
    }

    const imagesToDelete = this.imageIdsToDelete.map((imageId) => {
      return this.printService.deleteImage(printId, imageId);
    });

    return forkJoin(imagesToDelete).pipe(
      take(1),
      map(() => ({ id: printId }) as PrintDetail)
    );
  }

  /**
   * Reorder images if there are images with IDs
   */
  private reorderImages(printId: number): Observable<PrintDetail> {
    const imagesToReorder = this.images.controls
      .filter((c) => c.value.id)
      .map((c) => ({
        imageId: c.value.id,
        displayOrder: c.value.displayOrder,
      }));

    if (imagesToReorder.length === 0) {
      return of({ id: printId } as PrintDetail);
    }

    return this.printService
      .reorderImages(printId, imagesToReorder)
      .pipe(map(() => ({ id: printId }) as PrintDetail));
  }

  onSubmit() {
    this.saving.set(true);

    // Validate form. Re-run every validator first: one a template input attached leaves with
    // that input (a usage row switching measure), but the control keeps the status it judged.
    revalidateAll(this.printForm);
    this.printForm.markAllAsTouched();
    if (!this.printForm.valid) {
      this.saving.set(false);
      const missingPrinter = this.isMissingFirstPrinter();
      this.printerRequiredShown.set(missingPrinter);
      if (missingPrinter) {
        this.loggingService.logEvent('EditPrintDetail_PrinterRequired');
      }
      this.focusFirstInvalidControl();
      return;
    }

    if (this.copyingPhotos()) {
      // Saving now would leave the photos behind. `saving` stays on, so the button spins.
      this.saveOncePhotosAreCopied = true;
      return;
    }

    // Extract print data
    const newPrint = this.getPrintFromForm();
    const newImages = this.images.controls.filter(
      (control) => control.value.id === undefined || control.value.id === null
    );
    const newDefaultImageId = this.getNewDefaultImageId();

    // Choose save method and execute pipeline
    const savePrint: Observable<{ id: number }> =
      newPrint.id === null
        ? this.printService
            .addPrint(newPrint)
            .pipe(tap((created) => this.recordCreatedPrint(newPrint, created)))
        : this.saveChanges(newPrint.id, newPrint);

    // Set once the print itself is saved, so a failure after it (a photo) is not reported as
    // the print not being saved.
    let printSaved = false;
    savePrint
      .pipe(
        tap(() => (printSaved = true)),
        mergeMap((print) => this.uploadImages(print.id, newImages)),
        mergeMap((print) => this.setDefaultImage(print.id, newDefaultImageId)),
        mergeMap((print) => this.deleteImages(print.id)),
        mergeMap((print) => this.reorderImages(print.id))
      )
      .subscribe({
        next: () => this.handleSaveSuccess(newPrint),
        error: (err) => this.handleSaveError(err, newPrint, printSaved),
      });
  }

  /**
   * A new print exists from here on, even if a photo step after it fails. The form takes its id,
   * and what was sent becomes what the form loaded, so Save again patches this print (with only
   * what changed since) instead of creating a second one and deducting the spools twice.
   */
  private recordCreatedPrint(
    sent: Omit<PrintDetail, 'comments'>,
    created: { id: number; projectId?: string | null }
  ): void {
    this.createdPrintId = created.id;
    this.printForm.controls.id.setValue(created.id);
    if (created.projectId) {
      // The API created the new project with the print; a retry must not create another.
      this.pendingProjectSelection = {
        type: 'existing',
        projectId: created.projectId,
        projectName: sent.newProjectName ?? '',
      };
    }
    this.printOnLoad = {
      ...sent,
      id: created.id,
      projectId:
        this.pendingProjectSelection?.type === 'existing'
          ? this.pendingProjectSelection.projectId
          : sent.projectId,
      newProjectName: undefined,
    };
  }

  /**
   * The form's own reading of the print it loaded, so that a value the form merely reformats
   * compares equal on save. The one exception is a start date the print did not have: the form
   * shows "now" in its place, and saving keeps what the user saw, as the full save always did.
   */
  private readPrintOnLoad(
    print: PrintDetail | null
  ): Omit<PrintDetail, 'comments'> | null {
    if (print?.id == null) {
      return null;
    }
    const onLoad = this.getPrintFromForm();
    if (!print.startDate) {
      onLoad.startDate = null;
    }
    return onLoad;
  }

  /**
   * Saves an existing print with PATCH, sending only the fields that differ from what the form
   * loaded (#263). A full PUT would send back the status, duration and usage the form loaded,
   * reverting whatever a connector, another tab or the mobile app wrote since. Fields the user
   * did edit are last-writer-wins.
   */
  private saveChanges(
    printId: number,
    edited: Omit<PrintDetail, 'comments'>
  ): Observable<{ id: number }> {
    return this.createPendingProject(edited).pipe(
      mergeMap((resolved) => {
        const patch = buildPrintPatch(
          this.printOnLoad ?? this.printDetail!,
          resolved
        );
        const save: Observable<{ id: number }> =
          Object.keys(patch).length === 0
            ? of({ id: printId })
            : this.printService.patchPrint(printId, patch);
        // Saved: if a photo step fails next, Save again sends only what changed after this.
        return save.pipe(tap(() => (this.printOnLoad = resolved)));
      })
    );
  }

  /**
   * PATCH can only assign an existing project, so a new one is created first. The selection then
   * points at it, so a retry after a failed save assigns it instead of creating a second one.
   */
  private createPendingProject(
    edited: Omit<PrintDetail, 'comments'>
  ): Observable<Omit<PrintDetail, 'comments'>> {
    const newProjectName = edited.newProjectName?.trim();
    if (!newProjectName) {
      return of(edited);
    }

    return this.projectService
      .createProject({
        name: newProjectName,
        status: ProjectStatus.InProgress,
        viewStatus: ProjectViewStatus.Private,
        startDateOverride: null,
        finishDateOverride: null,
      })
      .pipe(
        map((project) => {
          this.pendingProjectSelection = {
            type: 'existing',
            projectId: project.id,
            projectName: project.name,
          };
          return {
            ...edited,
            projectId: project.id,
            newProjectName: undefined,
          };
        })
      );
  }

  /**
   * Focuses the first invalid field on the page, which shows its error. A usage row's fields
   * share names across rows, so this goes by the `ng-invalid` class Angular puts on each one
   * rather than by name. A control with no field on the page cannot show an error, so the user
   * is told instead of Submit doing nothing.
   */
  private focusFirstInvalidControl(): void {
    const host = this.el.nativeElement as HTMLElement;
    const field = host.querySelector<HTMLElement>(
      '[formcontrolname].ng-invalid'
    );
    if (field) {
      field.focus();
      return;
    }

    // No printers: the printer select is replaced by the add-printer block, whose error
    // (printerRequiredShown) says why the print was not saved. Send the user to its button.
    if (this.isMissingFirstPrinter()) {
      host.querySelector<HTMLElement>('.add-first-printer button')?.focus();
      return;
    }

    const fields = invalidControlPaths(this.printForm);
    this.loggingService.logEvent('EditPrintDetail_HiddenFieldInvalid', {
      fields: fields.join(', '),
    });
    this.toastr.error(
      `Your print wasn't saved: a field that isn't shown has an invalid value (${fields.join(', ')}).`,
      'Save failed'
    );
  }

  /**
   * Get the new default image ID if it changed
   */
  private getNewDefaultImageId(): number | null {
    const selectedDefaultImage = this.images.controls.find(
      (control) => control.value.isDefault
    );

    if (
      selectedDefaultImage &&
      selectedDefaultImage.value.id !== undefined &&
      selectedDefaultImage.value.id !== this.defaultImageIdOnLoad
    ) {
      return selectedDefaultImage.value.id;
    }

    return null;
  }

  /**
   * Handle successful save
   */
  private handleSaveSuccess(newPrint: Omit<PrintDetail, 'comments'>): void {
    // A retry after a photo failed is still the save of the print this form created.
    if (newPrint.id === null || newPrint.id === this.createdPrintId) {
      this.afterNewPrintSaved();
    }

    // Submit keeps spinning until the print list has loaded; it stops only if the navigation
    // does not happen, since this page then stays open.
    this.printForm.markAsPristine();
    this.router.navigate(['/prints']).then(
      (navigated) => {
        if (!navigated) {
          this.saving.set(false);
        }
        this.toastr.success('Save successful!');
      },
      (err) => {
        this.saving.set(false);
        this.toastr.success('Save successful!');
        this.loggingService.logException(err);
      }
    );
  }

  /** Bound to the printer select's `openedChange`. */
  onPrinterSelectOpenedChange(open: boolean): void {
    this.printerSelectOpen = open;
    if (open) {
      this.printerPristineBeforePick = this.printForm.get('printerId').pristine;
    }
  }

  /**
   * Opens the quick-add printer dialog. A saved printer joins the select and becomes the
   * selected one; nothing else on the form changes, so a slicer hand-off keeps its fields.
   * The onboarding status (prefetched for a new print) is waited on for at most
   * ONBOARDING_LOOKUP_TIMEOUT_MS; past that the dialog opens without the email notice.
   */
  async openAddPrinter(options?: { initialModelId?: string }): Promise<void> {
    if (this.addPrinterDialogOpen) {
      return;
    }
    this.addPrinterDialogOpen = true;
    const initialModelId = options?.initialModelId;
    try {
      const status = await withTimeout(
        this.onboardingService.status(),
        INELIGIBLE_STATUS,
        ONBOARDING_LOOKUP_TIMEOUT_MS
      );
      openQuickAddPrinterDialog(this.dialog, {
        source: 'print-form',
        showEmailNotice: status.onboardingEligible,
        ...(initialModelId ? { initialModelId } : {}),
      })
        .afterClosed()
        .subscribe((printer) => {
          this.addPrinterDialogOpen = false;
          if (printer) {
            const detected = this.detectedPrinterHint();
            if (detected && printer.catalogModelId === detected.id) {
              this.loggingService.logEvent('PrintForm_DetectedPrinterAdded');
              this.detectedPrinterHint.set(null);
            }
            this.selectAddedPrinter(printer.id);
          }
        });
    } catch (error) {
      this.addPrinterDialogOpen = false;
      this.loggingService.logException(
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /** The hint's "Add it": quick add with the detected model preselected. */
  addDetectedPrinter(): void {
    const model = this.detectedPrinterHint();
    if (model) {
      void this.openAddPrinter({ initialModelId: model.id });
    }
  }

  /**
   * A new print from a slicer file that names its printer (spec section 8.2): asks the catalog
   * which model each of the file's names is, in order, until one matches, then preselects the
   * user's newest active printer of that model, or offers to add one. One 3000 ms budget covers
   * the whole sequence. Silent on no match, an error or a timeout. A preselect sets the printer
   * and, while the usage rows are untouched, refills them from that printer's loaded filament,
   * as a manual printer change does. Nothing else changes: it leaves a printer the user picked
   * in the meantime alone and does not save the choice as the last selected printer.
   */
  private detectSlicerPrinter(
    names: string[],
    print: PrintDetail | null
  ): void {
    if (names.length === 0 || print?.printerId != null) {
      return;
    }
    const control = this.printForm.controls.printerId;
    const printerIdBefore = control.value;

    this.firstCatalogMatch(names, 0)
      .pipe(
        switchMap((found) => this.resolveDetectedPrinter(found)),
        take(1),
        timeout({ first: PRINTER_DETECTION_TIMEOUT_MS }),
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((detected) => {
        if (!detected) {
          return;
        }
        if (detected.owned) {
          const userChosePrinter =
            control.dirty ||
            this.addPrinterDialogOpen ||
            control.value !== printerIdBefore;
          if (userChosePrinter) {
            return;
          }
          // No event: the valueChanges handlers would save this as the last selected printer.
          control.setValue(detected.owned.id, { emitEvent: false });
          this.previousPrinterId = detected.owned.id;
          this.setMaterialCategoryNameForPrinterId(detected.owned.id);
          if (this.canRefillUsageFromPrinter()) {
            this.refillUsageFromLoadedFilament(detected.owned.id);
          }
          this.changeDetector.markForCheck();
        } else {
          this.detectedPrinterHint.set(detected.model);
        }
        this.loggingService.logEvent('PrintForm_PrinterDetected', {
          confidence: detected.match.confidence,
          owned: detected.owned !== null,
          candidate: detected.candidate,
        });
      });
  }

  /**
   * The catalog match for the first of `names` (from `index` on) that has one, with that name's
   * index. A no match or a failed request moves on to the next name; null when none match.
   */
  private firstCatalogMatch(
    names: string[],
    index: number
  ): Observable<{ match: PrinterModelMatch; candidate: number } | null> {
    if (index >= names.length) {
      return of(null);
    }
    return this.printerCatalog.match(names[index]).pipe(
      take(1),
      defaultIfEmpty(null),
      catchError(() => of(null)),
      switchMap((match) =>
        match
          ? of({ match, candidate: index })
          : this.firstCatalogMatch(names, index + 1)
      )
    );
  }

  private resolveDetectedPrinter(
    found: { match: PrinterModelMatch; candidate: number } | null
  ): Observable<{
    match: PrinterModelMatch;
    candidate: number;
    owned: PrinterSummary | null;
    model: PrinterModel | null;
  } | null> {
    if (!found) {
      return of(null);
    }
    const { match, candidate } = found;
    const owned = this.newestActivePrinterOfModel(match.id);
    if (owned) {
      return of({ match, candidate, owned, model: null });
    }
    return this.printerCatalog
      .get(match.id)
      .pipe(
        map((model) =>
          model ? { match, candidate, owned: null, model } : null
        )
      );
  }

  /**
   * Printer summaries carry no timestamp, so "most recently updated" falls back to the highest
   * id, the most recently created.
   */
  private newestActivePrinterOfModel(modelId: string): PrinterSummary | null {
    const candidates = this.printers.filter(
      (p) => p.isActive && p.catalogModelId === modelId
    );
    if (candidates.length === 0) {
      return null;
    }
    return candidates.reduce((a, b) => (b.id > a.id ? b : a));
  }

  /** The user has no printers yet, so the printer the print needs can't be picked. */
  private isMissingFirstPrinter(): boolean {
    return (
      this.printers.length === 0 && this.printForm.get('printerId').invalid
    );
  }

  private selectAddedPrinter(printerId: number): void {
    const select = () => {
      this.printerRequiredShown.set(false);
      this.printForm.get('printerId').setValue(printerId);
      this.changeDetector.markForCheck();
    };
    this.printerService
      .getCurrentUserPrinterSummaries(1, 100, undefined, false)
      .subscribe({
        next: (page) => {
          this.printers = page.items;
          this.buildPrinterLabelCache();
          const detected = this.detectedPrinterHint();
          if (detected && this.newestActivePrinterOfModel(detected.id)) {
            this.detectedPrinterHint.set(null);
          }
          select();
        },
        // The printer was saved; select it even though the list could not be refreshed.
        error: (error) => {
          this.loggingService.logException(error);
          select();
        },
      });
  }

  /** `?onboarding=1` on a new print: a starter title and the printer just added (the newest). */
  private applyOnboardingDefaults(print: PrintDetail | null): void {
    if (!this.onboardingMode()) {
      return;
    }
    const title = this.printForm.get('title');
    if (!title.value) {
      title.setValue('My first print');
    }
    if (print?.printerId == null && this.printers.length > 0) {
      const newest = Math.max(...this.printers.map((p) => p.id));
      this.printForm.get('printerId').setValue(newest);
    }
  }

  /** Reads once whether this user already had a first print, for the conversion on save. */
  private loadHadFirstPrint(): void {
    if (this.firstPrintLookupStarted) {
      return;
    }
    this.firstPrintLookupStarted = true;
    this.achievementService
      .me()
      .pipe(take(1))
      .subscribe({
        next: (me) => {
          this.hadFirstPrint = OnboardingService.hasEarned(
            me,
            GETTING_STARTED_KEYS.print
          );
        },
        error: () => {
          this.hadFirstPrint = null;
        },
      });
  }

  /** Conversion, tutorial_complete and the welcome flow's finish, after a new print saves. */
  private afterNewPrintSaved(): void {
    const hadFirstPrint = this.hadFirstPrint;
    // Unknown (null) keeps firing, as before this lookup existed.
    if (hadFirstPrint !== true) {
      this.analyticsService.emitConversion(
        environment.googleAds.trafficSearchConversion
      );
    }
    if (hadFirstPrint === false) {
      void this.onboardingService.status().then((status) => {
        if (status.onboardingEligible) {
          this.analyticsService.eventEmitter(
            'tutorial_complete',
            'engagement',
            'tutorial_complete'
          );
        }
      });
    }
    // A no-op for ineligible users; failures are logged and swallowed by the service.
    void this.onboardingService.markWelcomeFinished();
  }

  /**
   * Handle save error
   */
  private handleSaveError(
    err: any,
    newPrint: Omit<PrintDetail, 'comments'>,
    printSaved = false
  ): void {
    this.saving.set(false);
    // Without this a rejected save only stopped the spinner, and looked like nothing happened.
    if (printSaved) {
      // The print exists; only a photo step failed. Saying it wasn't saved invited a retry
      // that, for a new print, used to create a duplicate.
      this.toastr.error(
        'Your print was saved, but its photos were not. Save again to retry them.',
        'Photos not saved'
      );
    } else {
      this.toastr.error(
        "Your print wasn't saved. Check the form and try again.",
        'Save failed'
      );
    }
    // Log only an allowlisted, non-sensitive diagnostic summary. Never serialize
    // the full print object: fields like notes, title, url and fileName can contain
    // private user content and would otherwise leak into telemetry (#leak).
    this.loggingService.logTrace('PrintErr: print save failed', {
      operation: newPrint.id === null ? 'create' : 'update',
      printSaved,
      printId: newPrint.id,
      printerId: newPrint.printerId,
      status: newPrint.status,
      viewStatus: newPrint.viewStatus,
      filamentType: newPrint.filamentType,
      filamentUsageCount: newPrint.filamentUsage?.length ?? 0,
      imageCount: newPrint.images?.length ?? 0,
      hasNotes: !!newPrint.notes,
      hasUrl: !!newPrint.url,
      hasFileName: !!newPrint.fileName,
    });
    this.loggingService.logException(err);
  }

  handleClose() {
    this.router.navigate(['/prints']);
  }

  onProjectSelected(selection: ProjectSelection | null): void {
    this.pendingProjectSelection = selection;
  }

  /**
   * Helper function to convert empty strings to null for numeric fields
   */
  private parseNumericValue(value: any): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const parsed = +value;
    return isNaN(parsed) ? null : parsed;
  }

  getPrintFromForm(): Omit<PrintDetail, 'comments'> {
    const existingPrintImages: PrintImage[] = this.images.controls
      .filter((control) => control.value.id !== undefined)
      .map((control, index) => {
        return {
          id: control.value.id,
          isDefault: control.value.isDefault ?? false,
          displayOrder: control.value.displayOrder ?? index,
          url: null,
        };
      });

    const filamentUsage = this.filamentUsage.controls.map((printFilament) => {
      const estimatedAmountG = this.parseNumericValue(
        printFilament.get('estimatedAmountG').value
      );
      const amountG = this.parseNumericValue(
        printFilament.get('amountG').value
      );

      const newPf: PrintFilamentSummaryDto = {
        id: printFilament.get('id').value ?? EMPTY_GUID,
        estimatedAmountMg:
          estimatedAmountG !== null
            ? Math.round(estimatedAmountG * 1000)
            : null,
        estimatedLengthInM: this.parseNumericValue(
          printFilament.get('estimatedLengthInM').value
        ),
        estimatedVolumeMl: this.parseNumericValue(
          printFilament.get('estimatedVolumeMl').value
        ),
        estimatedSource: printFilament.get('estimatedSource').value,
        filament: printFilament.get('filament')?.value,
        amountMg: amountG !== null ? Math.round(amountG * 1000) : null,
        lengthInM: this.parseNumericValue(printFilament.get('lengthInM').value),
        volumeMl: this.parseNumericValue(printFilament.get('volumeMl').value),
        source: printFilament.get('source').value,
        notes: printFilament.get('notes').value,
        slot: printFilament.get('slot')?.value ?? null,
        actualIsEstimate: printFilament.get('actualIsEstimate')?.value === true,
      };

      return newPf;
    });

    /** Check if the Other Filament Option is in use. If so, then save it into the dedicated fields. */
    // const filamentUsageWithOtherOption = this.filamentUsage.controls.find(
    //   (f) => f.get('filament').value === EditPrintDetailComponent.OTHER_FILAMENT_OPTION
    // );

    const print: Omit<PrintDetail, 'comments'> = {
      id: this.printForm.controls.id.value,
      estimatedFilamentUsageMg: null,
      estimatedPrintTimeInSeconds: this.parseAsSeconds(
        this.printForm.controls.estimatedPrintTimeInSeconds.value
      ),
      filamentType: null,
      filamentUsageMg: null,
      filamentUsage,
      notes: this.printForm.controls.notes.value,
      printTimeInSeconds: this.parseAsSeconds(
        this.printForm.controls.printTimeInSeconds.value
      ),
      printerId: this.printForm.controls.printerId.value,
      startDate: this.getCombinedStartDateTime(),
      status: this.printForm.controls.status.value,
      viewStatus: this.printForm.controls.viewStatus.value,
      title: this.printForm.controls.title.value,
      url: this.printForm.controls.url.value,
      fileName: this.printForm.controls.fileName.value,
      images: existingPrintImages,
      createdByUserId: null,
      allowComments: this.printForm.controls.allowComments.value,
      allowFileDownloads: this.printForm.controls.allowFileDownloads.value,
      // Not a form field: carried from the resolved print so a slicer upload keeps its origin.
      curaSettingId: this.printDetail?.curaSettingId,
    };

    if (this.pendingProjectSelection?.type === 'existing') {
      print.projectId = this.pendingProjectSelection.projectId;
      print.newProjectName = undefined;
    } else if (this.pendingProjectSelection?.type === 'new') {
      print.newProjectName = this.pendingProjectSelection.newProjectName;
      print.projectId = undefined;
    }

    return print;
  }

  parseAsSeconds(input: string): number | null {
    return parseDurationAsSeconds(input);
  }

  parseIntoString(seconds: number | null): string {
    if (seconds == null) {
      return '';
    }

    const days = Math.floor(seconds / 86_400);
    const hours = Math.floor((seconds % 86_400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    let result = '';
    if (days > 0) result += `${days}d `;
    if (hours > 0) result += `${hours}h `;
    if (minutes > 0) result += `${minutes}m `;
    if (secs > 0) result += `${secs}s `;
    return result;
  }

  /**
   * Get printer label from cache for performance.
   * Called in template loops, so caching prevents recalculation on every change detection.
   */
  getPrinterLabel(printer: PrinterSummary): string {
    return this.printerLabelCache.get(printer.id) ?? '';
  }

  public addNewFilamentUsage() {
    const defaultMaterialType = this.getDefaultMeasureTypeForSelectedPrinter(
      this.printForm.get('printerId').value
    );

    const newFormGroup = this.GetNewFilamentUsageForm(
      EMPTY_GUID,
      0,
      0,
      0,
      defaultMaterialType,
      0,
      0,
      0,
      defaultMaterialType,
      null,
      ''
    );

    this.filamentUsage.push(newFormGroup);
  }

  public searchFilament(filamentControl: AbstractControl) {
    const material = this.printers.find(
      (p) => p.id === this.printForm.get('printerId').value
    )?.category?.materialCategory.nickname;

    const dialogRef = this.dialog.open(FilamentSearchModalComponent, {
      data: {
        otherFilamentOption: EditPrintDetailComponent.OTHER_FILAMENT_OPTION,
        filterByMaterialCategory: material,
      },
      height: '90svh',
      width: '95vw',
      maxWidth: '100vw',
    });

    dialogRef.componentInstance.dialogRef
      .afterClosed()
      .subscribe((filament) => {
        if (filament) {
          if (filament === EditPrintDetailComponent.OTHER_FILAMENT_OPTION) {
            filamentControl.setValue(null);
          } else {
            filamentControl.setValue(filament);
          }
          this.changeDetector.markForCheck();
        }
      });
  }

  public removeFilament(index: number) {
    const filamentFormGroup = this.filamentUsage.at(
      index
    ) as FilamentUsageFormGroup;

    // Check if the filament has any non-zero data
    const hasNonZeroData =
      (filamentFormGroup.get('amountG')?.value &&
        filamentFormGroup.get('amountG')?.value > 0) ||
      (filamentFormGroup.get('lengthInM')?.value &&
        filamentFormGroup.get('lengthInM')?.value > 0) ||
      (filamentFormGroup.get('volumeMl')?.value &&
        filamentFormGroup.get('volumeMl')?.value > 0) ||
      (filamentFormGroup.get('estimatedAmountG')?.value &&
        filamentFormGroup.get('estimatedAmountG')?.value > 0) ||
      (filamentFormGroup.get('estimatedLengthInM')?.value &&
        filamentFormGroup.get('estimatedLengthInM')?.value > 0) ||
      (filamentFormGroup.get('estimatedVolumeMl')?.value &&
        filamentFormGroup.get('estimatedVolumeMl')?.value > 0) ||
      (filamentFormGroup.get('notes')?.value &&
        filamentFormGroup.get('notes')?.value.trim() !== '');

    if (hasNonZeroData) {
      const dialogRef = openSimpleDialog(
        this.dialog,
        {
          title: 'Remove Filament Record?',
          body: 'Are you sure? This filament record has usage data that will be lost.',
          yesText: 'Delete',
          yesColor: 'warn',
          noText: 'Cancel',
        },
        { maxWidth: '350px' }
      );

      dialogRef.afterClosed().subscribe((shouldDelete) => {
        if (shouldDelete) {
          this.filamentUsage.removeAt(index);
          this.changeDetector.markForCheck();
        }
      });
    } else {
      this.filamentUsage.removeAt(index);
    }
  }

  public dropFilament(event: CdkDragDrop<any[]>) {
    const filamentArray = this.filamentUsage.controls;
    moveItemInArray(filamentArray, event.previousIndex, event.currentIndex);
    this.filamentUsage.setValue(
      filamentArray.map((control) => control.getRawValue())
    );
  }

  public swapFilamentData(fromIndex: number, toIndex: number) {
    const fromGroup = this.filamentUsage.at(
      fromIndex
    ) as FilamentUsageFormGroup;
    const toGroup = this.filamentUsage.at(toIndex) as FilamentUsageFormGroup;

    // Get the current values using getRawValue to get all fields
    const fromValue = fromGroup.getRawValue();
    const toValue = toGroup.getRawValue();

    // Keep the original ids and filament selections
    const fromId = fromValue.id!;
    const toId = toValue.id!;
    const fromFilament = fromValue.filament;
    const toFilament = toValue.filament;

    // Set the swapped values (swap usage data but keep filament selections)
    fromGroup.setValue({
      ...toValue,
      id: fromId, // Keep original id
      filament: fromFilament, // Keep original filament
    });

    toGroup.setValue({
      ...fromValue,
      id: toId, // Keep original id
      filament: toFilament, // Keep original filament
    });

    // Mark both as dirty since data changed
    fromGroup.markAsDirty();
    toGroup.markAsDirty();
  }

  getPreferredUnitSecondaryDisplay(
    formGroup: FilamentUsageFormGroup,
    isEstimated: boolean
  ): string | null {
    const sourceField = isEstimated ? 'estimatedSource' : 'source';
    const source = formGroup.get(sourceField)
      ?.value as PrintFilamentSourceMeasurement;
    const preferred = this.preferredFilamentUnit();

    if (source === preferred) return null;
    // A resin row is shown in mL only: a weight or length would go through the bottle's
    // density or a filament diameter it does not have (printlog-bridge#97).
    if (source === PrintFilamentSourceMeasurement.Volume) return null;

    // Get the source value in its native unit (weight stored as grams in form)
    let sourceValueNative: number | null = null;
    if (source === PrintFilamentSourceMeasurement.Weight) {
      const v = formGroup.get(isEstimated ? 'estimatedAmountG' : 'amountG')
        ?.value as number | null;
      sourceValueNative = v != null && v > 0 ? v * 1000 : null; // g → mg
    } else if (source === PrintFilamentSourceMeasurement.Length) {
      const v = formGroup.get(isEstimated ? 'estimatedLengthInM' : 'lengthInM')
        ?.value as number | null;
      sourceValueNative = v != null && v > 0 ? v : null;
    } else {
      const v = formGroup.get(isEstimated ? 'estimatedVolumeMl' : 'volumeMl')
        ?.value as number | null;
      sourceValueNative = v != null && v > 0 ? v : null;
    }

    if (sourceValueNative === null) return null;

    const filament = formGroup.get('filament')?.value as FilamentSummary | null;
    const converted = convertFilamentValue(
      sourceValueNative,
      source,
      preferred,
      filament
    );
    if (converted === null) return null;

    if (preferred === PrintFilamentSourceMeasurement.Weight) {
      return `≈ ${(converted / 1000).toFixed(1)}g`;
    }
    if (preferred === PrintFilamentSourceMeasurement.Length) {
      return `≈ ${converted.toFixed(1)}m`;
    }
    return `≈ ${converted.toFixed(1)}mL`;
  }

  public setStartDateToNow() {
    const now = new Date();
    this.printForm.get('startDate').setValue(now);
    this.printForm.get('startTime').setValue(now.toTimeString().slice(0, 8));
  }

  public getEstimatedCompletedDate(): void {
    const startDate = this.getCombinedStartDateTime();

    if (!startDate) {
      return;
    }

    const estimatedPrintTimeInSeconds = this.parseAsSeconds(
      this.printForm.controls.estimatedPrintTimeInSeconds.value
    );

    if (
      estimatedPrintTimeInSeconds === null ||
      estimatedPrintTimeInSeconds === undefined ||
      estimatedPrintTimeInSeconds <= 0
    ) {
      this.estimatedCompletedDate = null;
      return;
    }

    this.estimatedCompletedDate = new Date(
      startDate.getTime() + estimatedPrintTimeInSeconds * 1000
    );
  }

  getActualCompletedDate(): void {
    const startDate = this.getCombinedStartDateTime();

    if (!startDate) {
      return;
    }

    const printTimeInSeconds = this.parseAsSeconds(
      this.printForm.controls.printTimeInSeconds.value
    );

    // The completion inputs show the raw values. When the change came from those inputs they
    // already hold what the user entered; any other change (the duration, the start) moves the
    // completion, so they are re-derived. Seeding them only once left them stale, and editing
    // Completion Time then combined a stale date with the new time.
    const fromCompletionInputs = this.updatingFromCompletionInputs;

    if (
      printTimeInSeconds === null ||
      printTimeInSeconds === undefined ||
      printTimeInSeconds <= 0
    ) {
      this.actualCompletedDate = null;
      // A completion that was shown goes with its duration. A time typed before any date
      // stays, so it still applies once a date is picked.
      if (
        !fromCompletionInputs &&
        this.rawCompletionDate !== null &&
        this.rawCompletionTime !== null
      ) {
        this.rawCompletionDate = null;
        this.rawCompletionTime = null;
      }
      return;
    }

    this.actualCompletedDate = new Date(
      startDate.getTime() + printTimeInSeconds * 1000
    );

    if (
      !fromCompletionInputs ||
      (this.rawCompletionDate === null && this.rawCompletionTime === null)
    ) {
      this.rawCompletionDate = new Date(this.actualCompletedDate);
      this.rawCompletionTime = this.actualCompletedDate
        .toTimeString()
        .slice(0, 8);
    }
  }

  /** True while a completion input writes the duration, whose valueChanges recompute. */
  private updatingFromCompletionInputs = false;

  public updateActualCompletedDate(newDate: Date): void {
    const startDate = this.getCombinedStartDateTime();

    if (!startDate) {
      return;
    }

    const difference = Math.round(
      (new Date(newDate).getTime() - startDate.getTime()) / 1000
    );

    this.updatingFromCompletionInputs = true;
    try {
      this.printForm.controls.printTimeInSeconds.setValue(
        this.parseIntoString(difference)
      );
      this.getActualCompletedDate();
    } finally {
      this.updatingFromCompletionInputs = false;
    }
  }

  public setActualCompletedDateToNow() {
    const now = new Date();
    this.rawCompletionDate = now;
    this.rawCompletionTime = now.toTimeString().slice(0, 8);
    this.updateActualCompletedDate(now);
  }

  // Helper methods for the separate date/time picker implementation
  public getEstimatedCompletedDateOnly(): Date | null {
    return this.estimatedCompletedDate ? this.estimatedCompletedDate : null;
  }

  public getEstimatedCompletedTimeOnly(): string {
    return this.estimatedCompletedDate
      ? this.estimatedCompletedDate.toTimeString().slice(0, 8)
      : '';
  }

  public getActualCompletedDateOnly(): Date | null {
    // Return the raw user-entered date so the date picker always reflects what the user typed,
    // not the computed actualCompletedDate (which has ms-truncation drift).
    return this.rawCompletionDate;
  }

  public getActualCompletedTimeOnly(): string {
    // Return the raw user-entered time string so the time picker reflects what the user typed.
    return this.rawCompletionTime ?? '';
  }

  public updateActualCompletedDateOnly(newDate: Date) {
    this.rawCompletionDate = newDate || null;

    if (!newDate) {
      this.actualCompletedDate = null;
      return;
    }

    // Combine the new date with the existing raw time (if any), so time entered before date is not lost
    const existingTime = this.rawCompletionTime;
    const [hours, minutes, seconds] = existingTime
      ? existingTime.split(':').map(Number)
      : [0, 0, 0];

    const combinedDateTime = new Date(newDate);
    combinedDateTime.setHours(hours, minutes, seconds, 0);

    this.updateActualCompletedDate(combinedDateTime);
  }

  public updateActualCompletedTimeOnly(newTime: string) {
    // Always save the raw time — even before a date is entered — so it is applied when date is set
    this.rawCompletionTime = newTime || null;

    if (!newTime) {
      return;
    }

    // Use the raw completion date (not the computed actualCompletedDate) to avoid ms-truncation drift
    const existingDate = this.rawCompletionDate;
    if (!existingDate) {
      return;
    }

    const [hours, minutes, seconds] = newTime.split(':').map(Number);

    const combinedDateTime = new Date(existingDate);
    combinedDateTime.setHours(hours, minutes, seconds || 0, 0);

    this.updateActualCompletedDate(combinedDateTime);
  }

  // Helper method to get the combined datetime for API calls
  public getCombinedStartDateTime(): Date {
    const date = this.printForm.get('startDate').value;
    const time = this.printForm.get('startTime').value;

    if (!date || !time) {
      return date || new Date();
    }

    const [hours, minutes, seconds] = time.split(':').map(Number);

    const combined = new Date(date);
    combined.setHours(hours, minutes, seconds || 0, 0);
    return combined;
  }
}
