/**
 * Time rendering.
 *
 * Everything is stored in UTC (NFR-5.2) and everything is *read* in local site
 * time. No raw UTC string reaches the screen. The site timezone comes from
 * `GET /api/config`, so the one place a zone is named is configuration — not a
 * literal in a component.
 *
 * Formats are fixed by design-system.md §9: times `09:45` (24-hour), dates
 * `Mon 15 Dec`, durations `1h 05m`, overdue `+12m`, remaining `25m left`.
 */

/** Set once, from `GET /api/config`. Until then the browser's zone is used. */
let siteTimeZone: string | undefined

export function setSiteTimeZone(tz: string): void {
  siteTimeZone = tz
}

function zone(): Intl.DateTimeFormatOptions {
  return siteTimeZone ? { timeZone: siteTimeZone } : {}
}

function parse(value: string | null | undefined): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

/** `09:45` — 24-hour, in local site time. */
export function formatTime(value: string | null | undefined): string {
  const d = parse(value)
  if (!d) return ''
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...zone(),
  }).format(d)
}

/** `Mon 15 Dec`. */
export function formatDate(value: string | null | undefined): string {
  const d = parse(value)
  if (!d) return ''
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    ...zone(),
  }).format(d)
}

/** `15 Dec 09:52` — the audit trail's reading, date and time together. */
export function formatDateTime(value: string | null | undefined): string {
  const d = parse(value)
  if (!d) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...zone(),
  }).format(d)
}

/** The long form a screen reader should hear: `15 December 09:52`. */
export function formatDateTimeLong(value: string | null | undefined): string {
  const d = parse(value)
  if (!d) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...zone(),
  }).format(d)
}

/** `1h 05m`, or `45m` under an hour. Negative and zero both read as `0m`. */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m}m`
  return `${h}h ${String(m).padStart(2, '0')}m`
}

/** Whole minutes between two instants. */
export function minutesBetween(
  from: string | null | undefined,
  to: string | null | undefined,
): number | null {
  const a = parse(from)
  const b = parse(to)
  if (!a || !b) return null
  return Math.round((b.getTime() - a.getTime()) / 60_000)
}

/**
 * Minutes from now until `value`. Positive means still to come, negative means
 * it has passed.
 */
export function minutesUntil(value: string | null | undefined): number | null {
  const d = parse(value)
  if (!d) return null
  return Math.round((d.getTime() - Date.now()) / 60_000)
}

/**
 * Total time on premises. **Empty, never zero**, where either timestamp is
 * missing — a no-show has no duration, and saying `0m` would be a claim
 * (visit-log §4.3, FR-9.2).
 */
export function timeOnPremises(
  checkIn: string | null | undefined,
  checkOut: string | null | undefined,
): string | null {
  const mins = minutesBetween(checkIn, checkOut)
  return mins === null ? null : formatDuration(mins)
}

/** `09:45 → 10:30`. */
export function formatRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const a = formatTime(start)
  const b = formatTime(end)
  if (!a && !b) return ''
  return `${a || '—'} → ${b || '—'}`
}

/** The YYYY-MM-DD a date input wants, for today in site time. */
export function todayIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...zone(),
  }).formatToParts(new Date())
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '01'
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** `today − days`, as YYYY-MM-DD. Used by the log's range presets. */
export function isoDaysAgo(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...zone(),
  }).formatToParts(d)
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '01'
  return `${get('year')}-${get('month')}-${get('day')}`
}
