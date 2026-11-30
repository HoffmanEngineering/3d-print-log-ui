import { PublicYearRecap, YearRecap } from '../../core/types/year-recap';

/**
 * The public DTO in the shape the slide components read. Everything the public view does not
 * carry (cost, printers, failures, hours by month, percentiles) is null or empty, so those parts
 * of a slide simply don't render. Nothing private can appear: it was never sent.
 */
export function publicAsRecap(p: PublicYearRecap): YearRecap {
  return {
    year: p.year,
    persona: p.persona,
    community: null,
    isFinal: true,
    computedAt: '',
    isPublic: true,
    publicUrl: null,
    featuredPrint: p.featuredPrint,
    version: p.version,
    stats: {
      schemaVersion: 1,
      printCount: p.printCount,
      successCount: 0,
      printHours: p.printHours,
      filamentGrams: p.filamentGrams,
      filamentMeters: p.filamentMeters,
      filamentMl: null,
      totalCost: null,
      currency: null,
      costPerPrint: null,
      successRate: p.successRate,
      successRateH1: null,
      successRateH2: null,
      topPrinter: null,
      topMaterial: p.topMaterial ? { label: p.topMaterial, grams: 0 } : null,
      longestPrint: null,
      printsByMonth: p.printsByMonth ?? [],
      hoursByMonth: [],
      busiestMonth: p.busiestMonth,
      busiestHour: null,
      nightShare: null,
      activePrinters: 0,
      distinctColors: p.palette?.length ?? 0,
      palette: p.palette ?? [],
      failures: null,
      badges: p.badges ?? [],
      filamentComparison: null,
      printsPercentile: null,
      hoursPercentile: null,
      isLight: false,
      isQuiet: false,
      lastPrintAt: null,
    },
  };
}
