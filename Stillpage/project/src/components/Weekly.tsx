import { CalendarDays, ChevronLeft, ChevronRight, LockKeyhole, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { computeWeeklyWellnessSummary, dayKey, monthDay, shiftDay, shortDay } from '../lib/journal'
import type { DiaryEntry, Metric, Reflection } from '../types/journal'
import { RouteBadge } from './shared'

const metricLabels = { mood: 'Mood', energy: 'Energy', sleep: 'Sleep quality' }
const chartFilters = ['all', 'mood', 'energy', 'sleep'] as const

export function Weekly({ entries, end, onDate, onReflect, reflection, reflecting, onCheckIn }: {
  entries: DiaryEntry[]; end: string; onDate: (date: string) => void
  onReflect: () => void; reflection?: Reflection; reflecting: boolean; onCheckIn?: () => void
}) {
  const [filter, setFilter] = useState<Metric | 'all'>('all')
  const summary = computeWeeklyWellnessSummary(entries, end)
  const isCurrent = end === dayKey()
  const chartTitle = filter === 'all' ? 'Daily wellness averages' : metricLabels[filter]
  return (
    <>
      <header className="page-heading">
        <div className="date-chip"><CalendarDays size={15} />{monthDay(summary.days[0].date)} – {monthDay(end)}</div>
        <h1>Weekly pulse.</h1>
        <p>Look for patterns in how your week felt.</p>
      </header>
      <div className="weekly-grid">
        <section className="card weekly-chart" aria-labelledby="weekly-title">
          <div className="section-bar">
            <h2 id="weekly-title">Daily check-ins</h2>
            <div className="date-controls">
              <button className="icon-button" type="button" aria-label="Previous week" onClick={() => onDate(shiftDay(end, -7))}><ChevronLeft size={18} /></button>
              <button className="icon-button" type="button" aria-label="Next week" disabled={isCurrent} onClick={() => onDate(shiftDay(end, 7) > dayKey() ? dayKey() : shiftDay(end, 7))}><ChevronRight size={18} /></button>
            </div>
          </div>
          {onCheckIn && summary.checkInCount === 0 ? (
            <div className="weekly-empty">
              <p>No check-ins this week.</p>
              <button type="button" className="button secondary" onClick={onCheckIn}>Go to today’s check-in</button>
            </div>
          ) : (
            <>
              {onCheckIn && <div className="chart-filters" role="group" aria-label="Check-in measure">
                {chartFilters.map(option => <button type="button" key={option} aria-pressed={filter === option} onClick={() => setFilter(option)}>{option === 'all' ? 'Overview' : metricLabels[option]}</button>)}
              </div>}
              <div className="plot" role="list" aria-label={`${chartTitle} from zero to five`}>
                {summary.days.map(({ date, entry, average }) => {
                  const score = filter === 'all' ? average : entry?.[filter]
                  return (
                    <div className="chart-day" role="listitem" key={date}>
                      <div className="bar-slot">
                        <div className={score === undefined ? 'bar-empty' : 'plot-bar'} style={{ height: score === undefined ? undefined : `${score * 20}%` }}>
                          {score !== undefined && <span>{score.toFixed(1)}</span>}
                        </div>
                      </div>
                      <span className="chart-day-label">{shortDay(date)}</span>
                      <span className="sr-only">{score === undefined ? 'No check-in' : `${score.toFixed(1)} out of 5`}</span>
                    </div>
                  )
                })}
              </div>
              {filter === 'all' && <p className="muted chart-note">Each bar averages the measures you logged that day. Your weekly average gives each logged day equal weight and needs at least two days.</p>}
            </>
          )}
        </section>
        <section className="card weekly-stats" aria-labelledby="weekly-stats-title">
          <h2 id="weekly-stats-title">This week at a glance</h2>
          <div className="weekly-average"><strong>{summary.average?.toFixed(1) ?? '—'}</strong><span>{summary.average === undefined ? 'Weekly average' : 'out of 5'}</span></div>
          {onCheckIn && summary.checkInCount === 1 && <p className="muted chart-note">One more check-in to see your weekly average.</p>}
          <dl>
            <div><dt>Check-in days</dt><dd>{summary.checkInCount}</dd></div>
            <div><dt>Journal days</dt><dd>{summary.entryCount}</dd></div>
            {summary.metrics.map(({ metric, average }) => (
              <div key={metric}><dt>{metricLabels[metric]}</dt><dd>{average?.toFixed(1) ?? '—'}</dd></div>
            ))}
          </dl>
        </section>
      </div>
      <section className="card weekly-reflect" aria-labelledby="weekly-reflect-title">
        <div className="section-bar">
          <div className="card-heading"><Sparkles size={19} /><h2 id="weekly-reflect-title">Reflect on this week</h2></div>
          {reflection && <RouteBadge route={reflection.route} />}
        </div>
        <p>{reflection?.text ?? 'Get a short reflection based on your journal and check-ins.'}</p>
        <div className="reflect-footer">
          <button type="button" className="button secondary" onClick={onReflect} disabled={reflecting}><Sparkles size={15} />{reflecting ? 'Reflecting…' : 'Generate reflection'}</button>
          <span className="fine-print"><LockKeyhole size={14} /> Stays on this device</span>
        </div>
      </section>
    </>
  )
}
