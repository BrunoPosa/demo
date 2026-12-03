import { describe, expect, it } from 'vitest'
import {
  addDays,
  daysBetween,
  formatDuration,
  formatDayMonth,
  formatFinnishDate,
  formatShortDate,
  formatTimestamp,
  fromMinutes,
  isClockTime,
  isIsoDate,
  startOfWeek,
  toMinutes,
  weekDates,
  weekdayOf,
} from './date-time'

describe('calendar dates', () => {
  it('derives weekdays of the demo week', () => {
    expect(weekdayOf('2026-12-07')).toBe('mon')
    expect(weekdayOf('2026-12-10')).toBe('thu')
    expect(weekdayOf('2026-12-13')).toBe('sun')
  })

  it('crosses month and year boundaries', () => {
    expect(addDays('2026-11-30', -1)).toBe('2026-11-29')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2026-11-30', '2026-12-20')).toBe(20)
  })

  it('finds the Monday that starts a week, including on Monday and Sunday', () => {
    expect(startOfWeek('2026-12-07')).toBe('2026-12-07')
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07')
    expect(startOfWeek('2026-12-03')).toBe('2026-11-30')
    expect(weekDates('2026-12-07')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ])
  })

  it('rejects impossible dates', () => {
    expect(isIsoDate('2026-12-10')).toBe(true)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('10.12.2026')).toBe(false)
  })

  it('formats dates for labels', () => {
    expect(formatShortDate('2026-12-03')).toBe('Thu 3 Dec')
    expect(formatFinnishDate('2026-12-10')).toBe('10.12.2026')
    expect(formatDayMonth('2026-12-10')).toBe('Thu 10.12.')
  })
})

describe('clock times', () => {
  it('converts between HH:MM and minutes at the day boundaries', () => {
    expect(toMinutes('00:00')).toBe(0)
    expect(toMinutes('08:30')).toBe(510)
    expect(toMinutes('23:59')).toBe(1439)
    expect(fromMinutes(0)).toBe('00:00')
    expect(fromMinutes(735)).toBe('12:15')
    expect(fromMinutes(1439)).toBe('23:59')
  })

  it('refuses times outside one day', () => {
    expect(() => fromMinutes(1440)).toThrow()
    expect(() => fromMinutes(-1)).toThrow()
    expect(() => toMinutes('24:00')).toThrow()
    expect(isClockTime('7:30')).toBe(false)
  })

  it('formats durations', () => {
    expect(formatDuration(180)).toBe('3 h')
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(375)).toBe('6 h 15 min')
  })
})

describe('timestamps', () => {
  it('shows the stored wall-clock time without shifting it to the browser time zone', () => {
    expect(formatTimestamp('2026-12-07T07:30:00+02:00')).toBe('Mon 7 Dec 07:30')
    expect(formatTimestamp('2026-12-10T23:05:00-05:00')).toBe('Thu 10 Dec 23:05')
  })

  it('rejects text that is not a timestamp', () => {
    expect(() => formatTimestamp('yesterday')).toThrow('Invalid timestamp: yesterday')
  })
})
