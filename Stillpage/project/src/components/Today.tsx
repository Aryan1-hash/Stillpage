import { CalendarDays, ChevronLeft, ChevronRight, Cloud, Frown, HeartHandshake, Laugh, Meh, Moon, Save, Smile, SmilePlus, Sparkles, Sun } from 'lucide-react'
import { useState } from 'react'
import { dayKey, ENTRY_LIMIT, humanDay, shiftDay } from '../lib/journal'
import { SCORES, type CheckIn, type Metric, type Reflection, type Score } from '../types/journal'
import { RouteBadge } from './shared'

export interface Draft extends CheckIn {
  text: string
}

const moodIcons = [Frown, Meh, Smile, SmilePlus, Laugh]
const moodLabels = ['Very low', 'Low', 'Okay', 'Good', 'Very good']

function CheckInCard({ draft, onChange }: { draft: Draft; onChange: (key: Metric, score?: Score) => void }) {
  return (
    <section className="card check-in" aria-labelledby="check-in-title">
      <div className="card-heading"><Sun size={19} /><h2 id="check-in-title">Daily check-in</h2></div>
      <p className="muted card-caption">A quick read on how you feel.</p>
      <fieldset>
        <legend>Mood</legend>
        <div className="mood-options">
          {SCORES.map((score, index) => {
            const Icon = moodIcons[index]
            return (
              <button key={score} type="button" className="mood-option" title={moodLabels[index]}
                aria-label={moodLabels[index]} aria-pressed={draft.mood === score}
                onClick={() => onChange('mood', draft.mood === score ? undefined : score)}>
                <Icon size={21} strokeWidth={1.7} />
              </button>
            )
          })}
        </div>
        <div className="mood-scale muted"><span>Very low</span><span>Very good</span></div>
      </fieldset>
      {(['energy', 'sleep'] as const).map(metric => (
        <fieldset key={metric}>
          <legend>{metric === 'energy' ? 'Energy' : 'Sleep quality'}</legend>
          <div className="segments">
            {([1, 3, 5] as const).map((score, index) => (
              <button key={score} type="button" aria-pressed={draft[metric] === score}
                onClick={() => onChange(metric, draft[metric] === score ? undefined : score)}>
                {(metric === 'energy' ? ['Low', 'Steady', 'High'] : ['Poor', 'Okay', 'Good'])[index]}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <p className="check-in-note muted">Your check-in saves with this page.</p>
    </section>
  )
}

export function Today({
  date, draft, onChange, onDate, onSave, onRecovery, onLocalResources, dirty, saving, canSave, isStored, recoverySuggested, onReflect, reflection, reflecting,
}: {
  date: string; draft: Draft; onChange: (draft: Draft) => void; onDate: (date: string) => void
  onSave: () => void; onRecovery: () => void; onLocalResources?: () => void; dirty: boolean; saving: boolean; canSave: boolean; isStored: boolean
  recoverySuggested: boolean; onReflect: () => void; reflection?: Reflection; reflecting: boolean
}) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const today = dayKey()
  const resources = (
    <section className="recovery-card" aria-labelledby="recovery-title">
      <div className="card-heading"><HeartHandshake size={20} /><h2 id="recovery-title">Outside perspective</h2></div>
      {(!onLocalResources || recoverySuggested) && <p>{recoverySuggested ? 'If this has been weighing on you for a while, you can explore a few practical resources.' : 'Explore practical wellbeing resources when you want another perspective.'}</p>}
      {onLocalResources ? (
        <div className="resource-actions">
          <button className="text-button" type="button" onClick={onLocalResources}>Browse resources</button>
          <button className="button secondary cloud-preview-button" type="button" onClick={onRecovery}><Cloud size={16} />Preview cloud question</button>
        </div>
      ) : <button type="button" className="text-button" onClick={onRecovery}>Explore resources <ChevronRight size={17} /></button>}
    </section>
  )
  return (
    <>
      <header className="page-heading">
        <div className="date-chip"><CalendarDays size={15} /><time dateTime={date}>{humanDay(date)}</time></div>
        <h1>{date === today ? 'Today’s page.' : 'A past page.'}</h1>
        {!onLocalResources && <p>A quiet place to put down what’s on your mind.</p>}
      </header>
      <div className="today-grid">
        <section className="card notebook" aria-labelledby="notebook-title">
          <div className="notebook-header">
            <div className="card-heading"><Moon className="notebook-icon" size={18} /><h2 id="notebook-title">Daily journal</h2></div>
            <div className="date-controls">
              <button type="button" className="icon-button" aria-label="Previous day" onClick={() => onDate(shiftDay(date, -1))}><ChevronLeft size={18} /></button>
              <button type="button" className="icon-button" aria-label="Choose a journal date" aria-expanded={pickerOpen} onClick={() => setPickerOpen(!pickerOpen)}><CalendarDays size={17} /></button>
              <button type="button" className="icon-button" aria-label="Next day" disabled={date >= today} onClick={() => onDate(shiftDay(date, 1))}><ChevronRight size={18} /></button>
              {pickerOpen && (
                <div className="date-popover">
                  <label htmlFor="journal-date">Jump to date</label>
                  <input id="journal-date" type="date" value={date} max={today} onChange={event => {
                    if (event.target.value && event.target.value <= today) {
                      onDate(event.target.value)
                      setPickerOpen(false)
                    }
                  }} />
                </div>
              )}
            </div>
          </div>
          <label className="sr-only" htmlFor="journal-text">Journal entry for {humanDay(date)}</label>
          <textarea id="journal-text" className="journal-text" placeholder="What’s on your mind today?"
            value={draft.text} maxLength={ENTRY_LIMIT} onChange={event => onChange({ ...draft, text: event.target.value })} />
          <footer className="notebook-footer">
            <span className="muted save-state" role="status">{saving ? 'Saving…' : dirty ? 'Unsaved changes' : isStored ? 'Saved on this device' : 'Your page is private'}</span>
            <span className="muted entry-count">{draft.text.length.toLocaleString()} / {ENTRY_LIMIT.toLocaleString()}</span>
            <button type="button" className="button primary" disabled={!dirty || saving || !canSave} onClick={onSave}><Save size={16} />Save page</button>
          </footer>
          <div className="daily-reflect">
            <div>
              <button type="button" className="text-button" disabled={!draft.text.trim() || reflecting} onClick={onReflect}><Sparkles size={16} />{reflecting ? 'Reflecting…' : onLocalResources ? 'Reflect privately' : 'Reflect on this page'}</button>
              {reflection && <RouteBadge route={reflection.route} />}
            </div>
            {reflection && <p>{reflection.text}</p>}
          </div>
        </section>
        <aside className="side-stack" aria-label="Daily tools">
          <CheckInCard draft={draft} onChange={(key, score) => onChange({ ...draft, [key]: score })} />
          {!onLocalResources && resources}
        </aside>
      </div>
      {onLocalResources && resources}
    </>
  )
}
