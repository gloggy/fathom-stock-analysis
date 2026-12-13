// Auth state for the SPA. Holds JWT + user + settings; exposes login, signup,
// logout, updateProfile, updateSettings, changePassword.
//
// Token storage is localStorage (XSS trade-off accepted: zero user-rendered
// HTML on this site). Upgrade path post-MVP: httpOnly cookies + CSRF.
import {
  createContext, useCallback, useContext, useEffect, useMemo, useState,
  type ReactNode,
} from 'react'

const TOKEN_KEY = 'fathom_token'
// Custom event the API client fires on any 401, so we can globally log out
// stale sessions without weaving auth through every page.
export const AUTH_EXPIRED_EVENT = 'fathom:auth-expired'

// In prod, Vercel sets VITE_API_BASE to the Render URL; in dev it's empty
// and Vite proxies /api/* to localhost:8000.
const API_BASE = import.meta.env.VITE_API_BASE ?? ''

export interface AuthUser {
  id: number
  email: string
  name: string | null
  created_at: string
}

export interface UserSettings {
  theme: 'dark' | 'light'
  language: 'en' | 'he'
  default_range: '1D' | '5D' | '1M' | '6M' | 'YTD' | '1Y' | '3Y' | '5Y' | '10Y' | 'Max'
  default_market: 'us' | 'israel'
  default_currency: 'USD' | 'ILS' | 'EUR'
}

interface TokenResponse {
  access_token: string
  token_type: string
  user: AuthUser
}

interface AuthContextValue {
  user: AuthUser | null
  settings: UserSettings | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string, name?: string) => Promise<void>
  /** DEV ONLY: log straight in as the main user. Remove before shipping. */
  devLogin: () => Promise<void>
  logout: () => Promise<void>
  updateProfile: (patch: { name?: string }) => Promise<void>
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>
  changePassword: (current: string, next: string) => Promise<void>
}

const Ctx = createContext<AuthContextValue | null>(null)

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}
function setToken(t: string | null) {
  if (t) localStorage.setItem(TOKEN_KEY, t)
  else localStorage.removeItem(TOKEN_KEY)
}

async function apiAuth<T>(
  path: string,
  body?: unknown,
  method: 'GET' | 'POST' | 'PATCH' = 'POST',
): Promise<T> {
  const token = getToken()
  const res = await fetch(`${API_BASE}/api/auth${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error((data as { detail?: string }).detail || `Request failed (${res.status})`)
  }
  return data as T
}

// Sync the active language/theme to the <html> element + localStorage so
// the choice is applied immediately and survives a refresh (pre-paint).
function applySettingsToDom(s: UserSettings) {
  document.documentElement.dataset.theme = s.theme
  document.documentElement.lang = s.language
  // Layout stays LTR even in Hebrew — see applyLangAttrs() in i18n.tsx.
  document.documentElement.dir = 'ltr'
  localStorage.setItem('theme', s.theme)
  localStorage.setItem('lang', s.language)
  localStorage.setItem('defaultRange', s.default_range)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [settings, setSettings] = useState<UserSettings | null>(null)
  const [loading, setLoading] = useState<boolean>(!!getToken())

  const hardLogout = useCallback(() => {
    setToken(null)
    setUser(null)
    setSettings(null)
  }, [])

  // Listen for any 401 raised by the API client and log the session out.
  useEffect(() => {
    const onExpired = () => hardLogout()
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired)
  }, [hardLogout])

  // On mount: if we have a token, validate it and fetch settings.
  useEffect(() => {
    let active = true
    if (!getToken()) {
      setLoading(false)
      return
    }
    Promise.all([
      apiAuth<AuthUser>('/me', undefined, 'GET'),
      apiAuth<UserSettings>('/settings', undefined, 'GET'),
    ])
      .then(([u, s]) => {
        if (!active) return
        setUser(u)
        setSettings(s)
        applySettingsToDom(s)
      })
      .catch(() => {
        setToken(null)
        if (active) {
          setUser(null)
          setSettings(null)
        }
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  const onAuthed = useCallback(async (r: TokenResponse) => {
    setToken(r.access_token)
    setUser(r.user)
    const s = await apiAuth<UserSettings>('/settings', undefined, 'GET')
    setSettings(s)
    applySettingsToDom(s)
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      const r = await apiAuth<TokenResponse>('/login', { email, password })
      await onAuthed(r)
    },
    [onAuthed],
  )

  const signup = useCallback(
    async (email: string, password: string, name?: string) => {
      const r = await apiAuth<TokenResponse>('/signup', { email, password, name })
      await onAuthed(r)
    },
    [onAuthed],
  )

  // DEV ONLY: one-click login as the main user. Remove before shipping.
  const devLogin = useCallback(async () => {
    const r = await apiAuth<TokenResponse>('/dev-login', undefined, 'POST')
    await onAuthed(r)
  }, [onAuthed])

  const logout = useCallback(async () => {
    try {
      await apiAuth<void>('/logout')
    } catch {
      /* symbolic for JWT; ignore */
    }
    hardLogout()
  }, [hardLogout])

  const updateProfile = useCallback(async (patch: { name?: string }) => {
    const u = await apiAuth<AuthUser>('/me', patch, 'PATCH')
    setUser(u)
  }, [])

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      // Optimistic update: theme/lang feel instant.
      if (settings) {
        const next = { ...settings, ...patch }
        setSettings(next)
        applySettingsToDom(next)
      }
      const s = await apiAuth<UserSettings>('/settings', patch, 'PATCH')
      setSettings(s)
      applySettingsToDom(s)
    },
    [settings],
  )

  const changePassword = useCallback(async (current: string, next: string) => {
    await apiAuth<void>('/change-password', { current_password: current, new_password: next })
  }, [])

  const value = useMemo(
    () => ({
      user, settings, loading,
      login, signup, devLogin, logout,
      updateProfile, updateSettings, changePassword,
    }),
    [user, settings, loading, login, signup, devLogin, logout, updateProfile, updateSettings, changePassword],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthContextValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}
