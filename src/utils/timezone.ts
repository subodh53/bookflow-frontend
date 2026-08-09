/**
 * Timezone helpers for business-local time handling.
 *
 * The mock API (and the real backend later) generates slots in the *business*
 * timezone. These helpers convert between UTC instants and business wall-clock
 * values using Intl (no heavy tz database dependency).
 */

export interface ZonedDateTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  /** 0 = Sunday … 6 = Saturday */
  weekday: number
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function tzOffsetMs(timeZone: string, date: Date): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const parts = dtf.formatToParts(date)
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'))
  return asUtc - date.getTime()
}

/** Build a UTC instant for a wall-clock time expressed in `timeZone`. */
export function zonedDateTimeToUtc(
  timeZone: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
): Date {
  const naive = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  return new Date(naive.getTime() - tzOffsetMs(timeZone, naive))
}

/** Convert a UTC instant to the wall-clock components it shows in `timeZone`. */
export function utcToZonedDateTime(date: Date, timeZone: string): ZonedDateTime {
  const shifted = new Date(date.getTime() + tzOffsetMs(timeZone, date))
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
  }
}

/** "YYYY-MM-DD" wall-clock date key for an instant in `timeZone`. */
export function toDateKey(date: Date, timeZone: string): string {
  const z = utcToZonedDateTime(date, timeZone)
  return `${z.year}-${pad(z.month)}-${pad(z.day)}`
}

export function toDateTimeKey(date: Date, timeZone: string): string {
  const z = utcToZonedDateTime(date, timeZone)
  return `${z.year}-${pad(z.month)}-${pad(z.day)}T${pad(z.hour)}:${pad(z.minute)}`
}

/** UTC instant for the start of a wall-clock date key in `timeZone`. */
export function dateKeyToZonedDate(dateKey: string, timeZone: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number)
  return zonedDateTimeToUtc(timeZone, y ?? 0, m ?? 1, d ?? 1, 0, 0)
}

export function nowInZone(timeZone: string): ZonedDateTime {
  return utcToZonedDateTime(new Date(), timeZone)
}

export function parseWallTime(hhmm: string): { hours: number; minutes: number } {
  const [h, m] = hhmm.split(':').map(Number)
  return { hours: h ?? 0, minutes: m ?? 0 }
}

/** "h:mm AM/PM" for an ISO instant, in `timeZone`. */
export function formatTimeInZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(
    new Date(iso),
  )
}

export function formatDateInZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso))
}

export function formatLongDateInZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso))
}
