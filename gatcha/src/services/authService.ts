import { canSignIn } from './gameAccess'
import type { Session, User } from '@supabase/supabase-js'
import type { ThemeMode } from '../types/battle'
import { isCloudConfigured, setRememberMe, supabase } from './supabaseClient'

export type AppLanguage = 'tr' | 'en'

export interface UserProfile {
  id: string
  username: string
  language: AppLanguage
  theme: ThemeMode
  createdAt: string
  updatedAt: string
}

export interface AuthActionResult {
  user: User | null
  session: Session | null
  profile: UserProfile | null
  needsEmailConfirmation?: boolean
  error?: string
}

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, '_')
}

export function isValidUsername(username: string): boolean {
  return USERNAME_RE.test(username)
}

function defaultUsernameFromEmail(email: string, userId: string): string {
  const prefix = email.split('@')[0]?.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 18) ?? ''
  if (prefix.length >= 3) return prefix
  return `trainer_${userId.slice(0, 6)}`
}

function mapProfileRow(row: {
  id: string
  username: string
  language: string
  theme: string
  created_at: string
  updated_at: string
}): UserProfile {
  return {
    id: row.id,
    username: row.username,
    language: row.language === 'en' ? 'en' : 'tr',
    theme: row.theme === 'cyber' ? 'cyber' : 'pastel',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function translateAuthError(message: string, lang: AppLanguage = 'tr'): string {
  const lower = message.toLowerCase()
  if (lang === 'en') {
    if (lower.includes('invalid login credentials')) return 'Invalid email or password.'
    if (lower.includes('email not confirmed')) return 'Please confirm your email address before signing in.'
    if (lower.includes('user already registered')) return 'This email address is already registered.'
    if (lower.includes('password should be at least')) return 'Password must be at least 6 characters.'
    if (lower.includes('email rate limit') || lower.includes('over_email_send_rate_limit')) {
      return 'Verification email limit reached (hourly quota). Please try again later or disable Confirm Email in Supabase Auth.'
    }
    if (lower.includes('email_address_not_authorized')) {
      return 'Built-in email service only sends to project team members. Disable Confirm Email or configure Custom SMTP.'
    }
    if (lower.includes('rate limit')) return 'Too many attempts. Please wait a moment.'
    if (lower.includes('duplicate key') || lower.includes('profiles_username_key')) return 'This username is already taken.'
    if (lower.includes('network') || lower.includes('fetch')) return 'Could not reach the server. Check your internet connection.'
    return message || 'An unexpected authentication error occurred.'
  }
  if (lower.includes('invalid login credentials')) return 'E-posta veya şifre hatalı.'
  if (lower.includes('email not confirmed')) return 'Giriş yapmadan önce e-posta adresini onayla.'
  if (lower.includes('user already registered')) return 'Bu e-posta adresi zaten kayıtlı.'
  if (lower.includes('password should be at least')) return 'Şifre en az 6 karakter olmalıdır.'
  if (lower.includes('email rate limit') || lower.includes('over_email_send_rate_limit')) {
    return 'Doğrulama e-postası saatlik kotası doldu. Daha sonra tekrar dene veya Supabase Auth ayarından "Confirm email" seçeneğini kapat.'
  }
  if (lower.includes('email_address_not_authorized')) {
    return 'Ücretsiz dahili e-posta servisi yalnızca proje ekibine mail gönderir. "Confirm email" kapatılmalı veya özel SMTP bağlanmalıdır.'
  }
  if (lower.includes('rate limit')) return 'Çok fazla deneme yapıldı. Lütfen biraz bekle.'
  if (lower.includes('duplicate key') || lower.includes('profiles_username_key')) return 'Bu kullanıcı adı zaten kullanılıyor.'
  if (lower.includes('network') || lower.includes('fetch')) return 'Sunucuya bağlanılamadı. İnternet bağlantını kontrol et.'
  return message || 'Beklenmeyen bir kimlik doğrulama hatası oluştu.'
}

export async function loadUserProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, language, theme, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle()
  if (error || !data) return null
  return mapProfileRow(data)
}

export async function ensureUserProfile(
  user: User,
  preferredUsername?: string,
  defaults?: { language?: AppLanguage; theme?: ThemeMode },
): Promise<UserProfile | null> {
  if (!supabase) return null
  const existing = await loadUserProfile(user.id)
  if (existing) return existing

  const candidateBase = normalizeUsername(
    preferredUsername
    ?? (typeof user.user_metadata?.username === 'string' ? user.user_metadata.username : '')
    ?? '',
  )
  const candidates = [
    isValidUsername(candidateBase) ? candidateBase : defaultUsernameFromEmail(user.email ?? '', user.id),
    `trainer_${user.id.replace(/-/g, '').slice(0, 10)}`,
  ]

  for (const username of candidates) {
    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          username,
          language: defaults?.language ?? 'tr',
          theme: defaults?.theme ?? 'pastel',
        },
        { onConflict: 'id' },
      )
      .select('id, username, language, theme, created_at, updated_at')
      .single()
    if (!error && data) return mapProfileRow(data)
    if (error && !error.message.toLowerCase().includes('duplicate key')) break
  }
  return loadUserProfile(user.id)
}

export async function updateUserProfile(
  userId: string,
  patch: Partial<Pick<UserProfile, 'username' | 'language' | 'theme'>>,
): Promise<{ profile: UserProfile | null; error?: string }> {
  if (!supabase) return { profile: null, error: 'Bulut bağlantısı yapılandırılmamış.' }
  const { data, error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select('id, username, language, theme, created_at, updated_at')
    .single()
  if (error || !data) return { profile: null, error: translateAuthError(error?.message ?? 'Profil güncellenemedi.') }
  return { profile: mapProfileRow(data) }
}

export async function signUpWithEmail(params: {
  email: string
  password: string
  username: string
  remember: boolean
  language?: AppLanguage
  theme?: ThemeMode
}): Promise<AuthActionResult> {
  if (!isCloudConfigured || !supabase) {
    return { user: null, session: null, profile: null, error: 'Bulut servisi şu an yapılandırılmamış.' }
  }
  const username = normalizeUsername(params.username)
  if (!isValidUsername(username)) {
    return {
      user: null,
      session: null,
      profile: null,
      error: 'Kullanıcı adı 3–24 karakter olmalı (harf, rakam, _, ., -).',
    }
  }
  if (params.password.length < 6) {
    return { user: null, session: null, profile: null, error: 'Şifre en az 6 karakter olmalıdır.' }
  }

  if (!await canSignIn()) return { user:null, session:null, profile:null, error:'Sürümü kontrol edip yeniden deneyin.' }
  setRememberMe(params.remember)
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: { username },
      emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined,
    },
  })
  if (error) {
    return { user: null, session: null, profile: null, error: translateAuthError(error.message) }
  }
  if (!data.session || !data.user) {
    return { user: data.user, session: null, profile: null, needsEmailConfirmation: true }
  }
  const profile = await ensureUserProfile(data.user, username, {
    language: params.language,
    theme: params.theme,
  })
  return { user: data.user, session: data.session, profile }
}

export async function signInWithEmail(params: {
  email: string
  password: string
  remember: boolean
}): Promise<AuthActionResult> {
  if (!isCloudConfigured || !supabase) {
    return { user: null, session: null, profile: null, error: 'Bulut servisi şu an yapılandırılmamış.' }
  }
  if (!await canSignIn()) return { user:null, session:null, profile:null, error:'Sürümü kontrol edip yeniden deneyin.' }
  setRememberMe(params.remember)
  const { data, error } = await supabase.auth.signInWithPassword({
    email: params.email.trim(),
    password: params.password,
  })
  if (error || !data.user || !data.session) {
    return {
      user: null,
      session: null,
      profile: null,
      error: translateAuthError(error?.message ?? 'Giriş yapılamadı.'),
    }
  }
  const profile = await ensureUserProfile(data.user)
  return { user: data.user, session: data.session, profile }
}

export async function sendPasswordReset(email: string): Promise<{ ok: boolean; error?: string }> {
  if (!isCloudConfigured || !supabase) {
    return { ok: false, error: 'Bulut servisi şu an yapılandırılmamış.' }
  }
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
  if (error) return { ok: false, error: translateAuthError(error.message) }
  return { ok: true }
}

export async function signOutUser(): Promise<void> {
  if (!supabase) return
  try {
    await supabase.auth.signOut({ scope: 'local' })
  } catch {
    // Ağ hatası olsa bile yerel oturum temizlenmeye devam eder.
  }
}
