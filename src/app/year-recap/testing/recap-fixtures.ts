import {
  PublicYearRecap,
  YearRecap,
  YearRecapCommunityStats,
  YearRecapStats,
} from '../../core/types/year-recap';

/** A full year: every slide has data. */
export function fullStats(over: Partial<YearRecapStats> = {}): YearRecapStats {
  return {
    schemaVersion: 1,
    printCount: 142,
    successCount: 131,
    printHours: 610.4,
    filamentGrams: 18_250,
    filamentMeters: 6_020,
    filamentMl: null,
    totalCost: 412.5,
    currency: 'USD',
    costPerPrint: 2.9,
    successRate: 92.3,
    successRateH1: 88.1,
    successRateH2: 95.4,
    topPrinter: { name: 'Bambu Lab P1S', prints: 88, hours: 401.2 },
    topMaterial: { label: 'PETG', grams: 9_800 },
    longestPrint: { id: 501, title: 'Full-size helmet', hours: 31.5 },
    printsByMonth: [8, 10, 12, 9, 14, 11, 7, 13, 15, 18, 25, 0],
    hoursByMonth: [30, 41, 52, 38, 60, 47, 29, 55, 66, 80, 112, 0],
    busiestMonth: 11,
    busiestHour: 21,
    nightShare: 0.18,
    activePrinters: 2,
    distinctColors: 9,
    palette: [
      { hex: '#1f6feb', name: 'Galaxy Blue', grams: 4_200 },
      { hex: '#f2f2f2', name: 'Jade White', grams: 3_900 },
      { hex: '#111111', name: 'Black', grams: 3_100 },
      { hex: '#e5534b', name: 'Red', grams: 2_400 },
      { hex: '#ffb000', name: 'Sunflower', grams: 1_900 },
      { hex: '#2da44e', name: 'Bambu Green', grams: 1_400 },
      { hex: '#8250df', name: 'Purple', grams: 900 },
      { hex: '#8c959f', name: 'Gray', grams: 450 },
    ],
    failures: {
      count: 11,
      failed: 6,
      cancelled: 3,
      partial: 2,
      worstPrinter: { name: 'Ender 3 V3', prints: 7, hours: 0 },
    },
    badges: [
      { key: 'prints-logged', tier: 3 },
      { key: 'streak-weeks', tier: 2 },
    ],
    filamentComparison: { label: 'Golden Gate Bridge', multiple: 2.2 },
    printsPercentile: 10,
    hoursPercentile: 5,
    isLight: false,
    isQuiet: false,
    lastPrintAt: '2026-11-28T21:14:00Z',
    ...over,
  };
}

/** A light user: three prints, nothing optional. */
export function lightStats(over: Partial<YearRecapStats> = {}): YearRecapStats {
  return fullStats({
    printCount: 3,
    successCount: 3,
    printHours: 4.5,
    filamentGrams: 120,
    filamentMeters: 40,
    totalCost: null,
    currency: null,
    costPerPrint: null,
    successRate: 100,
    successRateH1: null,
    successRateH2: null,
    topPrinter: { name: 'Prusa MK4', prints: 3, hours: 4.5 },
    topMaterial: { label: 'PLA', grams: 120 },
    longestPrint: { id: 9, title: 'Benchy', hours: 2 },
    printsByMonth: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 0],
    hoursByMonth: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 3.5, 0],
    busiestMonth: 11,
    busiestHour: 10,
    nightShare: 0,
    activePrinters: 1,
    distinctColors: 1,
    palette: [{ hex: '#2da44e', name: 'Green', grams: 120 }],
    failures: {
      count: 0,
      failed: 0,
      cancelled: 0,
      partial: 0,
      worstPrinter: null,
    },
    badges: [],
    filamentComparison: { label: 'football field', multiple: 0.44 },
    printsPercentile: null,
    hoursPercentile: null,
    isLight: true,
    ...over,
  });
}

export function community(
  over: Partial<YearRecapCommunityStats> = {}
): YearRecapCommunityStats {
  const breakpoints = { p50: 20, p75: 60, p90: 140, p95: 220, p99: 600 };
  return {
    prints: 412_000,
    hours: 1_880_000,
    kilograms: 61_400,
    meters: 20_400_000,
    eligibleUsers: 4_210,
    printers: 7_390,
    topMaterial: 'PLA',
    personas: { maker: 1800, 'print-farm': 600 },
    printsBreakpoints: breakpoints,
    hoursBreakpoints: breakpoints,
    ...over,
  };
}

export function recap(over: Partial<YearRecap> = {}): YearRecap {
  return {
    year: 2026,
    stats: fullStats(),
    persona: 'material-purist',
    community: community(),
    isFinal: false,
    computedAt: '2026-12-10T09:04:00Z',
    isPublic: false,
    publicUrl: null,
    featuredPrint: {
      id: 501,
      title: 'Full-size helmet',
      thumbnailUrl: '/api/Prints/501/image/77/thumbnail',
      isPublic: true,
      isDefault: true,
    },
    version: 3,
    ...over,
  };
}

export function publicRecap(
  over: Partial<PublicYearRecap> = {}
): PublicYearRecap {
  const s = fullStats();
  return {
    year: 2026,
    displayName: 'Chris H.',
    persona: 'print-farm',
    topMaterial: 'PETG',
    printCount: s.printCount,
    printHours: s.printHours,
    filamentGrams: s.filamentGrams,
    filamentMeters: s.filamentMeters,
    successRate: s.successRate,
    busiestMonth: s.busiestMonth,
    palette: s.palette,
    badges: s.badges,
    printsByMonth: s.printsByMonth,
    featuredPrint: null,
    version: 3,
    ...over,
  };
}
