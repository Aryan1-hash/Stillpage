import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { loadAudit, loadChat, loadDiaryEntries, loadSettings, recordAudit, saveChat, saveDiaryEntry, saveSetting, SaveConflict, wipeLocalVault } from '../storage'
import type { DiaryEntry } from '../../types/journal'

const entry: DiaryEntry = {
  date: '2026-11-30', text: 'A private note', mood: 1, revision: 'a',
  updatedAt: '2026-11-30T12:00:00Z',
}

beforeEach(() => wipeLocalVault())

describe('IndexedDB vault', () => {
  it('persists and updates an entry without replacing other dates', async () => {
    await saveDiaryEntry(entry)
    await saveDiaryEntry({ ...entry, date: '2026-11-29', revision: 'b' })
    await saveDiaryEntry({ ...entry, text: 'Revised', revision: 'c' }, 'a')
    expect(await loadDiaryEntries()).toMatchObject([{ revision: 'b' }, { text: 'Revised', revision: 'c' }])
  })

  it('rejects a stale writer and leaves the committed record intact', async () => {
    await saveDiaryEntry(entry)
    const competing = await Promise.allSettled([
      saveDiaryEntry({ ...entry, revision: 'b' }, 'a'),
      saveDiaryEntry({ ...entry, revision: 'c' }, 'a'),
    ])
    expect(competing[0].status).toBe('fulfilled')
    expect(competing[1]).toMatchObject({ status: 'rejected', reason: expect.any(SaveConflict) })
    expect(await loadDiaryEntries()).toMatchObject([{ revision: 'b' }])
  })

  it('wipes entries, messages, settings, and the metadata-only audit together', async () => {
    await Promise.all([
      saveDiaryEntry(entry), saveSetting('region', 'in'),
      saveChat({ at: entry.updatedAt, id: 'chat', role: 'user', text: entry.text }),
      recordAudit({ at: entry.updatedAt, id: 'audit', outcome: 'cancelled', recipient: 'Cloud Gemini' }),
    ])
    expect(await loadDiaryEntries()).toHaveLength(1)
    expect(await loadChat()).toHaveLength(1)
    expect(await loadSettings()).toEqual({ region: 'in' })
    expect(await loadAudit()).toMatchObject([{ outcome: 'cancelled' }])
    await wipeLocalVault()
    expect(await loadDiaryEntries()).toEqual([])
    expect(await loadChat()).toEqual([])
    expect(await loadSettings()).toEqual({})
    expect(await loadAudit()).toEqual([])
  })
})
