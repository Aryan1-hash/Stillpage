import { ArrowUpRight, HeartHandshake, Phone } from 'lucide-react'
import { HELPLINE_DIRECTORY, SPECIALISTS, SUPPORT_REGIONS, SUPPORT_VERIFIED_ON } from '../lib/resources'
import { Dialog } from './shared'

export function Support({ urgent, region, onRegion, onClose }: {
  urgent: boolean; region: string; onRegion: (region: string) => void; onClose: () => void
}) {
  const contact = SUPPORT_REGIONS.find(item => item.id === region)
  return (
    <Dialog title={urgent ? 'Support for right now' : 'Get support'} onClose={onClose} className="support-dialog">
      <div className="urgent-note">
        <HeartHandshake size={23} />
        <p>If you might act on thoughts of harming yourself, call your local emergency number now. If you can, ask someone you trust to stay with you.</p>
      </div>
      <section className="support-block">
        <h3>Talk to someone</h3>
        <label htmlFor="support-region">Country or region</label>
        <select id="support-region" value={region} onChange={event => onRegion(event.target.value)}>
          <option value="">Choose your location</option>
          {SUPPORT_REGIONS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        {contact ? (
          <div className="contact-card">
            <span>{contact.service} · {contact.hours}</span>
            <a href={`tel:${contact.phone.replaceAll(' ', '')}`}><Phone size={17} /> Call {contact.phone}</a>
            <p>Emergency services: <a href={`tel:${contact.emergency}`}>{contact.emergency}</a></p>
            <div className="contact-source">
              <a className="text-link" href={contact.url} target="_blank" rel="noreferrer">Service website <ArrowUpRight size={14} /></a>
              <small className="muted">Checked <time dateTime={SUPPORT_VERIFIED_ON}>{SUPPORT_VERIFIED_ON}</time></small>
            </div>
          </div>
        ) : (
          <p className="muted">Choose a location for a local number. If yours is missing, call local emergency services if there’s immediate danger.</p>
        )}
        <a className="text-link" href={HELPLINE_DIRECTORY} target="_blank" rel="noreferrer">Find a helpline in another location <ArrowUpRight size={15} /></a>
      </section>
      <section className="support-block">
        <h3>A short grounding exercise</h3>
        <ol>
          <li>If you can, place your feet on the ground and notice the support under you.</li>
          <li>Look around and name three things you can see and two things you can hear.</li>
          <li>Notice one sensation, such as your hands touching a surface. Take the next step toward support when you’re ready.</li>
        </ol>
      </section>
      <details className="specialist-guide">
        <summary>Who can help longer term?</summary>
        <dl>{SPECIALISTS.map(item => <div key={item.title}><dt>{item.title}</dt><dd>{item.detail}</dd></div>)}</dl>
      </details>
    </Dialog>
  )
}
