import { BriefcaseIcon, ChevronDownIcon, SettingsIcon, StarIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth'
import { useI18n } from '../../i18n'

/** Header element on the right: "Log in / Sign up" when logged out, an avatar
 *  + dropdown (settings, logout) when logged in. */
export default function UserMenu() {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (open && wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  if (!user) {
    return (
      <div className="auth-actions">
        <Link to="/login" className="auth-link">{t('auth.login')}</Link>
        <Link to="/signup" className="auth-cta">{t('auth.signup')}</Link>
      </div>
    )
  }

  const initial = (user.name?.trim()?.[0] ?? user.email[0]).toUpperCase()
  const label = user.name?.trim() || user.email

  return (
    <div className="user-menu" ref={wrap}>
      <button className="user-menu-trigger" onClick={() => setOpen((v) => !v)}>
        <span className="user-avatar">{initial}</span>
        <span className="user-name">{label}</span>
        <ChevronDownIcon className="user-caret" size={14} strokeWidth={2} aria-hidden />
      </button>
      {open && (
        <div className="user-menu-pop" role="menu">
          <div className="user-menu-head">
            <div className="user-menu-name">{user.name || '—'}</div>
            <div className="user-menu-email">{user.email}</div>
          </div>
          <Link to="/settings" className="user-menu-item" onClick={() => setOpen(false)}>
            <SettingsIcon size={16} strokeWidth={1.75} aria-hidden /> {t('menu.settings')}
          </Link>
          <Link to="/watchlist" className="user-menu-item" onClick={() => setOpen(false)}>
            <StarIcon size={16} strokeWidth={1.75} aria-hidden /> {t('menu.watchlist')}
          </Link>
          <Link to="/portfolio" className="user-menu-item" onClick={() => setOpen(false)}>
            <BriefcaseIcon size={16} strokeWidth={1.75} aria-hidden /> {t('menu.portfolio')}
          </Link>
          <button
            className="user-menu-item danger"
            onClick={async () => {
              setOpen(false)
              await logout()
              navigate('/login', { replace: true })
            }}
          >
            ↪ {t('menu.logout')}
          </button>
        </div>
      )}
    </div>
  )
}
