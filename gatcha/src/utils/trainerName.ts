export const TRAINER_NAME_MIN = 3
export const TRAINER_NAME_MAX = 16
export const TRAINER_NAME_RE = /^[A-Za-z0-9ÇçĞğİıÖöŞşÜü]{3,16}$/
const DISALLOWED_CHARS_RE = /[^A-Za-z0-9ÇçĞğİıÖöŞşÜü]/

export type TrainerNameError = 'empty' | 'too_short' | 'too_long' | 'invalid_chars'

export function normalizeTrainerName(raw: string): string {
  return raw.trim()
}

export function validateTrainerName(raw: string): TrainerNameError | null {
  const trimmed = normalizeTrainerName(raw)
  if (!trimmed) return 'empty'
  if (DISALLOWED_CHARS_RE.test(trimmed)) return 'invalid_chars'
  if (trimmed.length < TRAINER_NAME_MIN) return 'too_short'
  if (trimmed.length > TRAINER_NAME_MAX) return 'too_long'
  return null
}

export function isValidTrainerName(raw: string): boolean {
  return validateTrainerName(raw) === null
}
