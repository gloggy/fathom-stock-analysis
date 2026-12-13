import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'

export default function Login() {
  const { login, devLogin } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const loc = useLocation() as { state?: { from?: string } }
  const from = loc.state?.from || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // DEV ONLY: skip the form and enter as the main user. Hidden in production
  // builds (import.meta.env.DEV) and the backend also gates it. Remove later.
  async function enterAsMainUser() {
    setError(null)
    setBusy(true)
    try {
      await devLogin()
      navigate(from, { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/logo.svg" alt="" width="40" height="40" />
          <span className="auth-brand-name">Fathom</span>
        </div>
        <h1 className="auth-title">{t('login.title')}</h1>
        <p className="auth-sub">{t('login.sub')}</p>

        <form onSubmit={submit} className="auth-form">
          <label className="auth-field">
            <span>{t('auth.email')}</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>

          <label className="auth-field">
            <span>{t('auth.password')}</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="auth-submit" disabled={busy}>
            {busy ? t('login.busy') : t('auth.login')}
          </button>
        </form>

        <p className="auth-switch">
          {t('login.switch')} <Link to="/signup">{t('login.create')}</Link>
        </p>

        {/* DEV ONLY — quick access to the main user. Remove before shipping. */}
        {import.meta.env.DEV && (
          <button type="button" className="dev-login-btn" onClick={enterAsMainUser} disabled={busy}>
            ⚡ Enter as main user (dev)
          </button>
        )}
      </div>
    </div>
  )
}
