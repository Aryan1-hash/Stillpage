export const SCORES = [1, 2, 3, 4, 5] as const
export type Score = (typeof SCORES)[number]
export type Metric = 'mood' | 'energy' | 'sleep'
export type CheckIn = Partial<Record<Metric, Score>>
export type RiskTier = 'calm' | 'rough_day' | 'persistent_distress' | 'crisis'
export type InferenceRoute = 'on_device' | 'in_cloud' | 'local_rules'

export interface DiaryEntry extends CheckIn {
  date: string
  text: string
  revision: string
  updatedAt: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  at: string
  route?: InferenceRoute
}

export interface PrivacyAuditEvent {
  id: string
  at: string
  outcome: 'cancelled' | 'sent' | 'failed'
  recipient: 'Cloud Gemini'
}

export interface Reflection {
  text: string
  route: InferenceRoute
}
