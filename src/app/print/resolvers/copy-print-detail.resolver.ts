import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { map } from 'rxjs/operators';
import {
  EMPTY_GUID,
  PrintDetail,
  PrintService,
} from '../../core/services/print.service';
import { PrintDetailWithUser } from '../services/print-detail-loader.service';

/**
 * A print prepared to be saved as a new print. Its photos are named, not fetched: they are copied
 * at full size, which on a phone kept the form from opening for a long time. The form loads them
 * once it is open.
 */
export const copyPrintDetailResolver: ResolveFn<PrintDetailWithUser> = (
  route
) => {
  const printId = +route.paramMap.get('id');

  if (Number.isInteger(printId)) {
    return inject(PrintService)
      .getPrintDetail(printId)
      .pipe(
        map((print): PrintDetailWithUser => {
          const copy: PrintDetail = {
            ...print,
            id: null,
            images: [],
            filamentUsage: print.filamentUsage.map((printFilament) => ({
              ...printFilament,
              id: EMPTY_GUID,
            })),
          };

          return {
            print: copy,
            user: null,
            copiedPhotos: {
              printId,
              images: (print.images ?? []).map(({ id, isDefault }) => ({
                id,
                isDefault,
              })),
            },
          };
        })
      );
  }

  const emptyDetail: PrintDetailWithUser = {
    print: null,
    user: null,
  };

  return emptyDetail;
};
