import { formatInTimeZone } from "date-fns-tz";
import { DEFAULT_TIMEZONE } from "@/constants";

/**
 * Parses a YYYY-MM-DD string into a UTC midnight Date without local timezone shift.
 */
export function parseDateOnly(dateString: string): Date {
  const trimmed = dateString.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (!match) {
    throw new Error(`Invalid date-only string: ${dateString}`);
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const date = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${dateString}`);
  }
  return date;
}

/**
 * Formats a date-only Date (stored as UTC midnight) as DD.MM.YYYY in UTC so no day offset occurs.
 */
export function formatDateOnly(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const day = d.getUTCDate().toString().padStart(2, "0");
  const month = (d.getUTCMonth() + 1).toString().padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}.${month}.${year}`;
}

export function toDateOnlyISO(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const day = d.getUTCDate().toString().padStart(2, "0");
  const month = (d.getUTCMonth() + 1).toString().padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${year}-${month}-${day}`;
}

/**
 * Formats a UTC timestamp in DD.MM.YYYY HH:mm (24h clock) for the given timezone.
 */
export function formatTimestamp(
  date: Date | string,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, timeZone, "dd.MM.yyyy HH:mm");
}

export function formatTimestampDate(
  date: Date | string,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, timeZone, "dd.MM.yyyy");
}

/**
 * Generates an array of YYYY-MM-DD strings between startDate and endDate (inclusive).
 */
export function getTripDateRange(startDate: Date | string, endDate: Date | string): string[] {
  const start = parseDateOnly(toDateOnlyISO(startDate));
  const end = parseDateOnly(toDateOnlyISO(endDate));
  const days: string[] = [];
  const cursor = new Date(start.getTime());

  let safety = 0;
  while (cursor.getTime() <= end.getTime() && safety < 90) {
    days.push(toDateOnlyISO(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safety++;
  }
  return days;
}

export function getCountdownDays(startDate: Date | string, now: Date = new Date()): number {
  const start = parseDateOnly(toDateOnlyISO(startDate));
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const diffMs = start.getTime() - todayUtc.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}
