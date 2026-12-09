import { PAISE_PER_RUPEE, type Currency } from '@app/shared';

const LOCALE = 'en-IN';

const moneyFormatters = new Map<string, Intl.NumberFormat>();

function moneyFormatter(currency: Currency): Intl.NumberFormat {
  let formatter = moneyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    moneyFormatters.set(currency, formatter);
  }
  return formatter;
}

/** Money crosses the API as integer paise; it is formatted only here. */
export function formatMoney(paise: number, currency: Currency): string {
  if (paise === 0) return 'Free';
  return moneyFormatter(currency).format(paise / PAISE_PER_RUPEE);
}

const dateFormatter = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' });
const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const timeFormatter = new Intl.DateTimeFormat(LOCALE, { timeStyle: 'short' });

/** Dates travel as UTC ISO strings and are shown in the viewer's local time. */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

/** "12 Jan 2027, 10:00 am – 1:00 pm" on one day, or two full date-times across days. */
export function formatDateTimeRange(startIso: string, endIso: string | null): string {
  if (!endIso) return formatDateTime(startIso);
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (start.toDateString() === end.toDateString()) {
    return `${dateTimeFormatter.format(start)} – ${timeFormatter.format(end)}`;
  }
  return `${dateTimeFormatter.format(start)} – ${dateTimeFormatter.format(end)}`;
}

/** "3 h", "1 h 30 min" or "2 days"; null when the course has no end date. */
export function formatSessionLength(startIso: string, endIso: string | null): string | null {
  if (!endIso) return null;
  const minutes = Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60_000);
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  if (minutes >= 24 * 60) return pluralize(Math.round(minutes / (24 * 60)), 'day');
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Formats a duration as `m:ss` (or `h:mm:ss`), for the seat-hold countdown. */
export function formatCountdown(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
  return `${minutes}:${ss}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
