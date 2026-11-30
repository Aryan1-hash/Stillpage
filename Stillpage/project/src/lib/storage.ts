import type { ChatMessage, DiaryEntry, PrivacyAuditEvent } from '../types/journal'

const DATABASE_NAME = 'stillpage-local'
const DATABASE_VERSION = 1

interface VaultRecords {
  entries: DiaryEntry
  chat: ChatMessage
  audit: PrivacyAuditEvent
  settings: { key: string; value: string }
}

type VaultStore = keyof VaultRecords
const keyPaths: Record<VaultStore, string> = { entries: 'date', chat: 'id', audit: 'id', settings: 'key' }
const stores = Object.keys(keyPaths) as VaultStore[]
let dbReady: Promise<IDBDatabase> | undefined

function database(): Promise<IDBDatabase> {
  if (dbReady) return dbReady
  dbReady = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      for (const store of stores) {
        if (!request.result.objectStoreNames.contains(store)) {
          request.result.createObjectStore(store, { keyPath: keyPaths[store] })
        }
      }
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close()
        dbReady = undefined
      }
      resolve(request.result)
    }
  }).catch((error: unknown) => {
    dbReady = undefined
    throw error
  })
  return dbReady
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function finished(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Transaction aborted.'))
  })
}

async function all<K extends VaultStore>(store: K): Promise<VaultRecords[K][]> {
  const db = await database()
  return requestResult<VaultRecords[K][]>(db.transaction(store).objectStore(store).getAll())
}

async function put<K extends VaultStore>(store: K, records: VaultRecords[K][]): Promise<void> {
  const db = await database()
  const transaction = db.transaction(store, 'readwrite')
  const completed = finished(transaction)
  const objectStore = transaction.objectStore(store)
  for (const record of records) objectStore.put(record)
  await completed
}

export class SaveConflict extends Error {
  constructor() {
    super('This entry changed in another tab. Copy your draft before reloading to review the latest version.')
  }
}

export async function saveDiaryEntry(entry: DiaryEntry, previousRevision?: string): Promise<void> {
  const db = await database()
  const transaction = db.transaction('entries', 'readwrite')
  const store = transaction.objectStore('entries')
  const read = store.get(entry.date)
  let conflict = false
  read.onsuccess = () => {
    if (read.result?.revision !== previousRevision) {
      conflict = true
      transaction.abort()
    } else {
      store.put(entry)
    }
  }
  try {
    await finished(transaction)
  } catch (error) {
    if (conflict) throw new SaveConflict()
    throw error
  }
}

export const loadDiaryEntries = () => all('entries')
export const loadChat = async () => (await all('chat')).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
export const loadAudit = async () => (await all('audit')).sort((a, b) => b.at.localeCompare(a.at))
export const saveChat = (...messages: ChatMessage[]) => put('chat', messages)
export const recordAudit = (event: PrivacyAuditEvent) => put('audit', [event])
export const saveSetting = (key: string, value: string) => put('settings', [{ key, value }])
export const loadSettings = async () => Object.fromEntries((await all('settings')).map(({ key, value }) => [key, value]))

export async function wipeLocalVault(): Promise<void> {
  const db = await database()
  const transaction = db.transaction(stores, 'readwrite')
  const completed = finished(transaction)
  for (const store of stores) transaction.objectStore(store).clear()
  await completed
}
