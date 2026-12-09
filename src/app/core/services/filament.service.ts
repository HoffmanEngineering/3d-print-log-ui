import {
  HttpClient,
  HttpErrorResponse,
  HttpParams,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, mergeMap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { PagedList } from '../types/paging';
import { TagRead } from '../types/native-bridge';
import {
  FilamentTagDetail,
  ReaderConfig,
  TagReadResponse,
  TagReading,
  TagWriteOptions,
  TagWritePlan,
} from '../types/tag-reading';
import { SortDirection } from '../types/sort-request';
import { EMPTY_GUID } from './print.service';
import { PrinterSummary } from './printer.service';
import { MaterialCategory } from './material-categories.service';
import { EntityImageTarget } from '../../shared/entity-images-panel/entity-image-gateway';

export enum FilamentSourceMeasurement {
  Weight = 1,
  Length = 2,
  Volume = 3,
}

export enum ColorPatternType {
  Solid = 1,
  Multi = 2,
  Gradient = 3,
  Rainbow = 4,
}

export enum FilamentFinishType {
  Standard = 1,
  Silk = 2,
  Matte = 3,
}

export enum FilamentEffect {
  Sparkle = 1,
  GlowInDark = 2,
  Translucent = 3,
  CarbonFiber = 4,
  WoodFill = 5,
  MetalFill = 6,
  Fluorescent = 7,
  GlassFiber = 8,
}

export interface FilamentImage {
  id: number;
  url: string | null;
  thumbnailUrl: string | null;
  isDefault: boolean;
  displayOrder: number;
}

export interface FilamentDetail {
  id: string;
  /** The user's short number for the spool, which Spoolman clients use as its id. */
  spoolNumber?: number | null;
  displayName: string;
  brand: string;
  materialCategoryNickname: string;
  materialType: string;
  materialDensityGramPerCubicCm: number;
  colorName: string;
  colorHex: string;
  colorPattern: ColorPatternType;
  colors: string[]; // hex without #; colors[0] always equals colorHex
  finishType: FilamentFinishType;
  effects: FilamentEffect[];
  diameterMm: number | null;
  initialTotalWeightMg: number | null;
  source: FilamentSourceMeasurement;
  initialNominalWeightMg: number | null;
  initialNominalLengthM: number | null;
  initialNominalVolumeMl: number | null;
  spoolWeightMg: number | null;
  tempRangeStart: number | null;
  tempRangeEnd: number | null;
  recommendedTemp: number | null;
  recommendedBedTemp: number | null;
  isActive: boolean;
  purchaseDate: string | null;
  purchaseLocation: string;
  purchasePriceValue: string;
  purchasePriceCurrency: string;
  purchaseNotes: string;
  storageLocation: string;

  initialLayerTimeS: number | null;
  layerTimeS: number | null;
  meltingTemperature: number | null;
  inertGas: string;
  materialRefreshRatio: number | null;
  notes: string;
  isFavorite: boolean;
  filamentAdjustments: FilamentAdjustment[];
  images?: FilamentImage[];

  /**
   * RFID/NFC tag UIDs on this spool, normalized (uppercase hex, no
   * separators) and sorted by the API. On PUT, leaving the field out keeps the
   * spool's tags and an empty list clears them. Absent from responses of an
   * API that predates tags.
   */
  tagUids?: string[];

  /** The catalog entry (SpoolmanDB) this spool was created from, if any. */
  catalogEntryId?: string | null;

  /** Per-tag decoded details, ordered by UID. Read-only. */
  tagDetails?: FilamentTagDetail[];

  /** Request-only: applies each reading to a UID that is in `tagUids`. */
  tagReadings?: { uid: string; reading: TagReading }[];

  /**
   * Server-computed remaining filament weight in mg (nominal − print usage +
   * weight adjustments). Null when nominal weight is absent. Read-only: the
   * server ignores it on write, so writers may omit it.
   */
  filamentRemaining?: number | null;

  /**
   * Server-computed remaining length in meters. Null when the spool is untracked,
   * matching `filamentRemaining`. Read-only: ignored on write.
   */
  filamentLengthRemainingInM?: number | null;

  /**
   * Server-computed remaining volume in milliliters. Null when the spool is
   * untracked, matching `filamentRemaining`. Read-only: ignored on write.
   */
  filamentVolumeRemainingInMl?: number | null;

  /** Distinct prints that used this filament. Read-only: ignored on write. */
  printCount?: number;

  /**
   * Total milligrams consumed by prints, actual where recorded and estimated
   * otherwise. Read-only: ignored on write.
   */
  totalUsedMg?: number;
}

export interface FilamentSummary {
  id: string;
  /** The user's short number for the spool, which Spoolman clients use as its id. */
  spoolNumber?: number | null;
  displayName: string;
  brand: string;
  materialCategoryNickname: string;
  materialType: string;
  materialDensityGramPerCubicCm: number;
  colorName: string;
  colorHex: string;
  colorPattern: ColorPatternType;
  colors: string[]; // hex without #; colors[0] always equals colorHex
  finishType: FilamentFinishType;
  effects: FilamentEffect[];
  recommendedTemp: number | null;
  isActive: boolean;
  notes: string;
  isFavorite: boolean;
  /** Absent on a summary built from a detail (see filamentDetailToSummary). */
  createdDate?: string;
  filamentRemaining: number | null;
  filamentLengthRemainingInM: number | null;
  filamentVolumeRemainingInMl: number | null;
  purchasePriceValue: string;
  initialNominalWeightMg: number | null;
  diameterMm: number;
  loadedInPrinter: PrinterSummary | null;
  storageLocation: string;
  materialCategory: MaterialCategory;
  defaultImageThumbnailUrl?: string | null;
  /**
   * How the spool is tracked (3d-print-log-api#294): Volume for a resin bottle. Null or
   * absent from APIs older than #294. Read-only: ignored on write.
   */
  source?: FilamentSourceMeasurement | null;
}

export interface FilamentStorageLocations {
  storageLocations: string[];
}

export interface FilamentPurchaseLocations {
  purchaseLocations: string[];
}

export interface FilamentBrands {
  brands: string[];
}

export enum FilamentAdjustmentSourceMeasurement {
  Weight = 1,
  Length = 2,
  Volume = 3,
}

export interface FilamentAdjustment {
  /** GUID */
  id: string;
  filamentId: string;

  source: FilamentAdjustmentSourceMeasurement;

  /**
   * Adjustment weights are added to total weight.
   * Positive Numbers are additions of filament to the roll, Negative Numbers are removal of filament from the roll.
   */
  amountMg: number | null;

  /**
   * Adjustment lengths are added to total lengths.
   * Positive Numbers are additions of filament to the roll, Negative Numbers are removal of filament from the roll.
   */
  lengthInM: number | null;

  /**
   * Adjustment volume are added to total volume.
   * Positive Numbers are additions of filament to the roll, Negative Numbers are removal of filament from the roll.
   */
  volumeMl: number | null;

  notes: string;
}

export enum FilamentSortColumns {
  DisplayName = 1,
  MaterialType = 2,
  FilamentRemaining = 3,
  Brand = 4,
  Color = 5,
  StorageLocation = 6,
}

@Injectable({
  providedIn: 'root',
})
export class FilamentService {
  private http = inject(HttpClient);

  private readonly baseApi = environment.printLogApiUrl;

  getCurrentUserFilamentSummaries(
    pageNumber: number = 1,
    pageSize: number = 10,
    sortColumn: FilamentSortColumns = FilamentSortColumns.FilamentRemaining,
    sortDirection: SortDirection = SortDirection.Desc,
    searchText?: string,
    includeInactive?: boolean,
    showFavoritesOnly?: boolean,
    showLoadedFilamentOnly?: boolean,
    filterByMaterialCategoryNickname?: string,
    filterByStorageLocation?: string,
    colorPatterns?: ColorPatternType[],
    finishTypes?: FilamentFinishType[],
    effects?: FilamentEffect[]
  ): Observable<PagedList<FilamentSummary>> {
    const url = `${this.baseApi}/api/Filaments`;

    let params = new HttpParams()
      .set('PageNumber', pageNumber.toString(10))
      .set('PageSize', pageSize.toString(10))
      .set('SortColumn', sortColumn.toString())
      .set('SortDirection', sortDirection.toString());

    if (searchText !== undefined && searchText !== '') {
      params = params.set('SearchText', searchText.trim());
    }

    if (
      filterByMaterialCategoryNickname !== undefined &&
      filterByMaterialCategoryNickname !== ''
    ) {
      params = params.set(
        'filterByMaterialCategoryNickname',
        filterByMaterialCategoryNickname.trim()
      );
    }

    if (
      filterByStorageLocation !== undefined &&
      filterByStorageLocation !== ''
    ) {
      params = params.set(
        'filterByStorageLocation',
        filterByStorageLocation.trim()
      );
    }

    if (includeInactive !== undefined) {
      params = params.set('IncludeInactive', includeInactive.toString());
    }

    if (showFavoritesOnly !== undefined) {
      params = params.set('showFavoritesOnly', showFavoritesOnly.toString());
    }

    if (showLoadedFilamentOnly !== undefined) {
      params = params.set(
        'showLoadedFilamentOnly',
        showLoadedFilamentOnly.toString()
      );
    }

    if (colorPatterns?.length) {
      colorPatterns.forEach((p) => {
        params = params.append('colorPatterns', p.toString());
      });
    }
    if (finishTypes?.length) {
      finishTypes.forEach((t) => {
        params = params.append('finishTypes', t.toString());
      });
    }
    if (effects?.length) {
      effects.forEach((e) => {
        params = params.append('effects', e.toString());
      });
    }

    return this.http.get<PagedList<FilamentSummary>>(url, { params });
  }

  getFilamentDetail(id: string): Observable<FilamentDetail> {
    const url = `${this.baseApi}/api/Filaments/${id}`;
    return this.http.get<FilamentDetail>(url);
  }

  getFilamentBySpoolNumber(spoolNumber: number): Observable<FilamentDetail> {
    const url = `${this.baseApi}/api/Filaments/by-number/${spoolNumber}`;
    return this.http.get<FilamentDetail>(url);
  }

  /**
   * The user's spool carrying this RFID/NFC tag UID (inactive spools included), or null when
   * none does. Other errors are passed on: "no spool" and "couldn't look" read differently.
   */
  getFilamentByTag(uid: string): Observable<FilamentDetail | null> {
    const url = `${this.baseApi}/api/Filaments/by-tag/${encodeURIComponent(uid)}`;
    return this.http
      .get<FilamentDetail>(url)
      .pipe(
        catchError((err: HttpErrorResponse) =>
          err.status === 404 ? of(null) : throwError(() => err)
        )
      );
  }

  addFilament(filament: FilamentDetail): Observable<FilamentDetail> {
    const url = `${this.baseApi}/api/Filaments/`;
    return this.http.post<FilamentDetail>(url, filament);
  }

  updateFilament(filament: FilamentDetail): Observable<FilamentDetail> {
    const url = `${this.baseApi}/api/Filaments/${filament.id}`;
    return this.http.put<FilamentDetail>(url, filament);
  }

  deleteFilament(filamentId: string): Observable<any> {
    const url = `${this.baseApi}/api/Filaments/${filamentId}`;
    return this.http.delete<FilamentDetail>(url);
  }

  uploadFilamentImage(
    filamentId: string,
    file: File
  ): Observable<FilamentImage> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<FilamentImage>(
      `${this.baseApi}/api/Filaments/${filamentId}/images`,
      formData
    );
  }

  deleteFilamentImage(filamentId: string, imageId: number): Observable<void> {
    return this.http.delete<void>(
      `${this.baseApi}/api/Filaments/${filamentId}/images/${imageId}`
    );
  }

  /** The API requires the complete, duplicate-free set of image IDs. */
  reorderFilamentImages(
    filamentId: string,
    orderedImageIds: number[]
  ): Observable<void> {
    return this.http.put<void>(
      `${this.baseApi}/api/Filaments/${filamentId}/images/reorder`,
      orderedImageIds
    );
  }

  setFilamentImageAsDefault(
    filamentId: string,
    imageId: number
  ): Observable<void> {
    return this.http.post<void>(
      `${this.baseApi}/api/Filaments/${filamentId}/images/${imageId}/set-as-default`,
      {}
    );
  }

  /**
   * Adapts this service to the shape EntityImagesPanelComponent consumes.
   *
   * The ID and the gateway travel together so a filament GUID can never be handed to
   * another entity's endpoints. `id` is null on the create route, before the filament has
   * been saved.
   */
  imageTarget(id: string | null): EntityImageTarget<string> {
    return {
      id,
      gateway: {
        upload: (entityId, file) => this.uploadFilamentImage(entityId, file),
        delete: (entityId, imageId) =>
          this.deleteFilamentImage(entityId, imageId),
        reorder: (entityId, ids) => this.reorderFilamentImages(entityId, ids),
        setDefault: (entityId, imageId) =>
          this.setFilamentImageAsDefault(entityId, imageId),
      },
    };
  }

  /**
   * Marks a spool empty and inactive. The adjustment zeroes the remaining amount the API
   * reports now, not a list row's, which a print logged since the list loaded makes stale
   * (and would leave the spool below zero).
   */
  markEmpty(filamentId: string, note: string): Observable<FilamentDetail> {
    return this.addAdjustment(
      filamentId,
      (filament) => {
        const remaining = filament.filamentRemaining;
        return typeof remaining === 'number' && remaining !== 0
          ? -remaining
          : null;
      },
      note,
      false
    );
  }

  /**
   * Add an adjustment to a filament. Optionally set the isActive flag.
   */
  addAdjustmentAmount(
    filamentId: string,
    adjustmentValue: number,
    note: string,
    isActive?: boolean
  ): Observable<FilamentDetail> {
    return this.addAdjustment(
      filamentId,
      () => adjustmentValue,
      note,
      isActive
    );
  }

  /** `amountFor` reads the fetched detail; null adds no adjustment. */
  private addAdjustment(
    filamentId: string,
    amountFor: (filament: FilamentDetail) => number | null,
    note: string,
    isActive?: boolean
  ): Observable<FilamentDetail> {
    return this.getFilamentDetail(filamentId).pipe(
      map((filament) => {
        const amountMg = amountFor(filament);
        if (amountMg !== null) {
          const newAdjustment: FilamentAdjustment = {
            amountMg,
            source: FilamentAdjustmentSourceMeasurement.Weight,
            lengthInM: null,
            volumeMl: null,
            filamentId: filamentId,
            id: EMPTY_GUID,
            notes: note,
          };
          filament.filamentAdjustments = [
            ...filament.filamentAdjustments,
            newAdjustment,
          ];
        }

        // Optionally allow an adjustment to mark the filament as inactive.
        if (isActive !== undefined) {
          filament.isActive = isActive;
        }

        return filament;
      }),
      mergeMap((filament) => {
        return this.updateFilament(filament);
      })
    );
  }

  /**
   * Add an adjustment to a filament. Optionally set the isActive flag.
   */
  changeFavorite(
    filamentId: string,
    isFavorite: boolean
  ): Observable<FilamentDetail> {
    return this.getFilamentDetail(filamentId).pipe(
      map((filament) => {
        filament.isFavorite = isFavorite;

        return filament;
      }),
      mergeMap((filament) => {
        return this.updateFilament(filament);
      })
    );
  }

  /**
   * Links a tag to a spool: loads it, appends the UID if it is not there yet, and saves it
   * whole, the way adjustments and favorites are saved. A tag already on another spool fails
   * with the API's 409 (see readTagUidConflict).
   */
  addTagToFilament(
    filamentId: string,
    uid: string,
    reading?: TagReading | null
  ): Observable<FilamentDetail> {
    return this.getFilamentDetail(filamentId).pipe(
      map((filament) => {
        const tagUids = filament.tagUids ?? [];
        filament.tagUids = tagUids.includes(uid) ? tagUids : [...tagUids, uid];
        if (reading) {
          filament.tagReadings = [{ uid, reading }];
        }
        return filament;
      }),
      mergeMap((filament) => this.updateFilament(filament))
    );
  }

  /**
   * Sends what the phone read from a tag to the API, which decodes it and answers with the
   * linked spool or a reading plus suggestions. `memory` is left out of the body when absent.
   */
  resolveTagRead(read: TagRead): Observable<TagReadResponse> {
    const url = `${this.baseApi}/api/Filaments/tag-reads`;
    const body: { uid: string; techs?: string[]; memory?: TagRead['memory'] } =
      { uid: read.uid };
    if (read.techs !== undefined) {
      body.techs = read.techs;
    }
    if (read.memory !== undefined) {
      body.memory = read.memory;
    }
    return this.http.post<TagReadResponse>(url, body);
  }

  /** The formats this spool can be written in, with the one to preselect. */
  getTagWriteOptions(filamentId: string): Observable<TagWriteOptions> {
    return this.http.get<TagWriteOptions>(
      `${this.baseApi}/api/Filaments/${filamentId}/tag-write-options`
    );
  }

  /**
   * The pages to write onto the tag under the phone. A 422 carries a refusal `code` (a maker's
   * tag, unknown data, too small...); `overwriteUnknown` is the user's go-ahead for unknown data.
   */
  prepareTagWrite(
    filamentId: string,
    format: string,
    read: TagRead,
    overwriteUnknown = false
  ): Observable<TagWritePlan> {
    const body: {
      format: string;
      uid: string;
      techs?: string[];
      memory?: TagRead['memory'];
      overwriteUnknown: boolean;
    } = { format, uid: read.uid, overwriteUnknown };
    if (read.techs !== undefined) {
      body.techs = read.techs;
    }
    if (read.memory !== undefined) {
      body.memory = read.memory;
    }
    return this.http.post<TagWritePlan>(
      `${this.baseApi}/api/Filaments/${filamentId}/tag-writes`,
      body
    );
  }

  /** Links the written tag to the spool once its read-back decodes as the written format. */
  confirmTagWrite(
    filamentId: string,
    format: string,
    uid: string,
    memory: NonNullable<TagRead['memory']>
  ): Observable<FilamentTagDetail> {
    return this.http.post<FilamentTagDetail>(
      `${this.baseApi}/api/Filaments/${filamentId}/tag-writes/confirm`,
      { format, uid, memory }
    );
  }

  /** How the phone should read each tag format (key schemes and parameters). */
  getReaderConfig(): Observable<ReaderConfig> {
    return this.http.get<ReaderConfig>(
      `${this.baseApi}/api/FilamentTags/reader-config`
    );
  }

  /**
   *
   * @returns A list of all storage locations for the current user.
   */
  getFilamentStorageLocations(): Observable<FilamentStorageLocations> {
    const url = `${this.baseApi}/api/Filaments/storage-locations`;
    return this.http.get<FilamentStorageLocations>(url);
  }

  /**
   *
   * @returns A list of all purchase locations for the current user.
   */
  getFilamentPurchaseLocations(): Observable<FilamentPurchaseLocations> {
    const url = `${this.baseApi}/api/Filaments/purchase-locations`;
    return this.http.get<FilamentPurchaseLocations>(url);
  }

  /**
   *
   * @returns A list of all brands of filament for the current user.
   */
  getFilamentBrands(): Observable<FilamentBrands> {
    const url = `${this.baseApi}/api/Filaments/brands`;
    return this.http.get<FilamentBrands>(url);
  }
}
