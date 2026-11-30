import { ArrowUpRight, Cloud, LockKeyhole, ShieldCheck } from 'lucide-react'
import type { RecoveryQuery } from '../lib/privacy'
import { RECOVERY_RESOURCES } from '../lib/resources'
import type { Reflection } from '../types/journal'
import { Dialog, RouteBadge } from './shared'

export interface RecoveryState {
  query: RecoveryQuery
  privateText: string
  stage: 'preview' | 'local' | 'sending' | 'result' | 'error'
  result?: Reflection
}

export function Recovery({ state, cloudEnabled, online, redesigned, onClose, onApprove, onLocal, onBack, onDiscuss }: {
  state: RecoveryState
  cloudEnabled: boolean
  online: boolean
  redesigned: boolean
  onClose: () => void
  onApprove: () => void
  onLocal: () => void
  onBack: () => void
  onDiscuss: () => void
}) {
  const sources = RECOVERY_RESOURCES[state.query.topic]
  const preview = state.stage === 'preview'
  const sending = state.stage === 'sending'
  return (
    <Dialog title={preview || sending ? 'Privacy Airlock' : 'Recovery resources'} onClose={onClose} className="recovery-dialog">
      {preview && (
        <>
          <p>Review what you’d share before asking Cloud Gemini for a short summary.</p>
          <div className="airlock-grid">
            <div className="airlock-panel local-panel">
              <h3><LockKeyhole size={17} /> Stays on this device</h3>
              <p className="private-preview">{state.privateText || 'Your journal, check-ins, and private chat.'}</p>
            </div>
            <div className="airlock-panel cloud-panel">
              <h3><Cloud size={17} /> {redesigned ? 'Sent if you approve' : 'Sent to Cloud Gemini'}</h3>
              <p className="exact-query">{state.query.text}</p>
              <details>
                <summary>Public source notes included</summary>
                <ul>
                  {sources.map(source => <li key={source.url}><strong>{source.publisher} · {source.name}</strong> {source.note}</li>)}
                </ul>
              </details>
            </div>
          </div>
          <p className="fine-print"><ShieldCheck size={16} /> Stillpage builds the query from a fixed list of topics. Firebase also receives app verification information when App Check is enabled.</p>
          {!online && <p className="notice">You’re offline. You can read the bundled resources now.</p>}
          {online && !cloudEnabled && <p className="notice">Cloud Gemini isn’t configured here. You can read the bundled resources now.</p>}
          <div className="dialog-actions">
            <button type="button" className="button secondary" onClick={onLocal}>View local resources</button>
            <button type="button" className="button primary" disabled={!cloudEnabled || !online} onClick={onApprove}><Cloud size={16} />Send to Cloud Gemini</button>
          </div>
        </>
      )}
      {sending && (
        <div className="pending-state">
          <span className="spinner" aria-hidden="true" />
          <p role="status">Requesting a summary from Cloud Gemini…</p>
          <button type="button" className="button secondary" onClick={onClose}>Close request</button>
        </div>
      )}
      {!preview && !sending && (
        <>
          {state.stage === 'error' && <p className="notice" role="alert">Cloud Gemini couldn’t return a summary. The bundled resources are available below.</p>}
          {state.result && <div className="cloud-result"><RouteBadge route={state.result.route} /><p>{state.result.text}</p></div>}
          <h3 className="results-label">Read the sources</h3>
          <ul className="resource-list">
            {sources.map(source => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noreferrer">{source.name} <ArrowUpRight size={16} /></a>
                <small>{source.publisher}</small>
                <p>{source.note}</p>
              </li>
            ))}
          </ul>
          <div className="dialog-actions">
            {(state.stage === 'local' || state.stage === 'error') && <button type="button" className="button secondary" onClick={onBack}>{redesigned && state.stage === 'local' ? 'Preview cloud question' : 'Back to preview'}</button>}
            {state.result && <button type="button" className="button primary" onClick={onDiscuss}>Reflect privately</button>}
          </div>
        </>
      )}
    </Dialog>
  )
}
