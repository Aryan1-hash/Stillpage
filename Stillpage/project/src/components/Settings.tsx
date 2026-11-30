import { Cloud, Cpu, HardDrive, LockKeyhole, ShieldCheck, Trash2 } from 'lucide-react'
import type { PrivacyAuditEvent } from '../types/journal'

export type DeviceState = 'checking' | 'unavailable' | 'downloadable' | 'downloading' | 'available' | 'error'

export function Settings({ device, progress, offlineReady, cloudEnabled, audit, onDevice, onWipe }: {
  device: DeviceState
  progress?: number
  offlineReady: boolean
  cloudEnabled: boolean
  audit: PrivacyAuditEvent[]
  onDevice: () => void
  onWipe: () => void
}) {
  const deviceLabel: Record<DeviceState, string> = {
    checking: 'Checking compatibility…',
    unavailable: 'Gemini Nano is unavailable in this browser. Local reflection works with built-in prompts.',
    downloadable: 'Gemini Nano is available to download in this browser.',
    downloading: 'Chrome is preparing the local model.',
    available: 'Gemini Nano is ready for on-device reflection.',
    error: 'Chrome couldn’t initialize the local model. Local reflection remains available.',
  }
  return (
    <>
      <header className="page-heading">
        <div className="date-chip"><ShieldCheck size={15} /> Data and privacy</div>
        <h1>Privacy &amp; settings.</h1>
        <p>Manage what stays on this device and review cloud activity.</p>
      </header>
      <div className="settings-grid">
        <section className="card settings-card" aria-labelledby="device-title">
          <div className="card-heading"><Cpu size={20} /><h2 id="device-title">On-device AI</h2></div>
          <p role="status">{deviceLabel[device]}</p>
          {device === 'downloading' && <progress aria-label="Gemini Nano download progress" max={1} value={progress} />}
          <button type="button" className="button secondary" onClick={onDevice}
            disabled={device === 'checking' || device === 'downloading' || device === 'available'}>Set up local model</button>
        </section>
        <section className="card settings-card" aria-labelledby="offline-title">
          <div className="card-heading"><HardDrive size={20} /><h2 id="offline-title">Offline access</h2></div>
          <p role="status">{offlineReady ? 'Ready. Your notebook and crisis resources can open offline.' : 'Offline reload is available after the deployed app finishes its initial setup.'}</p>
          <p className="muted">A browser can clear stored site data. Keep your own copy of anything you want to retain.</p>
        </section>
        <section className="card settings-card" aria-labelledby="audit-title">
          <div className="card-heading"><Cloud size={20} /><h2 id="audit-title">Cloud activity</h2></div>
          {!cloudEnabled && <p className="muted">Cloud Gemini is unconfigured.</p>}
          {audit.length ? (
            <ul className="audit-list">
              {audit.slice(0, 20).map(event => (
                <li key={event.id}><div><strong>{event.outcome === 'sent' ? 'Summary returned' : event.outcome === 'failed' ? 'Request interrupted or unsuccessful' : 'Preview closed without sending'}</strong><span>{event.recipient}</span></div><time dateTime={event.at}>{new Date(event.at).toLocaleString()}</time></li>
              ))}
            </ul>
          ) : <p className="muted">No cloud recovery activity recorded on this device.</p>}
        </section>
        <section className="card settings-card" aria-labelledby="vault-title">
          <div className="card-heading"><LockKeyhole size={20} /><h2 id="vault-title">Local vault</h2></div>
          <p>Your entries, check-ins, chat history and privacy activity are stored in this browser profile.</p>
          <button type="button" className="button danger-outline" onClick={onWipe}><Trash2 size={16} />Clear local vault</button>
        </section>
      </div>
    </>
  )
}
