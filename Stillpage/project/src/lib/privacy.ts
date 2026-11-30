import type { CheckIn, DiaryEntry, RiskTier } from '../types/journal'
import { dayKey, relativeWeek } from './journal'

const crisisSignals = [
  /\b(?:kill|end)\s+(?:myself|my\s+life)\b/,
  /\btake\s+my\s+(?:own\s+)?life\b/,
  /\b(?:want|wish|plan|going|like|hope|ready)\s+(?:that\s+i\s+could\s+|i\s+could\s+|to\s+|i\s+would\s+)?(?:die|hurt\s+myself|harm\s+myself|be\s+dead|disappear\s+forever)\b/,
  /\b(?:can'?t|don'?t\s+want\s+to)\s+(?:go\s+on|live(?:\s+(?:anymore|any\s+more))?)\b/,
  /\b(?:suicidal|suicidal\s+thoughts|suicidal\s+ideation|self[\s-]?harm|hurt(?:ing)?\s+myself|harm(?:ing)?\s+myself)\b/,
  /\b(?:better\s+off\s+without\s+me|don'?t\s+want\s+to\s+(?:be\s+alive|wake\s+up|exist|be\s+here\s+anymore)|want\s+(?:it|everything)\s+to\s+end)\b/,
]
const distress = /\b(?:overwhelm\w*|burn(?:ed|t)?[\s-]?out|stress\w*|panick?\w*|anxi\w*|hopeless\w*|depress\w*|lonel\w*|grief|grieving|worthless\w*|numb\w*|exhaust\w*|insomnia|can'?t\s+sleep|haven'?t\s+(?:slept|been\s+sleeping)|struggl\w*|dread\w*|sad\w*|crying)\b/
const duration = /\b(?:every\s+day|most\s+days|for\s+(?:(?:several|many|a\s+few|\w+|\d+)\s+)?(?:weeks?|months?|years?)|since\s+last\s+week|keeps?\s+happening|won'?t\s+go\s+away)\b/

function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/[-‐‑‒–]/g, '-')
    .replace(/\s+/g, ' ')
}

export function hasCrisisSignal(text: string): boolean {
  const normalized = normalize(text)
  return crisisSignals.some(signal => signal.test(normalized))
}

function isRough(text: string, checkIn: CheckIn): boolean {
  return distress.test(text) || checkIn.mood === 1 || checkIn.mood === 2
    || (checkIn.energy === 1 && checkIn.sleep === 1)
}

export function assessLocalRiskTier(
  text: string, checkIn: CheckIn = {}, entries: DiaryEntry[] = [], today = dayKey(),
): RiskTier {
  if (hasCrisisSignal(text)) return 'crisis'
  const normalized = normalize(text)
  const currentRough = isRough(normalized, checkIn)
  const week = new Set(relativeWeek(today))
  const roughDays = new Set(entries
    .filter(entry => week.has(entry.date) && entry.date !== today && isRough(normalize(entry.text), entry))
    .map(entry => entry.date))
  if (currentRough) roughDays.add(today)
  if ((currentRough && duration.test(normalized)) || roughDays.size >= 3) return 'persistent_distress'
  return currentRough ? 'rough_day' : 'calm'
}

const TOPICS = {
  overload: 'managing ongoing stress and feeling overloaded',
  burnout: 'recovering from burnout and heavy demands',
  sleep: 'dealing with disrupted sleep',
  anxiety: 'coping with worry and anxiety',
  grief: 'coping with grief and loss',
  isolation: 'feeling isolated and rebuilding connection',
  lowMood: 'coping with persistent low mood',
  everyday: 'building manageable habits for everyday wellbeing',
} as const

export type RecoveryTopic = keyof typeof TOPICS
export interface RecoveryQuery {
  readonly topic: RecoveryTopic
  readonly text: string
}

export function recoveryQueryText(topic: RecoveryTopic): string {
  return `What are some practical, low-risk approaches to ${TOPICS[topic]}?`
}

export function buildAnonymizedRecoveryQuery(input: string): RecoveryQuery {
  const normalized = normalize(input)
  // Match broad themes locally. The returned text is always from a fixed vocabulary.
  const topic: RecoveryTopic = /grief|grieving|bereave|loss|died/.test(normalized) ? 'grief'
    : /burn\s*-?\s*out|burned out|burnt out|academic pressure|workload/.test(normalized) ? 'burnout'
    : /insomnia|sleep|restless night/.test(normalized) ? 'sleep'
    : /isolat|lonel|alone|friendless/.test(normalized) ? 'isolation'
    : /panic|anxiet|anxious|worry|fearful/.test(normalized) ? 'anxiety'
    : /depress|hopeless|low mood|worthless|sadness/.test(normalized) ? 'lowMood'
    : distress.test(normalized) ? 'overload' : 'everyday'
  return { topic, text: recoveryQueryText(topic) }
}
