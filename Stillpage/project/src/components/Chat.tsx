import { ArrowUp, LockKeyhole, MessageCircle, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CHAT_LIMIT } from '../lib/journal'
import type { ChatMessage } from '../types/journal'
import { RouteBadge } from './shared'

const prompts = ['Help me reflect on a difficult day', 'Give me a short grounding exercise', 'Help me wind down this evening']

export function Chat({ messages, busy, unavailable, onSend, onDraft }: {
  messages: ChatMessage[]; busy: boolean; unavailable: boolean
  onSend: (message: string) => Promise<boolean>; onDraft: (message: string) => void
}) {
  const [draft, setDraft] = useState('')
  const textarea = useRef<HTMLTextAreaElement>(null)
  const scrollbox = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = scrollbox.current
    if (box) box.scrollTop = box.scrollHeight
  }, [messages, busy])

  async function submit() {
    if (busy || unavailable || !draft.trim()) return
    if (await onSend(draft)) setDraft(current => current === draft ? '' : current)
  }

  return (
    <>
      <header className="page-heading">
        <div className="date-chip"><LockKeyhole size={14} /> On this device</div>
        <h1>Private chat.</h1>
        <p>Talk through something you’ve been carrying.</p>
      </header>
      <section className="card chat-card" aria-label="Private chat">
        <div className="chat-header"><div className="card-heading"><MessageCircle size={19} /><h2>Reflection companion</h2></div></div>
        <div className="chat-history" ref={scrollbox} role="log" aria-label="Chat messages">
          {messages.length === 0 && (
            <div className="chat-welcome">
              <div className="welcome-icon"><Sparkles size={24} /></div>
              <h3>What would you like to talk through?</h3>
              <div className="prompt-buttons">
                {prompts.map(prompt => (
                  <button type="button" key={prompt} className="button secondary" onClick={() => {
                    setDraft(prompt)
                    textarea.current?.focus()
                  }}>{prompt}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map(message => (
            <article className={`chat-message ${message.role}`} key={message.id} aria-label={message.role === 'user' ? 'You' : 'Stillpage'}>
              <div className="message-meta"><strong>{message.role === 'user' ? 'You' : 'Stillpage'}</strong>{message.route && <RouteBadge route={message.route} />}</div>
              <p>{message.text}</p>
            </article>
          ))}
          {busy && <p className="muted chat-pending">Reflecting…</p>}
        </div>
        <form className="chat-compose" onSubmit={event => { event.preventDefault(); void submit() }}>
          <label className="sr-only" htmlFor="chat-text">Private message</label>
          <textarea ref={textarea} id="chat-text" placeholder="Write a private message…" rows={2} maxLength={CHAT_LIMIT} value={draft}
            onChange={event => { setDraft(event.target.value); onDraft(event.target.value) }}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void submit()
              }
            }} />
          <button type="submit" className="button primary" aria-label="Send private message" disabled={busy || unavailable || !draft.trim()}><ArrowUp size={20} /></button>
        </form>
        <p className="chat-footer fine-print">Private chat offers reflection and grounding. For urgent support, use Get support.</p>
      </section>
    </>
  )
}
