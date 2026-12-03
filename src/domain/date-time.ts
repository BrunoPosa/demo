export type IsoDate = `${number}-${number}-${number}`
export type ClockTime = `${number}:${number}`

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]

const MS_PER_DAY = 86_400_000
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const CLOCK_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/

function toUtcMs(date: IsoDate): number {
  const match = ISO_DATE_PATTERN.exec(date)
  if (!match) throw new Error(`Invalid date: ${date}`)
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

function fromUtcMs(ms: number): IsoDate {
  // toISOString is always UTC, so the browser time zone cannot shift the date.
  return new Date(ms).toISOString().slice(0, 10) as IsoDate
}

export function isIsoDate(text: string): text is IsoDate {
  return ISO_DATE_PATTERN.test(text) && fromUtcMs(toUtcMs(text as IsoDate)) === text
}

export function isClockTime(text: string): text is ClockTime {
  return CLOCK_TIME_PATTERN.test(text)
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromUtcMs(toUtcMs(date) + days * MS_PER_DAY)
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY)
}

export function weekdayOf(date: IsoDate): Weekday {
  // getUTCDay counts from Sunday; WEEKDAYS starts on Monday.
  return WEEKDAYS[(new Date(toUtcMs(date)).getUTCDay() + 6) % 7]
}

export function startOfWeek(date: IsoDate): IsoDate {
  return addDays(date, -WEEKDAYS.indexOf(weekdayOf(date)))
}

export function weekDates(weekStart: IsoDate): IsoDate[] {
  return WEEKDAYS.map((_, index) => addDays(weekStart, index))
}

export function toMinutes(time: ClockTime): number {
  const match = CLOCK_TIME_PATTERN.exec(time)
  if (!match) throw new Error(`Invalid time: ${time}`)
  return Number(match[1]) * 60 + Number(match[2])
}

export function fromMinutes(minutes: number): ClockTime {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) {
    throw new Error(`Minutes out of clock range: ${minutes}`)
  }
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0')
  return `${hours}:${String(minutes % 60).padStart(2, '0')}` as ClockTime
}

export function compareDateTime(
  a: { date: IsoDate; start: ClockTime },
  b: { date: IsoDate; start: ClockTime },
): number {
  return a.date === b.date ? toMinutes(a.start) - toMinutes(b.start) : a.date < b.date ? -1 : 1
}

export const SHORT_WEEKDAY: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
}

const SHORT_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Thu 3 Dec" — used in explanations and labels. */
export function formatShortDate(date: IsoDate): string {
  const [, month, day] = date.split('-').map(Number)
  return `${SHORT_WEEKDAY[weekdayOf(date)]} ${day} ${SHORT_MONTH[month - 1]}`
}

/** Finnish day-and-month format with weekday, "Thu 10.12." */
export function formatDayMonth(date: IsoDate): string {
  const [, month, day] = date.split('-').map(Number)
  return `${SHORT_WEEKDAY[weekdayOf(date)]} ${day}.${month}.`
}

/** Finnish numeric format "10.12.2026". */
export function formatFinnishDate(date: IsoDate): string {
  const [year, month, day] = date.split('-').map(Number)
  return `${day}.${month}.${year}`
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

const TIMESTAMP_PATTERN = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/

/**
 * "Mon 7 Dec 07:30" from an ISO timestamp. It reads the wall-clock part as
 * written, because the demo clock is local time and the browser's time zone
 * must not shift what the supervisor recorded.
 */
export function formatTimestamp(timestamp: string): string {
  const match = TIMESTAMP_PATTERN.exec(timestamp)
  if (!match || !isIsoDate(match[1]) || !isClockTime(match[2])) throw new Error(`Invalid timestamp: ${timestamp}`)
  return `${formatShortDate(match[1])} ${match[2]}`
}
