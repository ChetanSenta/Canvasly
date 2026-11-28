/** Human-friendly relative timestamps for dashboard cards. */
export function formatRelativeTime(value: string | number | Date, now = Date.now()): string {
  const date = new Date(value);
  const time = date.getTime();
  if (!Number.isFinite(time)) return "Unknown";

  const diffMs = time - now;
  const abs = Math.abs(diffMs);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const week = 7 * day;

  let unit: Intl.RelativeTimeFormatUnit = "minute";
  let divisor = minute;
  if (abs >= week) {
    unit = "week";
    divisor = week;
  } else if (abs >= day) {
    unit = "day";
    divisor = day;
  } else if (abs >= hour) {
    unit = "hour";
    divisor = hour;
  }

  const valueInUnits = Math.round(diffMs / divisor);
  try {
    return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(valueInUnits, unit);
  } catch {
    return date.toLocaleDateString();
  }
}
