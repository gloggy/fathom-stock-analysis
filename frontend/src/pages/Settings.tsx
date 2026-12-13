import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { useAuth, type UserSettings } from '../auth'
import { useI18n, type Lang } from '../i18n'
import { RANGES, type Range } from '../types'

type Theme = 'dark' | 'light'
type Market = UserSettings['default_market']
type Currency = UserSettings['default_currency']

const SOURCES = [
  { name: 'SEC EDGAR', use: 'Official financial statements (10-K/10-Q), deep history & filings' },
  { name: 'yfinance (Yahoo)', use: 'Quotes, prices, profiles, analyst estimates, indices' },
  { name: 'stockanalysis.com', use: 'Fallback financial statements' },
]

const LANGS: { v: Lang; label: string }[] = [
  { v: 'en', label: '🇺🇸 English' },
  { v: 'he', label: '🇮🇱 עברית' },
]
const MARKETS: { v: Market; label: string }[] = [
  { v: 'us', label: '🇺🇸 United States' },
  { v: 'israel', label: '🇮🇱 Israel (TASE)' },
]
const CURRENCIES: { v: Currency; label: string }[] = [
  { v: 'USD', label: '$ USD' },
  { v: 'ILS', label: '₪ ILS' },
  { v: 'EUR', label: '€ EUR' },
]

export default function Settings() {
  const { t, lang, setLang } = useI18n()
  const { user, settings, updateProfile, updateSettings, changePassword, logout } = useAuth()

  // Language must update the i18n React context (so t() re-renders immediately),
  // AND persist to the user's settings. updateSettings alone only changed
  // localStorage/dir, so the on-screen text never switched until a reload.
  const pickLanguage = (v: Lang) => {
    setLang(v)
    updateSettings({ language: v }).catch(() => {})
  }

  // ---- Profile state (name editable) ----
  const [name, setName] = useState(user?.name ?? '')
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileMsg, setProfileMsg] = useState<string | null>(null)

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setProfileBusy(true); setProfileMsg(null)
    try {
      await updateProfile({ name: name.trim() })
      setProfileMsg(t('settings.profileSaved'))
    } catch (err) {
      setProfileMsg(`${t('settings.profileErr')}${(err as Error).message}`)
    } finally {
      setProfileBusy(false)
    }
  }

  // ---- Change password ----
  const [curPw, setCurPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwMsg, setPwMsg] = useState<string | null>(null)

  const savePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPwMsg(null)
    if (newPw.length < 8) { setPwMsg(t('settings.pw.min')); return }
    if (newPw !== confirmPw) { setPwMsg(t('settings.pw.mismatch')); return }
    setPwBusy(true)
    try {
      await changePassword(curPw, newPw)
      setPwMsg(t('settings.pw.changed'))
      setCurPw(''); setNewPw(''); setConfirmPw('')
    } catch (err) {
      setPwMsg((err as Error).message)
    } finally {
      setPwBusy(false)
    }
  }

  // ---- Appearance / preferences (optimistic; saved to backend) ----
  const pickSetting = <K extends keyof UserSettings>(k: K, v: UserSettings[K]) => {
    updateSettings({ [k]: v } as Partial<UserSettings>).catch(() => { /* optimistic */ })
  }

  // ---- Cache clear (existing) ----
  const [clearing, setClearing] = useState(false)
  const [cacheStatus, setCacheStatus] = useState<string | null>(null)
  const clearCache = async () => {
    setClearing(true); setCacheStatus(null)
    try {
      const r = await api.clearCache()
      setCacheStatus(`✓ Cleared ${r.cleared} cached entries.`)
    } catch (e) {
      setCacheStatus(`Couldn't clear cache: ${(e as Error).message}`)
    } finally { setClearing(false) }
  }

  if (!user || !settings) {
    return <div className="center-state">{t('settings.loading')}</div>
  }

  const theme = settings.theme
  const defaultRange = settings.default_range as Range

  return (
    <div className="home">
      <div className="home-hero" style={{ padding: '8px 0', textAlign: 'start' }}>
        <h1 style={{ fontSize: 30 }}>{t('settings.title')}</h1>
        <p className="home-sub" style={{ margin: '6px 0 0', maxWidth: 640 }}>
          {t('settings.subtitle')}
        </p>
      </div>

      {/* Profile */}
      <section className="home-section" style={{ marginTop: 16 }}>
        <div className="home-section-head"><h2>{t('settings.profile')}</h2></div>
        <div className="card">
          <form onSubmit={saveProfile} className="auth-form" style={{ maxWidth: 460 }}>
            <label className="auth-field">
              <span>{t('settings.name')}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('settings.name.ph')} maxLength={120} />
            </label>
            <label className="auth-field">
              <span>{t('settings.email')}</span>
              <input value={user.email} disabled />
            </label>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <button type="submit" className="auth-submit" disabled={profileBusy} style={{ width: 'auto', padding: '10px 18px' }}>
                {profileBusy ? t('settings.saving') : t('settings.saveProfile')}
              </button>
              {profileMsg && <span className="set-hint">{profileMsg}</span>}
            </div>
          </form>
        </div>
      </section>

      {/* Appearance */}
      <section className="home-section">
        <div className="home-section-head"><h2>{t('settings.appearance')}</h2></div>
        <div className="card set-row">
          <div>
            <div className="set-label">{t('settings.theme')}</div>
            <div className="set-hint">{t('settings.theme.hint')}</div>
          </div>
          <div className="range-bar" style={{ margin: 0 }}>
            {(['dark', 'light'] as Theme[]).map((tm) => (
              <button key={tm} className={`range-btn${theme === tm ? ' active' : ''}`} onClick={() => pickSetting('theme', tm)}>
                {tm === 'dark' ? t('theme.toDark') : t('theme.toLight')}
              </button>
            ))}
          </div>
        </div>

        <div className="card set-row" style={{ marginTop: 14 }}>
          <div>
            <div className="set-label">{t('settings.language')}</div>
            <div className="set-hint">{t('settings.language.hint')}</div>
          </div>
          <div className="range-bar" style={{ margin: 0 }}>
            {LANGS.map((l) => (
              <button key={l.v} className={`range-btn${lang === l.v ? ' active' : ''}`} onClick={() => pickLanguage(l.v)}>
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="card set-row" style={{ marginTop: 14 }}>
          <div>
            <div className="set-label">{t('settings.market')}</div>
            <div className="set-hint">{t('settings.market.hint')}</div>
          </div>
          <div className="range-bar" style={{ margin: 0 }}>
            {MARKETS.map((m) => (
              <button key={m.v} className={`range-btn${settings.default_market === m.v ? ' active' : ''}`} onClick={() => pickSetting('default_market', m.v)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="card set-row" style={{ marginTop: 14 }}>
          <div>
            <div className="set-label">{t('settings.currency')}</div>
            <div className="set-hint">{t('settings.currency.hint')}</div>
          </div>
          <div className="control" style={{ minWidth: 140 }}>
            <select value={settings.default_currency} onChange={(e) => pickSetting('default_currency', e.target.value as Currency)}>
              {CURRENCIES.map((c) => <option key={c.v} value={c.v}>{c.label}</option>)}
            </select>
          </div>
        </div>

        <div className="card set-row" style={{ marginTop: 14 }}>
          <div>
            <div className="set-label">{t('settings.defaultRange')}</div>
            <div className="set-hint">{t('settings.defaultRange.hint')}</div>
          </div>
          <div className="control" style={{ minWidth: 140 }}>
            <select value={defaultRange} onChange={(e) => pickSetting('default_range', e.target.value as Range)}>
              {RANGES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
      </section>

      {/* Account */}
      <section className="home-section">
        <div className="home-section-head"><h2>{t('settings.account')}</h2></div>
        <div className="card">
          <h3 style={{ margin: '0 0 4px', fontSize: 15 }}>{t('settings.changePw')}</h3>
          <p className="set-hint" style={{ margin: '0 0 14px' }}>{t('settings.changePw.hint')}</p>
          <form onSubmit={savePassword} className="auth-form" style={{ maxWidth: 460 }}>
            <label className="auth-field">
              <span>{t('settings.pw.current')}</span>
              <input type="password" autoComplete="current-password" required value={curPw} onChange={(e) => setCurPw(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>{t('settings.pw.new')}</span>
              <input type="password" autoComplete="new-password" required minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>{t('settings.pw.confirm')}</span>
              <input type="password" autoComplete="new-password" required value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
            </label>
            {pwMsg && <div className={pwMsg.startsWith('✓') ? 'set-status' : 'auth-error'}>{pwMsg}</div>}
            <div>
              <button type="submit" className="auth-submit" disabled={pwBusy} style={{ width: 'auto', padding: '10px 18px' }}>
                {pwBusy ? t('settings.pw.updating') : t('settings.pw.update')}
              </button>
            </div>
          </form>
        </div>

        <div className="card set-row" style={{ marginTop: 14 }}>
          <div>
            <div className="set-label">{t('settings.logout')}</div>
            <div className="set-hint">{t('settings.logout.hint')}</div>
          </div>
          <button className="set-danger" onClick={() => logout()}>{t('settings.logout')}</button>
        </div>
      </section>

      {/* Data */}
      <section className="home-section">
        <div className="home-section-head"><h2>{t('settings.data')}</h2></div>
        <div className="card set-row">
          <div>
            <div className="set-label">{t('settings.clear.label')}</div>
            <div className="set-hint">{t('settings.clear.hint')}</div>
          </div>
          <button className="set-danger" onClick={clearCache} disabled={clearing}>
            {clearing ? t('settings.clear.busy') : t('settings.clear.btn')}
          </button>
        </div>
        {cacheStatus && <div className="set-status">{cacheStatus}</div>}
      </section>

      {/* About */}
      <section className="home-section">
        <div className="home-section-head"><h2>{t('settings.about')}</h2></div>
        <div className="card">
          <p style={{ marginBottom: 14 }}>{t('settings.about.blurb')}</p>
          <table className="cmp-table" style={{ marginTop: 4 }}>
            <thead>
              <tr>
                <th>{t('settings.about.source')}</th>
                <th>{t('settings.about.usedfor')}</th>
                <th>{t('settings.about.cost')}</th>
              </tr>
            </thead>
            <tbody>
              {SOURCES.map((s) => (
                <tr key={s.name}>
                  <td style={{ fontWeight: 700 }}>{s.name}</td>
                  <td className="muted">{s.use}</td>
                  <td style={{ color: 'var(--green)' }}>{t('settings.free')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="set-hint" style={{ marginTop: 14 }}>
            {t('settings.about.disclaimer')}
          </p>
        </div>
      </section>
    </div>
  )
}
