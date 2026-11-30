import { BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, CircleHelp, CloudOff, LockKeyhole, Menu, MessageCircle, Settings2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { Chat } from './components/Chat'
import { Recovery, type RecoveryState } from './components/Recovery'
import { Settings, type DeviceState } from './components/Settings'
import { Dialog } from './components/shared'
import { Support } from './components/Support'
import { Today, type Draft } from './components/Today'
import { Weekly } from './components/Weekly'
import { hasFirebase } from './lib/firebase'
import { deviceSignalsCrisis, getDeviceAvailability, initializeDeviceModel, prepareRecovery, reflectLocally, requestCloudRecovery } from './lib/hybridAi'
import { dayKey, initialCheckIn, METRICS, relativeWeek } from './lib/journal'
import { assessLocalRiskTier, hasCrisisSignal } from './lib/privacy'
import { buildOfflinePsychologyReply, buildOfflineWeeklyReply, REFLECTION_INSTRUCTIONS } from './lib/psychology'
import { loadAudit, loadChat, loadDiaryEntries, loadSettings, recordAudit, saveChat, saveDiaryEntry, saveSetting, SaveConflict, wipeLocalVault } from './lib/storage'
import type { ChatMessage, DiaryEntry, PrivacyAuditEvent, Reflection } from './types/journal'

const navigation = [
  { id: 'today', text: 'Today’s page', icon: CalendarDays },
  { id: 'weekly', text: 'Weekly pulse', icon: ChartNoAxesColumnIncreasing },
  { id: 'chat', text: 'Private chat', icon: MessageCircle },
  { id: 'settings', text: 'Privacy & settings', icon: Settings2 },
] as const

const designs = [
  { id: 'folio', name: 'Folio' },
  { id: 'desk', name: 'Desk' },
  { id: 'daybook', name: 'Daybook' },
] as const

type Page = (typeof navigation)[number]['id']
type Design = (typeof designs)[number]['id']
type Modal = 'support' | 'recovery' | 'wipe'
type VaultState = 'loading' | 'ready' | 'unavailable'
type ReflectionJob = { kind: 'daily' | 'weekly'; date: string; text?: string; result?: Reflection }

if (import.meta.env.PROD && 'serviceWorker' in navigator) registerSW({ immediate: true })

function localeRegion(): string {
  const match = navigator.language.match(/-(IN|US|CA|GB)(?:-|$)/i)
  return match?.[1].toLowerCase() ?? ''
}

export default function App() {
  const [design, setDesign] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('design')
    return designs.find(option => option.id === requested)?.id
  })
  const [page, setPage] = useState<Page>('today')
  const [date, setDate] = useState(dayKey)
  const [weekEnd, setWeekEnd] = useState(dayKey)
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [audit, setAudit] = useState<PrivacyAuditEvent[]>([])
  const [vault, setVault] = useState<VaultState>('loading')
  const [saving, setSaving] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)
  const [reflection, setReflection] = useState<ReflectionJob>()
  const [notice, setNotice] = useState<{ text: string; error: boolean }>()
  const [device, setDevice] = useState<DeviceState>('checking')
  const [deviceProgress, setDeviceProgress] = useState<number>()
  const [offlineReady, setOfflineReady] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null)
  const [recovery, setRecovery] = useState<RecoveryState>()
  const [urgent, setUrgent] = useState(false)
  const [region, setRegion] = useState(localeRegion)
  const [wiping, setWiping] = useState(false)

  const generation = useRef(0)
  const activeCloudRequest = useRef<AbortController | null>(null)
  const reviewVersion = useRef(0)
  const lastCrisisText = useRef('')
  const crisisTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const chatLock = useRef(false)
  const saveLock = useRef(false)
  const vaultChannel = useRef<BroadcastChannel | null>(null)
  const main = useRef<HTMLElement>(null)

  const current = entries.find(entry => entry.date === date)
  const draft = drafts[date] ?? { text: current?.text ?? '', ...initialCheckIn(current) }
  const dirty = draft.text !== (current?.text ?? '') || METRICS.some(metric => draft[metric] !== current?.[metric])
  const dirtyAnywhere = Object.entries(drafts).some(([draftDate, item]) => {
    const stored = entries.find(entry => entry.date === draftDate)
    return item.text !== (stored?.text ?? '') || METRICS.some(metric => item[metric] !== stored?.[metric])
  })
  const risk = assessLocalRiskTier(draft.text, draft, entries, date)

  const resetVaultView = useCallback(() => {
    generation.current += 1
    reviewVersion.current += 1
    activeCloudRequest.current?.abort()
    activeCloudRequest.current = null
    clearTimeout(crisisTimer.current)
    chatLock.current = false
    saveLock.current = false
    lastCrisisText.current = ''
    setRegion(localeRegion())
    setEntries([])
    setDrafts({})
    setMessages([])
    setAudit([])
    setReflection(undefined)
    setRecovery(undefined)
    setModal(null)
    setChatBusy(false)
    setSaving(false)
    setPage('today')
    setDate(dayKey())
    setWeekEnd(dayKey())
  }, [])

  useEffect(() => {
    let active = true
    const startedAt = generation.current
    void Promise.all([loadDiaryEntries(), loadChat(), loadAudit(), loadSettings()])
      .then(([storedEntries, storedMessages, storedAudit, storedSettings]) => {
        if (!active || startedAt !== generation.current) return
        setEntries(storedEntries)
        setMessages(storedMessages)
        setAudit(storedAudit)
        if (storedSettings.region !== undefined) setRegion(storedSettings.region)
        setVault('ready')
      })
      .catch(() => {
        if (!active || startedAt !== generation.current) return
        setVault('unavailable')
        setNotice({ text: 'Stillpage couldn’t open local storage. You can read support resources, but changes can’t be saved.', error: true })
      })
    void getDeviceAvailability().then(status => { if (active) setDevice(status) })
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.ready.then(() => { if (active) setOfflineReady(true) })
    }
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('stillpage-vault')
      vaultChannel.current = channel
      channel.onmessage = event => {
        if (event.data === 'cleared') {
          resetVaultView()
          setVault('ready')
          setNotice({ text: 'The local vault was cleared in another tab.', error: false })
        }
      }
    }
    function updateConnection() { setOnline(navigator.onLine) }
    window.addEventListener('online', updateConnection)
    window.addEventListener('offline', updateConnection)
    return () => {
      active = false
      vaultChannel.current?.close()
      vaultChannel.current = null
      window.removeEventListener('online', updateConnection)
      window.removeEventListener('offline', updateConnection)
      clearTimeout(crisisTimer.current)
    }
  }, [resetVaultView])

  useEffect(() => {
    if (!dirtyAnywhere) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirtyAnywhere])

  function navigate(destination: Page) {
    reviewVersion.current += 1
    setPage(destination)
    setMobileMenu(false)
    if (destination === 'today') setDate(dayKey())
    window.scrollTo(0, 0)
    main.current?.focus()
  }

  function auditRecovery(outcome: PrivacyAuditEvent['outcome']) {
    const stamp = generation.current
    const item: PrivacyAuditEvent = { id: crypto.randomUUID(), at: new Date().toISOString(), outcome, recipient: 'Cloud Gemini' }
    void recordAudit(item).then(() => {
      if (generation.current === stamp) setAudit(previous => [item, ...previous])
    }).catch(() => {
      if (generation.current === stamp) setNotice({ text: 'The privacy activity could not be saved on this device.', error: true })
    })
  }

  function showSupport(isUrgent: boolean) {
    reviewVersion.current += 1
    if (recovery?.stage === 'preview') auditRecovery('cancelled')
    activeCloudRequest.current?.abort()
    setRecovery(undefined)
    setUrgent(isUrgent)
    setModal('support')
  }

  function showCrisis(text: string, force = false) {
    if (!force && lastCrisisText.current === text) return
    lastCrisisText.current = text
    showSupport(true)
  }

  function observeDraft(text: string) {
    clearTimeout(crisisTimer.current)
    if (hasCrisisSignal(text)) crisisTimer.current = setTimeout(() => showCrisis(text), 400)
    else lastCrisisText.current = ''
  }

  function updateDraft(next: Draft) {
    if (next.text !== draft.text) observeDraft(next.text)
    setDrafts(previous => ({ ...previous, [date]: next }))
  }

  async function saveEntry() {
    if (!dirty || saveLock.current || vault !== 'ready') return
    const stamp = generation.current
    saveLock.current = true
    setSaving(true)
    setNotice(undefined)
    if (risk === 'crisis') showCrisis(draft.text)
    const entry: DiaryEntry = { ...draft, date, revision: crypto.randomUUID(), updatedAt: new Date().toISOString() }
    try {
      await saveDiaryEntry(entry, current?.revision)
      if (generation.current !== stamp) return
      setEntries(previous => [...previous.filter(item => item.date !== date), entry])
      setDrafts(previous => {
        if (previous[date] !== draft) return previous
        const next = { ...previous }
        delete next[date]
        return next
      })
      if (risk !== 'crisis') {
        void deviceSignalsCrisis(draft.text).then(signal => {
          if (signal && generation.current === stamp) showCrisis(draft.text)
        })
      }
      setReflection(previous => previous?.kind === 'weekly' ? undefined : previous)
    } catch (error) {
      if (generation.current === stamp) {
        setNotice({ text: error instanceof SaveConflict ? error.message : 'Your page couldn’t be saved. Your draft is still in the editor.', error: true })
      }
    } finally {
      if (generation.current === stamp) {
        saveLock.current = false
        setSaving(false)
      }
    }
  }

  async function startReflection(kind: 'daily' | 'weekly') {
    const end = kind === 'daily' ? date : weekEnd
    const stamp = generation.current
    const job: ReflectionJob = { kind, date: end, text: kind === 'daily' ? draft.text : undefined }
    setReflection(job)
    const days = relativeWeek(end)
    const period = entries.filter(entry => days.includes(entry.date))
    const currentRisk = kind === 'daily' ? risk : 'calm'
    const fallback = kind === 'daily' ? buildOfflinePsychologyReply(draft.text, currentRisk) : buildOfflineWeeklyReply(period, end)
    if (kind === 'daily' && (risk === 'crisis' || await deviceSignalsCrisis(draft.text))) {
      if (generation.current === stamp) {
        showCrisis(draft.text)
        setReflection(previous => previous === job ? { ...job, result: { text: buildOfflinePsychologyReply('', 'crisis'), route: 'local_rules' } } : previous)
      }
      return
    }
    if (generation.current !== stamp) return
    const input = kind === 'daily' ? draft.text : period.map(entry => ({
      date: entry.date, text: entry.text.slice(0, 900), ...initialCheckIn(entry),
    }))
    const result = await reflectLocally(`${REFLECTION_INSTRUCTIONS}\nReflect on this ${kind === 'daily' ? 'page' : 'week'}.\n${JSON.stringify(input)}`, fallback)
    if (generation.current === stamp) setReflection(previous => previous === job ? { ...job, result } : previous)
  }

  async function sendMessage(text: string, recoveryContext?: string): Promise<boolean> {
    if (chatLock.current || vault !== 'ready') return false
    const stamp = generation.current
    chatLock.current = true
    setChatBusy(true)
    setNotice(undefined)
    const firstRisk = assessLocalRiskTier(text, {}, entries)
    const user: ChatMessage = { id: crypto.randomUUID(), role: 'user', text: text.trim(), at: new Date().toISOString() }
    let stored = false
    try {
      if (firstRisk === 'crisis') showCrisis(text)
      await saveChat(user)
      if (generation.current !== stamp) return false
      stored = true
      setMessages(previous => [...previous, user])
      const isCrisis = firstRisk === 'crisis' || (!recoveryContext && await deviceSignalsCrisis(text))
      if (generation.current !== stamp) return false
      if (isCrisis) showCrisis(text)
      const fallback = recoveryContext
        ? 'Choose one suggestion from the recovery resources that feels doable. What would make it easier to try, and what might get in the way?'
        : buildOfflinePsychologyReply(text, isCrisis ? 'crisis' : firstRisk)
      const context = [...messages.slice(-6), user].map(message => ({ role: message.role, text: message.text.slice(0, 600) }))
      const response: Reflection = isCrisis
        ? { text: fallback, route: 'local_rules' }
        : await reflectLocally(
          `${REFLECTION_INSTRUCTIONS}\n${JSON.stringify({ conversation: context, publicRecoverySummary: recoveryContext })}`,
          fallback,
        )
      if (generation.current !== stamp) return false
      const assistant: ChatMessage = {
        id: crypto.randomUUID(), role: 'assistant', ...response,
        at: new Date(Math.max(Date.now(), Date.parse(user.at) + 1)).toISOString(),
      }
      await saveChat(assistant)
      if (generation.current === stamp) setMessages(previous => [...previous, assistant])
      return generation.current === stamp
    } catch {
      if (generation.current === stamp) setNotice({ text: 'Stillpage couldn’t store this chat on your device.', error: true })
      return stored && generation.current === stamp
    } finally {
      if (generation.current === stamp) {
        chatLock.current = false
        setChatBusy(false)
      }
    }
  }

  async function openRecovery(stage: 'preview' | 'local' = 'preview') {
    const privateText = draft.text
    const review = ++reviewVersion.current
    if (risk === 'crisis' || await deviceSignalsCrisis(privateText)) {
      if (reviewVersion.current === review) showCrisis(privateText, true)
      return
    }
    if (reviewVersion.current === review) {
      setRecovery({ query: prepareRecovery(privateText), privateText, stage })
      setModal('recovery')
    }
  }

  function closeRecovery() {
    reviewVersion.current += 1
    if (recovery?.stage === 'preview') auditRecovery('cancelled')
    activeCloudRequest.current?.abort()
    setRecovery(undefined)
    setModal(null)
  }

  async function approveRecovery() {
    if (recovery?.stage !== 'preview' || !hasFirebase || !navigator.onLine || activeCloudRequest.current) return
    if (hasCrisisSignal(recovery.privateText)) {
      showCrisis(recovery.privateText, true)
      return
    }
    const stamp = generation.current
    const request = new AbortController()
    activeCloudRequest.current = request
    const approved = recovery
    setRecovery({ ...approved, stage: 'sending' })
    try {
      const result = await requestCloudRecovery(approved.query, request.signal)
      if (generation.current !== stamp) return
      auditRecovery('sent')
      if (!request.signal.aborted) setRecovery({ ...approved, stage: 'result', result })
    } catch {
      if (generation.current !== stamp) return
      auditRecovery('failed')
      if (!request.signal.aborted) setRecovery({ ...approved, stage: 'error' })
    } finally {
      if (activeCloudRequest.current === request) activeCloudRequest.current = null
    }
  }

  async function configureDevice() {
    setDevice('downloading')
    setDeviceProgress(undefined)
    try {
      await initializeDeviceModel(progress => setDeviceProgress(Math.min(Math.max(0, progress), 1)))
      setDevice(await getDeviceAvailability())
    } catch {
      setDevice('error')
    }
  }

  async function clearVault() {
    if (wiping) return
    setWiping(true)
    generation.current += 1
    reviewVersion.current += 1
    activeCloudRequest.current?.abort()
    activeCloudRequest.current = null
    clearTimeout(crisisTimer.current)
    chatLock.current = false
    saveLock.current = false
    setChatBusy(false)
    setSaving(false)
    try {
      await wipeLocalVault()
      resetVaultView()
      setVault('ready')
      vaultChannel.current?.postMessage('cleared')
      setNotice({ text: 'The local vault has been cleared.', error: false })
    } catch {
      setNotice({ text: 'The local vault could not be cleared. Try again.', error: true })
      setReflection(previous => previous?.result ? previous : undefined)
      setModal(null)
    } finally {
      setWiping(false)
    }
  }

  const daily = reflection?.kind === 'daily' && reflection.date === date && reflection.text === draft.text ? reflection : undefined
  const weekly = reflection?.kind === 'weekly' && reflection.date === weekEnd ? reflection : undefined

  function chooseDesign(next: Design) {
    const url = new URL(window.location.href)
    url.searchParams.set('design', next)
    window.history.replaceState(window.history.state, '', url)
    setDesign(next)
    setMobileMenu(false)
  }

  return (
    <div className="app-shell" data-design={design}>
      <a href="#main" className="skip-link">Skip to notebook</a>
      <aside className={`sidebar ${mobileMenu ? 'mobile-open' : ''}`}>
        <button className="brand" type="button" onClick={() => navigate('today')} aria-label="Stillpage home">
          <span className="brand-mark"><BookOpen size={24} strokeWidth={1.7} /></span><span>Stillpage</span>
        </button>
        <button type="button" className="icon-button mobile-toggle" aria-label={mobileMenu ? 'Close navigation' : 'Open navigation'}
          aria-controls="site-nav" aria-expanded={mobileMenu} onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X size={23} /> : <Menu size={23} />}</button>
        <nav className="navigation" id="site-nav" aria-label="Notebook navigation">
          {navigation.map(({ id, text, icon: Icon }) => <button type="button" className="nav-button" aria-current={page === id ? 'page' : undefined} key={id} onClick={() => navigate(id)}><Icon size={19} />{text}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <button type="button" className="nav-button support-link" onClick={() => { setMobileMenu(false); showSupport(false) }}><CircleHelp size={19} />Get support</button>
        </div>
      </aside>
      <div className="content-wrap">
        <div className="topbar">
          <div className="topbar-inner">
            {design ? (
              <div className="design-picker" role="group" aria-label="Design demos">
                <span className="design-picker-label">Design preview</span>
                {designs.map(({ id, name }) => <button key={id} type="button" aria-pressed={design === id} onClick={() => chooseDesign(id)}>{name}</button>)}
              </div>
            ) : <span className="topbar-label">My notebook</span>}
            <div className="topbar-status">
              {!online && <span className="badge offline-badge"><CloudOff size={15} /> Offline</span>}
              <button type="button" className="badge privacy-badge" onClick={() => navigate('settings')}><LockKeyhole size={14} /> <span>Private by default</span></button>
              {design && <button type="button" className="icon-button compact-support" aria-label="Get support" onClick={() => { setMobileMenu(false); showSupport(false) }}><CircleHelp size={20} /></button>}
            </div>
          </div>
        </div>
        <main id="main" ref={main} tabIndex={-1} className="main-content">
          {notice && <div className={`app-notice ${notice.error ? 'error' : ''}`} role={notice.error ? 'alert' : 'status'}>
            <p>{notice.text}</p><button type="button" aria-label="Dismiss message" className="icon-button" onClick={() => setNotice(undefined)}><X size={17} /></button>
          </div>}
          {page === 'today' && (
            <Today date={date} draft={draft} onChange={updateDraft} onDate={next => { reviewVersion.current += 1; setDate(next) }} onSave={() => { void saveEntry() }}
              onRecovery={() => { void openRecovery() }} dirty={dirty} saving={saving || vault === 'loading'} canSave={vault === 'ready'} isStored={Boolean(current)}
              onLocalResources={design ? () => { void openRecovery('local') } : undefined}
              recoverySuggested={risk === 'persistent_distress'} onReflect={() => { void startReflection('daily') }}
              reflection={daily?.result} reflecting={Boolean(daily && !daily.result)} />
          )}
          {page === 'weekly' && (
            <Weekly entries={entries} end={weekEnd} onDate={setWeekEnd} onReflect={() => { void startReflection('weekly') }}
              reflection={weekly?.result} reflecting={Boolean(weekly && !weekly.result)} onCheckIn={design ? () => { setDate(dayKey()); navigate('today') } : undefined} />
          )}
          {page === 'chat' && <Chat messages={messages} busy={chatBusy} unavailable={vault !== 'ready'} onSend={sendMessage} onDraft={observeDraft} />}
          {page === 'settings' && (
            <Settings device={device} progress={deviceProgress} offlineReady={offlineReady} cloudEnabled={hasFirebase}
              audit={audit} onDevice={() => { void configureDevice() }} onWipe={() => { setModal('wipe') }} />
          )}
        </main>
      </div>
      {modal === 'support' && <Support urgent={urgent} region={region} onRegion={next => {
        setRegion(next)
        void saveSetting('region', next).catch(() => {
          setNotice({ text: 'Your support region couldn’t be saved for next time.', error: true })
        })
      }} onClose={() => setModal(null)} />}
      {modal === 'recovery' && recovery && (
        <Recovery state={recovery} cloudEnabled={hasFirebase} online={online} onClose={closeRecovery} redesigned={Boolean(design)}
          onApprove={() => { void approveRecovery() }}
          onLocal={() => { auditRecovery('cancelled'); setRecovery({ ...recovery, stage: 'local' }) }}
          onBack={() => setRecovery({ ...recovery, stage: 'preview' })}
          onDiscuss={() => {
            const result = recovery.result
            closeRecovery()
            navigate('chat')
            if (result) void sendMessage('Help me reflect on the recovery resources.', result.text)
          }} />
      )}
      {modal === 'wipe' && (
        <Dialog title="Clear your local vault?" onClose={() => { if (!wiping) setModal(null) }}>
          <p>This permanently removes journal entries, check-ins, chat history, and privacy activity from this browser.</p>
          <div className="dialog-actions">
            <button className="button secondary" type="button" disabled={wiping} onClick={() => setModal(null)}>Keep my data</button>
            <button className="button danger" type="button" disabled={wiping} onClick={() => { void clearVault() }}>{wiping ? 'Clearing…' : 'Clear local vault'}</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
