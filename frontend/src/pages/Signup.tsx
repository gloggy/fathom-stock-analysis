import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'

export default function Signup() {
  const { signup } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError(t('signup.pwMin'))
      return
    }
    if (password !== confirm) {
      setError(t('signup.pwMismatch'))
      return
    }
    setBusy(true)
    try {
      await signup(email.trim(), password, name.trim() || undefined)
      navigate('/', { replace: true })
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
        <h1 className="auth-title">{t('signup.title')}</h1>
        <p className="auth-sub">{t('signup.sub')}</p>

        <form onSubmit={submit} className="auth-form">
          <label className="auth-field">
            <span>{t('signup.name')} <em>{t('signup.optional')}</em></span>
            <input
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('signup.namePh')}
            />
          </label>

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
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('signup.pwPh')}
            />
          </label>

          <label className="auth-field">
            <span>{t('signup.confirm')}</span>
            <input
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={t('signup.confirmPh')}
            />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="auth-submit" disabled={busy}>
            {busy ? t('signup.busy') : t('signup.submit')}
          </button>
        </form>

        <p className="auth-switch">
          {t('signup.have')} <Link to="/login">{t('auth.login')}</Link>
        </p>
      </div>
    </div>
  )
}
