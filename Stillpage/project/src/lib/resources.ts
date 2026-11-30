import type { RecoveryTopic } from './privacy'

export interface Resource {
  name: string
  publisher: string
  url: string
  note: string
}

const grounding: Resource = {
  name: 'Doing What Matters in Times of Stress',
  publisher: 'World Health Organization',
  url: 'https://www.who.int/publications/i/item/9789240003927',
  note: 'The WHO guide offers brief practical exercises for noticing difficult thoughts, grounding, and taking a small action aligned with what matters to you.',
}
const stress: Resource = {
  name: 'Managing stress',
  publisher: 'NHS Every Mind Matters',
  url: 'https://www.nhs.uk/every-mind-matters/mental-health-issues/stress/',
  note: 'Notice what tends to trigger stress, break overwhelming tasks into smaller steps, and talk with someone you trust about what would make a difficult situation more manageable.',
}
const sleep: Resource = {
  name: 'Insomnia',
  publisher: 'NHS',
  url: 'https://www.nhs.uk/conditions/insomnia/',
  note: 'Try a consistent wake-up time and a quiet wind-down routine. If disrupted sleep lasts for months or is affecting daily life, speak with a healthcare professional.',
}
const grief: Resource = {
  name: 'Grief after a bereavement or loss',
  publisher: 'NHS',
  url: 'https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/grief-bereavement-loss/',
  note: 'Grief feels different for different people. Consider a manageable daily routine, talking with someone you trust, or seeking a bereavement support group.',
}

export const RECOVERY_RESOURCES: Record<RecoveryTopic, readonly Resource[]> = {
  overload: [stress, grounding],
  burnout: [stress, grounding],
  sleep: [sleep, stress],
  anxiety: [grounding, stress],
  grief: [grief, grounding],
  isolation: [stress, grounding],
  lowMood: [grounding, stress],
  everyday: [grounding, stress],
}

export const HELPLINE_DIRECTORY = 'https://findahelpline.com/'
export const SUPPORT_VERIFIED_ON = '2026-11-30'

export const SUPPORT_REGIONS = [
  { id: 'in', label: 'India', service: 'Tele-MANAS', phone: '14416', hours: '24/7', emergency: '112', url: 'https://telemanas.mohfw.gov.in/' },
  { id: 'us', label: 'United States', service: '988 Suicide & Crisis Lifeline', phone: '988', hours: '24/7', emergency: '911', url: 'https://988lifeline.org/' },
  { id: 'ca', label: 'Canada', service: '9-8-8 Suicide Crisis Helpline', phone: '988', hours: '24/7', emergency: '911', url: 'https://988.ca/' },
  { id: 'gb', label: 'United Kingdom', service: 'Samaritans', phone: '116 123', hours: '24/7', emergency: '999', url: 'https://www.samaritans.org/how-we-can-help/contact-samaritan/' },
] as const

export const SPECIALISTS = [
  { title: 'Counselor or psychotherapist', detail: 'Offers structured conversations and helps you develop skills for working through difficult experiences. Training and credentials vary by location.' },
  { title: 'Clinical psychologist', detail: 'May offer psychological assessment and therapy. Look for a clinician registered with the relevant licensing body in your region.' },
  { title: 'Psychiatrist', detail: 'A medical doctor specializing in mental health who can assess symptoms, discuss medication, and help coordinate care.' },
]
