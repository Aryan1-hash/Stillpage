import type { CheckIn, DiaryEntry, Metric } from '../types/journal'

export const ENTRY_LIMIT = 8_000
export const CHAT_LIMIT = 2_000
export const METRICS = ['mood', 'energy', 'sleep'] as const satisfies readonly Metric[]

export function dayKey(date = new Date()): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
    .join('-')
}

export function fromDayKey(value: string): Date {
  return new Date(`${value}T12:00:00`)
}

export function shiftDay(value: string, amount: number): string {
  const date = fromDayKey(value)
  date.setDate(date.getDate() + amount)
  return dayKey(date)
}

export function relativeWeek(end: string): string[] {
  return Array.from({ length: 7 }, (_, index) => shiftDay(end, index - 6))
}

export function initialCheckIn(entry?: CheckIn): CheckIn {
  const { mood, energy, sleep } = entry ?? {}
  return { mood, energy, sleep }
}

const formatDay = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' })
const formatShortDay = new Intl.DateTimeFormat('en', { weekday: 'short' })
const formatDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })

export function humanDay(date: string): string {
  return formatDay.format(fromDayKey(date))
}

export function shortDay(date: string): string {
  return formatShortDay.format(fromDayKey(date))
}

export function monthDay(date: string): string {
  return formatDate.format(fromDayKey(date))
}

function mean(scores: number[]): number | undefined {
  if (!scores.length) return undefined
  return scores.reduce((sum, score) => sum + score, 0) / scores.length
}

export function computeWeeklyWellnessSummary(entries: DiaryEntry[], end = dayKey()) {
  const indexed = new Map(entries.map(entry => [entry.date, entry]))
  const days = relativeWeek(end).map(date => {
    const entry = indexed.get(date)
    const scores = METRICS.flatMap(metric => entry?.[metric] ? [entry[metric]] : [])
    return { date, entry, average: mean(scores) }
  })
  const checkInDays = days.flatMap(day => day.average === undefined ? [] : [day.average])
  const average = checkInDays.length >= 2 ? mean(checkInDays) : undefined
  const metrics = METRICS.map(metric => ({
    metric,
    average: mean(days.flatMap(day => day.entry?.[metric] ? [day.entry[metric]] : [])),
  }))

  return {
    days,
    average,
    metrics,
    checkInCount: checkInDays.length,
    entryCount: days.filter(day => day.entry?.text.trim()).length,
  }
}
