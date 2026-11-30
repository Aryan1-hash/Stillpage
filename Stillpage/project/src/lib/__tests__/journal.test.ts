import { describe, expect, it } from 'vitest'
import type { DiaryEntry } from '../../types/journal'
import { computeWeeklyWellnessSummary, dayKey, relativeWeek, shiftDay } from '../journal'

function entry(date: string, values: Partial<DiaryEntry> = {}): DiaryEntry {
  return { date, text: '', revision: date, updatedAt: `${date}T12:00:00Z`, ...values }
}

describe('calendar boundaries', () => {
  it('uses the local calendar and rolls over years and leap years', () => {
    expect(dayKey(new Date(2026, 10, 30, 0, 1))).toBe('2026-11-30')
    expect(shiftDay('2025-12-31', 1)).toBe('2026-01-01')
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29')
    expect(shiftDay('2027-03-01', -1)).toBe('2027-02-28')
    expect(relativeWeek('2026-01-03')).toHaveLength(7)
    expect(relativeWeek('2026-01-03')[0]).toBe('2025-12-28')
  })
})

describe('weekly wellness calculations', () => {
  it('shows missing data and requires two check-in days for an overall average', () => {
    const week = computeWeeklyWellnessSummary([entry('2026-04-03', { mood: 4 }), entry('2026-04-02', { text: 'Journal only' })], '2026-04-03')
    expect(week.average).toBeUndefined()
    expect(week.checkInCount).toBe(1)
    expect(week.entryCount).toBe(1)
    expect(week.metrics[1].average).toBeUndefined()
  })

  it('weights days equally, ignores future and older entries, and tracks component averages', () => {
    const week = computeWeeklyWellnessSummary([
      entry('2026-04-01', { mood: 1, sleep: 3, energy: 5, text: 'First' }),
      entry('2026-04-02', { mood: 5, text: 'Second' }),
      entry('2026-03-27', { mood: 1, text: 'Old' }),
      entry('2026-04-04', { mood: 1, text: 'Future' }),
    ], '2026-04-03')
    expect(week.average).toBe(4)
    expect(week.metrics.map(item => item.average)).toEqual([3, 5, 3])
    expect(week.checkInCount).toBe(2)
    expect(week.entryCount).toBe(2)
  })
})
