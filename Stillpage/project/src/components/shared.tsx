import { Cloud, Cpu, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import type { InferenceRoute } from '../types/journal'

export function RouteBadge({ route }: { route: InferenceRoute }) {
  const Icon = route === 'in_cloud' ? Cloud : Cpu
  const text = route === 'on_device' ? 'On-device Gemini' : route === 'in_cloud' ? 'Cloud Gemini' : 'Local reflection'
  return <span className="badge route-badge"><Icon size={13} />{text}</span>
}

export function Dialog({ title, children, onClose, className = '' }: {
  title: string; children: ReactNode; onClose: () => void; className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  return (
    <dialog ref={ref} className={`dialog ${className}`} aria-labelledby="dialog-title" onCancel={event => {
      event.preventDefault()
      onClose()
    }}>
      <div className="dialog-header"><h2 id="dialog-title">{title}</h2><button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20} /></button></div>
      <div className="dialog-content">{children}</div>
    </dialog>
  )
}
