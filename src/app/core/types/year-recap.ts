/**
 * The year recap ("Year in Prints") as the API serializes it: `YearRecapDto`, `PublicYearRecapDto`
 * and `PrintGoalDto` from 3d-print-log-api, camelCased. Every field the snapshot can lack is
 * nullable, and the UI skips a slide whose data is absent.
 */

export interface RecapPrinter {
  name: string;
  prints: number;
  hours: number;
}

export interface RecapMaterial {
  /** The material type's label, such as `PETG`. */
  label: string;
  grams: number;
}

export interface RecapPrint {
  id: number;
  title: string | null;
  hours: number;
}

export interface PaletteEntry {
  /** `#rrggbb`, from the filament's color. */
  hex: string;
  name: string | null;
  grams: number;
}

export interface RecapFailures {
  /** Failed + cancelled + partial. */
  count: number;
  failed: number;
  cancelled: number;
  partial: number;
  worstPrinter: RecapPrinter | null;
}

export interface RecapBadgeRef {
  key: string;
  tier: number;
}

/** "That's 2.2 Golden Gate Bridges of filament". */
export interface FilamentComparison {
  label: string;
  multiple: number;
}

export interface YearRecapStats {
  schemaVersion: number;
  printCount: number;
  successCount: number;
  printHours: number;
  filamentGrams: number;
  filamentMeters: number;
  filamentMl: number | null;
  totalCost: number | null;
  currency: string | null;
  costPerPrint: number | null;
  /** 0–100. */
  successRate: number | null;
  /** Jan–Jun; null when that half has fewer than 5 prints. */
  successRateH1: number | null;
  /** Jul–Dec; null when that half has fewer than 5 prints. */
  successRateH2: number | null;
  topPrinter: RecapPrinter | null;
  topMaterial: RecapMaterial | null;
  longestPrint: RecapPrint | null;
  /** Twelve entries, January first. */
  printsByMonth: number[];
  hoursByMonth: number[];
  /** 1–12. */
  busiestMonth: number | null;
  /** Local hour 0–23. */
  busiestHour: number | null;
  /** Share of starts between 22:00 and 04:00, 0–1. */
  nightShare: number | null;
  activePrinters: number;
  distinctColors: number;
  palette: PaletteEntry[];
  failures: RecapFailures | null;
  badges: RecapBadgeRef[];
  filamentComparison: FilamentComparison | null;
  /** "Top N%": 1, 5, 10 or 25; null when not shown. */
  printsPercentile: number | null;
  hoursPercentile: number | null;
  isLight: boolean;
  isQuiet: boolean;
  lastPrintAt: string | null;
}

export interface RecapBreakpoints {
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
}

export interface YearRecapCommunityStats {
  prints: number;
  hours: number;
  kilograms: number;
  meters: number;
  eligibleUsers: number;
  printers: number;
  topMaterial: string | null;
  personas: Record<string, number>;
  printsBreakpoints: RecapBreakpoints;
  hoursBreakpoints: RecapBreakpoints;
}

export interface RecapFeaturedPrint {
  id: number;
  title: string | null;
  /** Relative to the API base, as the other DTOs' thumbnail paths are. */
  thumbnailUrl: string | null;
  isPublic: boolean;
  /** True when the API chose it (longest successful print with a photo), not the user. */
  isDefault: boolean;
}

/** `GET /api/YearRecaps/{year}`. */
export interface YearRecap {
  year: number;
  stats: YearRecapStats;
  /** A persona key (`print-farm`, `night-shift`, …). */
  persona: string;
  community: YearRecapCommunityStats | null;
  /** False until the user's local year has ended: the page says "so far, updated nightly". */
  isFinal: boolean;
  computedAt: string;
  isPublic: boolean;
  publicUrl: string | null;
  featuredPrint: RecapFeaturedPrint | null;
  /** Bumped on every change; the share image's `?v=`. */
  version: number;
}

/** `GET /api/YearRecaps/public/{slug}`: no cost, no printer names, no private titles. */
export interface PublicYearRecap {
  year: number;
  displayName: string;
  persona: string;
  topMaterial: string | null;
  printCount: number;
  printHours: number;
  filamentGrams: number;
  filamentMeters: number;
  successRate: number | null;
  busiestMonth: number | null;
  palette: PaletteEntry[];
  badges: RecapBadgeRef[];
  printsByMonth: number[];
  /** Present only when that print is Public. */
  featuredPrint: RecapFeaturedPrint | null;
  version: number;
}

/** Mirrors the API's `PrintGoalMetric` (serialized as numbers). */
export enum PrintGoalMetric {
  Prints = 1,
  Hours = 2,
  SuccessRate = 3,
}

export interface PrintGoal {
  metric: PrintGoalMetric;
  target: number;
  /** Year-to-date value. */
  current: number;
}
