import { FilamentComparison } from '../../core/types/year-recap';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Whole numbers with separators: 18250 → "18,250". */
export function whole(n: number | null | undefined): string {
  return Math.round(n ?? 0).toLocaleString('en-US');
}

/** One decimal under 100, whole above: 4.5 → "4.5", 610.4 → "610". */
export function compact(n: number | null | undefined): string {
  const v = n ?? 0;
  return v < 100 ? (Math.round(v * 10) / 10).toLocaleString('en-US') : whole(v);
}

/** Grams as kilograms above 1 kg: 18250 → "18.3 kg", 120 → "120 g". */
export function mass(grams: number | null | undefined): string {
  const g = grams ?? 0;
  return g >= 1000 ? `${compact(g / 1000)} kg` : `${whole(g)} g`;
}

export function percent(n: number | null | undefined): string {
  return `${Math.round(n ?? 0)}%`;
}

/** 1–12 → "January"…; anything else → null. */
export function monthName(month: number | null | undefined): string | null {
  return month && month >= 1 && month <= 12 ? MONTHS[month - 1] : null;
}

export function monthInitial(index: number): string {
  return MONTHS[index].charAt(0);
}

/** 0–23 → "9 p.m.", "midnight", "noon". */
export function hourLabel(hour: number | null | undefined): string | null {
  if (hour === null || hour === undefined || hour < 0 || hour > 23) {
    return null;
  }
  if (hour === 0) return 'midnight';
  if (hour === 12) return 'noon';
  return hour < 12 ? `${hour} a.m.` : `${hour - 12} p.m.`;
}

function plural(label: string): string {
  return /(ch|sh|s|x)$/.test(label) ? `${label}es` : `${label}s`;
}

/** "That's 2.2 Golden Gate Bridges of filament", or a share of the smallest one. */
export function comparisonLine(c: FilamentComparison | null): string | null {
  if (!c || !(c.multiple > 0)) return null;
  if (c.multiple < 1) {
    return `That's ${Math.round(c.multiple * 100)}% of a ${c.label} of filament.`;
  }
  const m = Math.round(c.multiple * 10) / 10;
  return m === 1
    ? `That's one ${c.label} of filament.`
    : `That's ${m.toLocaleString('en-US')} ${plural(c.label)} of filament.`;
}
