export const TRAINER_NAME_MIN = 3
export const TRAINER_NAME_MAX = 16
export const TRAINER_NAME_RE = /^[A-Za-z0-9ÇçĞğİıÖöŞşÜü]{3,16}$/
const DISALLOWED_CHARS_RE = /[^A-Za-z0-9ÇçĞğİıÖöŞşÜü]/

export type TrainerNameError = 'empty' | 'too_short' | 'too_long' | 'invalid_chars' | 'duplicate'

export function normalizeTrainerName(raw: string): string {
  return raw.trim()
}

/**
 * Büyük/küçük harf ve Türkçe İ/i birleşik nokta farklarını normalize eden anahtar.
 * Postgres `replace(lower(trim(coalesce(p_name, ''))), chr(775), '')` ile birebir eşleşir.
 */
export function trainerNameKey(raw: string): string {
  return normalizeTrainerName(raw).toLowerCase().replace(/\u0307/g, '')
}

export function isTrainerNameTaken(raw: string, existingNames: readonly string[]): boolean {
  const key = trainerNameKey(raw)
  if (!key) return false
  return existingNames.some((name) => trainerNameKey(name) === key)
}

export function validateTrainerName(
  raw: string,
  existingNames?: readonly string[],
): TrainerNameError | null {
  const trimmed = normalizeTrainerName(raw)
  if (!trimmed) return 'empty'
  if (DISALLOWED_CHARS_RE.test(trimmed)) return 'invalid_chars'
  if (trimmed.length < TRAINER_NAME_MIN) return 'too_short'
  if (trimmed.length > TRAINER_NAME_MAX) return 'too_long'
  if (existingNames?.length && isTrainerNameTaken(trimmed, existingNames)) return 'duplicate'
  return null
}

export function isValidTrainerName(raw: string, existingNames?: readonly string[]): boolean {
  return validateTrainerName(raw, existingNames) === null
}
