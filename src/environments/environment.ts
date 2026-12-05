import packageInfo from '../../package.json';
// This file can be replaced during build by using the `fileReplacements` array.
// `ng build --prod` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  printLogApiUrl: 'https://localhost:5001',
  version: packageInfo.version,
  devAuthBypass: true,
  authentication: {
    domain: 'dev-3dprintlog.auth0.com',
    client_id: 'Z08zKCebdjkBK7Ew281y1W2g2LGBp2SZ',
    audience: 'https://dev.3dprintlog.com/api',
  },
  googleAnalyticsMeasurementId: 'G-4TEMNSY6QX',
  appInsights: {
    instrumentationKey: 'aea218c9-705c-4566-89ec-ec01aca375b4',
  },
  /**
   * Feature Flags
   */
  features: {
    /**
     * Enable the UserProfile Feature
     */
    userProfile: true,
  },
  googleAds: {
    trafficSearchConversion: '',
  },
  stripe: {
    proMonthlyPriceId: 'price_1T5XDzFYDvupkrWux9g8k5Hy',
    proAnnualPriceId: 'price_1T5XDzFYDvupkrWuS7tZCMtW',
  },
  /** The year recap ("Sliced"): the recap's year and when its banners show (inclusive, local dates). */
  yearRecap: { year: 2026, bannerFrom: '2026-12-10', bannerTo: '2027-01-31' },
};
