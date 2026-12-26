import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';
import { SafeUrl } from '@angular/platform-browser';
import { environment } from 'src/environments/environment';
import { apiUrl } from 'src/app/core/utils/api-url';
import { readImageWithFallback } from 'src/app/core/utils/read-image';
import { PagedList } from '../types/paging';
import { PrinterSummary } from './printer.service';
import {
  PrintFilamentSummaryDto,
  PrintStatus,
  PrintSummary,
  PrintSummarySortColumn,
} from './print.service';
import { SortDirection } from '../types/sort-request';

export enum ProjectStatus {
  InProgress = 1,
  Complete = 2,
  OnHold = 3,
  Cancelled = 4,
}

export enum ProjectViewStatus {
  Public = 1,
  Unlisted = 2,
  Private = 3,
}

export interface ProjectImageDto {
  id: number;
  isDefault: boolean;
  displayOrder: number;
  url?: string;
  /** Thumbnail path relative to the API base URL; absent from APIs older than #281. */
  thumbnailUrl?: string | null;
}

export interface ProjectImageValue {
  id?: number;
  url?: string;
  /** Absolute thumbnail URL; absent for staged images and from APIs older than #281. */
  thumbnailUrl?: string;
  resolvedUrl?: SafeUrl;
  /** Populated only for newly staged (not yet uploaded) images. */
  file?: File;
  isDefault: boolean;
  displayOrder: number;
}

export interface ProjectEditFormValue {
  name: string;
  reference: string;
  description: string;
  url: string;
  viewStatus: ProjectViewStatus;

  /** Manual start date as `YYYY-MM-DD`, or null to derive it from the project's prints. */
  startDateOverride: string | null;
  /** Manual finish date as `YYYY-MM-DD`, or null to derive it from the project's prints. */
  finishDateOverride: string | null;
}

export interface ProjectSummaryDto {
  id: string;
  name: string;
  reference?: string;
  status: ProjectStatus;
  viewStatus: ProjectViewStatus;
  createdDate: Date;
  printCount: number;
  totalPrintTimeInSeconds: number;
  totalEstimatedPrintTimeInSeconds: number;
  totalFilamentWeightMg: number;
  /**
   * Resin used, in mL (3d-print-log-api#294), beside the gram total and never added to it.
   * Absent from APIs older than #294.
   */
  totalFilamentVolumeMl?: number;
  defaultImageId: number;
  /** Thumbnail path relative to the API base URL; absent from APIs older than #281. */
  defaultImageThumbnailUrl?: string | null;

  /**
   * Resolved civil date as `YYYY-MM-DD`: the manual override when one is set, otherwise
   * derived from the project's prints, otherwise the project's creation date.
   *
   * Kept as a string, never parsed into a Date for storage — a civil date parsed into an
   * instant reacquires the timezone shift that carrying it as `DateOnly` exists to prevent.
   */
  startDate: string;
  /** Resolved civil date, or null when the project has no print with a start date. */
  finishDate: string | null;
  /** The raw manual override, or null when the date is automatic. */
  startDateOverride: string | null;
  /** The raw manual override, or null when the date is automatic. */
  finishDateOverride: string | null;
}

export interface ProjectDetailDto {
  id: string;
  name: string;
  reference?: string;
  description?: string;
  url?: string;
  status: ProjectStatus;
  viewStatus: ProjectViewStatus;
  createdDate: Date;
  createdByUserId: number;
  printCount: number;
  totalPrintTimeInSeconds: number;
  totalEstimatedPrintTimeInSeconds: number;
  totalFilamentWeightMg: number;
  /**
   * Resin used, in mL (3d-print-log-api#294), beside the gram total and never added to it.
   * Absent from APIs older than #294.
   */
  totalFilamentVolumeMl?: number;
  images: ProjectImageDto[];

  /**
   * Resolved civil date as `YYYY-MM-DD`: the manual override when one is set, otherwise
   * derived from the project's prints, otherwise the project's creation date.
   *
   * Kept as a string, never parsed into a Date for storage — a civil date parsed into an
   * instant reacquires the timezone shift that carrying it as `DateOnly` exists to prevent.
   */
  startDate: string;
  /** Resolved civil date, or null when the project has no print with a start date. */
  finishDate: string | null;
  /** The raw manual override, or null when the date is automatic. */
  startDateOverride: string | null;
  /** The raw manual override, or null when the date is automatic. */
  finishDateOverride: string | null;
}

export interface AddProjectDto {
  name: string;
  reference?: string;
  description?: string;
  url?: string;
  status: ProjectStatus;
  viewStatus: ProjectViewStatus;

  /** Manual start date as `YYYY-MM-DD`, or null to derive it from the project's prints. */
  startDateOverride: string | null;
  /** Manual finish date as `YYYY-MM-DD`, or null to derive it from the project's prints. */
  finishDateOverride: string | null;
}

export interface PutProjectDto {
  id: string;
  name: string;
  reference?: string;
  description?: string;
  url?: string;
  status: ProjectStatus;
  viewStatus: ProjectViewStatus;

  /** Manual start date as `YYYY-MM-DD`, or null to derive it from the project's prints. */
  startDateOverride: string | null;
  /** Manual finish date as `YYYY-MM-DD`, or null to derive it from the project's prints. */
  finishDateOverride: string | null;
}

export interface GroupedFeedItemDto {
  type: 'project' | 'print';
  /**
   * Ordering key only. Do NOT render this: a pinned civil date sorts at UTC midnight, so
   * showing it in the viewer's timezone displays the previous day west of UTC. Use
   * `projectStartDate` for display on project rows.
   */
  sortDate: Date;

  /** The project's resolved start date as `YYYY-MM-DD`. Project rows only. */
  projectStartDate: string | null;
  // project fields
  projectId?: string;
  projectName?: string;
  projectReference?: string;
  projectStatus?: ProjectStatus;
  /** Total prints in this project (unfiltered). */
  printCount?: number;
  /**
   * Prints matching current filters. Null when no filters are active.
   */
  filteredPrintCount?: number | null;
  totalPrintTimeInSeconds?: number;
  totalEstimatedPrintTimeInSeconds?: number;
  totalFilamentWeightMg?: number;
  /** Resin used, in mL (3d-print-log-api#294). Null on print rows. */
  totalFilamentVolumeMl?: number | null;
  defaultProjectImageId?: number;
  /**
   * Thumbnail path of the project's default image, relative to the API base URL. Null on print
   * rows; absent from APIs older than #281.
   */
  defaultProjectImageThumbnailUrl?: string | null;
  /** Aggregated filament usage across all project prints, grouped by filament ID. */
  filamentUsage?: PrintFilamentSummaryDto[];
  /** Distinct printers used across all project prints. */
  printers?: PrinterSummary[];
  // print fields
  print?: any; // PrintSummary shape
}

/** What a project picker shows. */
export type ProjectLookupDto = Pick<
  ProjectSummaryDto,
  'id' | 'name' | 'reference' | 'status'
>;

export interface ProjectListOptions {
  search?: string;
  status?: ProjectStatus;
  sortBy?: 'updatedDate' | 'createdDate';
}

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly baseApi = environment.printLogApiUrl;
  /** Set once an older API turns the lookup down, so each keystroke doesn't ask again. */
  private lookupUnavailable = false;

  getProjectSummaries(
    pageNumber = 1,
    pageSize = 10,
    options: ProjectListOptions = {}
  ): Observable<PagedList<ProjectSummaryDto>> {
    return this.http.get<PagedList<ProjectSummaryDto>>(
      `${this.baseApi}/api/Projects`,
      { params: this.listParams(pageNumber, pageSize, options) }
    );
  }

  /**
   * The same projects as {@link getProjectSummaries}, by name only. The summaries' totals and
   * images make the API read every print in each project, so use this for a picker.
   */
  getProjectLookup(
    pageNumber: number,
    pageSize: number,
    options: ProjectListOptions = {}
  ): Observable<PagedList<ProjectLookupDto>> {
    if (this.lookupUnavailable) {
      return this.getProjectSummaries(pageNumber, pageSize, options);
    }
    return this.http
      .get<PagedList<ProjectLookupDto>>(`${this.baseApi}/api/Projects/lookup`, {
        params: this.listParams(pageNumber, pageSize, options),
      })
      .pipe(
        catchError((error: unknown) => {
          // An API from before the lookup reads "lookup" as a project id and refuses it.
          if (
            !(error instanceof HttpErrorResponse) ||
            (error.status !== 400 && error.status !== 404)
          ) {
            return throwError(() => error);
          }
          this.lookupUnavailable = true;
          return this.getProjectSummaries(pageNumber, pageSize, options);
        })
      );
  }

  private listParams(
    pageNumber: number,
    pageSize: number,
    options: ProjectListOptions
  ): HttpParams {
    let params = new HttpParams()
      .set('pageNumber', pageNumber)
      .set('pageSize', pageSize);
    if (options.search) params = params.set('search', options.search);
    if (options.status != null) params = params.set('status', options.status);
    if (options.sortBy) params = params.set('sortBy', options.sortBy);
    return params;
  }

  getProjectById(id: string): Observable<ProjectDetailDto> {
    const headers = new HttpHeaders().set('allow-anonymous-request', 'true');
    return this.http.get<ProjectDetailDto>(
      `${this.baseApi}/api/Projects/${id}`,
      { headers }
    );
  }

  /**
   * The project's prints, newest first, for anyone who can see the project. Unlike the print
   * summary, it needs only the project's id, so it can be asked for alongside the project. An API
   * from before the endpoint answers 404.
   */
  getProjectPrints(
    id: string,
    pageNumber = 1,
    pageSize = 100
  ): Observable<PagedList<PrintSummary>> {
    const headers = new HttpHeaders().set('allow-anonymous-request', 'true');
    const params = new HttpParams()
      .set('PageNumber', pageNumber)
      .set('PageSize', pageSize);
    return this.http.get<PagedList<PrintSummary>>(
      `${this.baseApi}/api/Projects/${id}/prints`,
      { headers, params }
    );
  }

  createProject(dto: AddProjectDto): Observable<ProjectDetailDto> {
    return this.http.post<ProjectDetailDto>(
      `${this.baseApi}/api/Projects`,
      dto
    );
  }

  updateProject(id: string, dto: PutProjectDto): Observable<ProjectDetailDto> {
    return this.http.put<ProjectDetailDto>(
      `${this.baseApi}/api/Projects/${id}`,
      dto
    );
  }

  deleteProject(id: string, deletePrints: boolean): Observable<void> {
    const params = new HttpParams().set('deletePrints', deletePrints);
    return this.http.delete<void>(`${this.baseApi}/api/Projects/${id}`, {
      params,
    });
  }

  uploadImage(projectId: string, file: File): Observable<ProjectImageDto> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ProjectImageDto>(
      `${this.baseApi}/api/Projects/${projectId}/images`,
      form
    );
  }

  deleteImage(projectId: string, imageId: number): Observable<void> {
    return this.http.delete<void>(
      `${this.baseApi}/api/Projects/${projectId}/images/${imageId}`
    );
  }

  reorderImages(
    projectId: string,
    orderedImageIds: number[]
  ): Observable<void> {
    return this.http.put<void>(
      `${this.baseApi}/api/Projects/${projectId}/images/reorder`,
      orderedImageIds
    );
  }

  setDefaultImage(projectId: string, imageId: number): Observable<void> {
    return this.http.post<void>(
      `${this.baseApi}/api/Projects/${projectId}/images/${imageId}/set-as-default`,
      {}
    );
  }

  /**
   * The project's image as a data URL, or '' when it cannot be loaded. With `thumbnailPath`
   * (the DTO's `thumbnailUrl`), the thumbnail is fetched instead, falling back to the full
   * image if it fails.
   */
  getProjectImage(
    projectId: string,
    imageId: number,
    thumbnailPath?: string | null
  ): Observable<string> {
    const url = `${this.baseApi}/api/Projects/${projectId}/images/${imageId}`;
    return readImageWithFallback(this.http, apiUrl(thumbnailPath), url);
  }

  getGroupedFeed(
    pageNumber = 1,
    pageSize = 20,
    searchText = '',
    filterByStatus: PrintStatus | null = null,
    filterByPrinterIds: number[] = [],
    filterByFilamentIds: string[] = [],
    sortColumn: PrintSummarySortColumn = PrintSummarySortColumn.StartDate,
    sortDirection: SortDirection = SortDirection.Desc
  ): Observable<PagedList<GroupedFeedItemDto>> {
    let params = new HttpParams()
      .set('pageNumber', pageNumber)
      .set('pageSize', pageSize)
      .set('sortRequest.SortColumn', sortColumn)
      .set('sortRequest.SortDirection', sortDirection);

    if (searchText) {
      params = params.set('searchText', searchText);
    }
    if (filterByStatus !== null && filterByStatus >= 0) {
      params = params.set('filterByStatus', filterByStatus.toString());
    }
    for (const id of filterByPrinterIds) {
      params = params.append('filterByPrinterIds', id.toString());
    }
    for (const id of filterByFilamentIds) {
      params = params.append('filterByFilamentIds', id);
    }

    return this.http.get<PagedList<GroupedFeedItemDto>>(
      `${this.baseApi}/api/Prints/grouped`,
      { params }
    );
  }
}
