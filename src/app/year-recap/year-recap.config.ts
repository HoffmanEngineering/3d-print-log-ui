import { InjectionToken } from '@angular/core';

import { environment } from '../../environments/environment';

/** Which year the recap covers, and the dates (inclusive, local) its banners show. */
export interface YearRecapConfig {
  year: number;
  /** `yyyy-mm-dd`. */
  bannerFrom: string;
  /** `yyyy-mm-dd`, inclusive. */
  bannerTo: string;
}

export const YEAR_RECAP_DEFAULTS: YearRecapConfig = {
  year: 2026,
  bannerFrom: '2026-12-10',
  bannerTo: '2027-01-31',
};

/**
 * From `environment.yearRecap`, else the defaults. The fallback matters: the production
 * environment file is written from a repository secret at deploy, which may not carry the block.
 */
export const YEAR_RECAP_CONFIG = new InjectionToken<YearRecapConfig>(
  'YEAR_RECAP_CONFIG',
  {
    providedIn: 'root',
    factory: () =>
      (environment as { yearRecap?: YearRecapConfig }).yearRecap ??
      YEAR_RECAP_DEFAULTS,
  }
);

/** The local date as `yyyy-mm-dd`, comparable as a string with the config's dates. */
export function localIsoDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function inBannerWindow(config: YearRecapConfig, now: Date): boolean {
  const today = localIsoDate(now);
  return today >= config.bannerFrom && today <= config.bannerTo;
}
