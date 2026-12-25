import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { PagedList } from 'src/app/core/types/paging';
import { SortDirection } from 'src/app/core/types/sort-request';
import {
  PrintService,
  PrintSummary,
  PrintSummarySortColumn,
} from '../../core/services/print.service';

/** Which view the prints list was last left in: 'list' or 'grouped'. */
export const PRINT_LIST_VIEW_MODE_KEY = 'print_list_view_mode';

/**
 * The prints list page the URL's query describes, or null when the list opens grouped by project:
 * that view loads its own feed and never reads this page. Switching to the flat list fetches it.
 */
export const printListResolver: ResolveFn<PagedList<PrintSummary> | null> = (
  route
) => {
  if (localStorage.getItem(PRINT_LIST_VIEW_MODE_KEY) === 'grouped') {
    return null;
  }

  let defaultPageSize = 10;
  const savedPageSize = localStorage.getItem('print_list_page_size');
  if (savedPageSize) {
    defaultPageSize = +savedPageSize;
  }

  const {
    pageNumber = 1,
    pageSize = defaultPageSize,
    searchText = '',
    filterByStatus = null,
    sortDirection = SortDirection.Desc,
    sortColumn = PrintSummarySortColumn.StartDate,
    fromDate = null,
    toDate = null,
  } = route.queryParams;

  // Both ends or neither: a half-open range with one end open is not a range, and sending
  // one alone would filter in a way the user never asked for. The API 400s on a half-supplied
  // pair, so this also keeps a hand-edited URL from breaking the page.
  const dateRange = fromDate && toDate ? { fromDate, toDate } : undefined;

  const printerIds = route.queryParamMap
    .getAll('filterByPrinterId')
    .map((id) => +id);

  const filamentIds = route.queryParamMap.getAll('filterByFilamentId');

  return inject(PrintService).getPrintSummaries(
    pageNumber,
    pageSize,
    searchText,
    filterByStatus,
    printerIds,
    filamentIds,
    sortDirection,
    sortColumn,
    undefined,
    undefined,
    dateRange
  );
};
