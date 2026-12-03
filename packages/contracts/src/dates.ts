import { z } from 'zod';

/** Precision of a historical date. Never converted through JS Date (avoids timezone shifts). */
export const datePrecisionSchema = z.enum(['day', 'month', 'year', 'range', 'approximate', 'unknown']);
export type DatePrecision = z.infer<typeof datePrecisionSchema>;

export const datePartSchema = z
  .object({
    year: z.number().int().min(1500).max(2100),
    month: z.number().int().min(1).max(12).optional(),
    day: z.number().int().min(1).max(31).optional(),
  })
  .strict()
  .refine((d) => d.day === undefined || d.month !== undefined, { message: 'day requires month' })
  .refine((d) => d.day === undefined || d.month === undefined || d.day <= daysInMonth(d.year, d.month), {
    message: 'invalid calendar day',
  });
export type DatePart = z.infer<typeof datePartSchema>;

export const historicalDateSchema = z
  .object({
    start: datePartSchema.optional(),
    end: datePartSchema.optional(),
    precision: datePrecisionSchema,
    /** Original source wording, kept for transparency, e.g. "the fall of '85". */
    sourceWording: z.string().max(200).optional(),
  })
  .strict()
  .refine((d) => d.precision === 'unknown' || d.start !== undefined, { message: 'start required unless unknown' })
  .refine((d) => d.precision !== 'range' || d.end !== undefined, { message: 'range requires end' })
  .refine((d) => !d.start || !d.end || compareParts(d.end, d.start, 'determinate') >= 0, {
    message: 'end precedes start',
  });
export type HistoricalDate = z.infer<typeof historicalDateSchema>;

export function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  return [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31;
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Earliest ISO day (YYYY-MM-DD) a date part could denote. */
export function earliestOf(p: DatePart): string {
  return `${pad(p.year, 4)}-${pad(p.month ?? 1)}-${pad(p.day ?? 1)}`;
}

/** Latest ISO day a date part could denote. */
export function latestOf(p: DatePart): string {
  const month = p.month ?? 12;
  const day = p.day ?? daysInMonth(p.year, month);
  return `${pad(p.year, 4)}-${pad(month)}-${pad(day)}`;
}

/**
 * Compare two parts. In 'determinate' mode, parts whose comparison depends on unknown
 * month/day compare as equal (0) so validation never rejects an uncertain-but-possible order.
 */
export function compareParts(a: DatePart, b: DatePart, mode: 'determinate' | 'earliest' = 'earliest'): number {
  if (mode === 'earliest') return earliestOf(a).localeCompare(earliestOf(b));
  if (a.year !== b.year) return a.year - b.year;
  if (a.month === undefined || b.month === undefined) return 0;
  if (a.month !== b.month) return a.month - b.month;
  if (a.day === undefined || b.day === undefined) return 0;
  return a.day - b.day;
}

/** Derived bounds for sorting/filtering. Explicitly not asserted exact dates. */
export function dateBounds(d: HistoricalDate): { earliest: string | null; latest: string | null } {
  if (!d.start) return { earliest: null, latest: null };
  return { earliest: earliestOf(d.start), latest: latestOf(d.end ?? d.start) };
}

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

function formatPart(p: DatePart): string {
  if (p.month === undefined) return String(p.year);
  const m = MONTHS[p.month - 1];
  if (p.day === undefined) return `${m} ${p.year}`;
  return `${p.day} ${m} ${p.year}`;
}

/** Human label respecting precision. A year-only date never renders as 1 January. */
export function formatHistoricalDate(d: HistoricalDate): string {
  if (d.precision === 'unknown' || !d.start) return 'Date unknown';
  const start = formatPart(d.start);
  const prefix = d.precision === 'approximate' ? 'c. ' : '';
  if (!d.end) return prefix + start;
  const end = formatPart(d.end);
  if (start === end) return prefix + start;
  // Compact same-month day ranges: "29–30 December 1896"
  if (d.start.year === d.end.year && d.start.month && d.start.month === d.end.month && d.start.day && d.end.day) {
    return `${prefix}${d.start.day}–${d.end.day} ${MONTHS[d.start.month - 1]} ${d.end.year}`;
  }
  // Compact same-year month ranges: "May–June 1888"
  if (d.start.year === d.end.year && d.start.day === undefined && d.end.day === undefined && d.start.month && d.end.month) {
    return `${prefix}${MONTHS[d.start.month - 1]}–${MONTHS[d.end.month - 1]} ${d.end.year}`;
  }
  return `${prefix}${start}–${end}`;
}

/** Year used for timeline placement (start year, or null when unknown). */
export function startYear(d: HistoricalDate): number | null {
  return d.start?.year ?? null;
}
