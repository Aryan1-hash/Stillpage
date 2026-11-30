import { describe, expect, it } from 'vitest'
import type { DiaryEntry } from '../../types/journal'
import { assessLocalRiskTier, buildAnonymizedRecoveryQuery, hasCrisisSignal } from '../privacy'
import { recoveryPrompt } from '../hybridAi'
import { RECOVERY_RESOURCES, SUPPORT_REGIONS } from '../resources'

const today = '2026-01-12'
function entry(date: string, text: string): DiaryEntry {
  return { date, text, revision: date, updatedAt: `${date}T12:00:00.000Z` }
}

describe('local safety classification', () => {
  it.each([
    'I want to die.',
    'I feel suicidal.',
    'I wish I could die.',
    'I don’t want to be alive.',
    'People are better off without me.',
    'I want to hurt\nmyself.',
    'I plan to end  my life.',
    'I want to d\u200bie.',
    'I’m thinking about self‑harm.',
  ])('shows crisis support for %s', text => {
    expect(assessLocalRiskTier(text, {}, [], today)).toBe('crisis')
  })

  it.each(['The character died in the movie.', 'I accidentally hurt my ankle.', 'I’m dying to see that band.', 'I want to go home.'])(
    'does not match an unrelated phrase: %s', text => expect(hasCrisisSignal(text)).toBe(false),
  )

  it('distinguishes an isolated rough day from persistent distress', () => {
    expect(assessLocalRiskTier('', {}, [], today)).toBe('calm')
    expect(assessLocalRiskTier('I’m feeling anxious', {}, [], today)).toBe('rough_day')
    expect(assessLocalRiskTier('I have felt anxious for several weeks', {}, [], today)).toBe('persistent_distress')
    expect(assessLocalRiskTier('', { mood: 2 }, [entry('2026-01-08', 'I was stressed'), entry('2026-01-09', 'I was lonely')], today)).toBe('persistent_distress')
  })

  it('counts distinct past days in the trailing seven-day window', () => {
    const history = [
      entry('2026-01-05', 'stressed'), entry('2026-01-08', 'stressed'), entry('2026-01-08', 'anxious'),
      entry('2026-01-12', 'stressed'), entry('2026-01-13', 'stressed'),
    ]
    expect(assessLocalRiskTier('anxious', {}, history, today)).toBe('rough_day')
  })
})

describe('cloud payload', () => {
  it('never copies diary tokens into the topic or model prompt', () => {
    const diary = 'Mira at mira-289@example.test, +1-555-0142, @privatehandle, https://private.example/test, on 11 January in Wren Lane. Workload and burnout.'
    const query = buildAnonymizedRecoveryQuery(diary)
    expect(query.topic).toBe('burnout')
    const prompt = recoveryPrompt(query)
    expect(prompt.split('\n')[0]).toBe(query.text)
    for (const secret of ['Mira', '289', '555', 'privatehandle', 'private.example', 'Wren Lane', '11 January']) {
      expect(prompt).not.toContain(secret)
    }
  })

  it('refuses a mutated query at the cloud boundary', () => {
    expect(() => recoveryPrompt({ topic: 'burnout', text: 'My private note' })).toThrow('approved topic')
  })

  it.each([
    ['stress at work', 'overload'], ['burnout', 'burnout'], ['trouble sleeping', 'sleep'], ['I feel anxious', 'anxiety'],
    ['a bereavement', 'grief'], ['feeling isolated', 'isolation'], ['low mood', 'lowMood'], ['', 'everyday'],
  ] as const)('has public sources for %s', (text, topic) => {
    expect(buildAnonymizedRecoveryQuery(text).topic).toBe(topic)
    expect(RECOVERY_RESOURCES[topic].length).toBeGreaterThan(0)
    expect(RECOVERY_RESOURCES[topic].every(source => source.url.startsWith('https://'))).toBe(true)
  })

  it('bundles a usable phone link for each supported region', () => {
    for (const region of SUPPORT_REGIONS) {
      expect(region.phone.replaceAll(' ', '')).toMatch(/^\d{3,6}$/)
      expect(region.emergency).toMatch(/^\d{3}$/)
    }
  })
})
