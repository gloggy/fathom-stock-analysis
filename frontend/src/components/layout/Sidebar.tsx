import { NavLink } from 'react-router-dom'
import { useI18n } from '../../i18n'

const NAV = [
  { to: '/', key: 'nav.home', icon: '🏠' },
  { to: '/screener', key: 'nav.screener', icon: '🧮' },
  { to: '/watchlist', key: 'nav.watchlist', icon: '⭐' },
  { to: '/portfolio', key: 'nav.portfolio', icon: '📊' },
  { to: '/macro', key: 'nav.macro', icon: '🌐' },
  { to: '/settings', key: 'nav.settings', icon: '⚙️' },
]

export default function Sidebar() {
  const { t } = useI18n()
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-logo">
          <img src="/logo.svg" alt="" width="34" height="34" />
        </div>
        <div>
          <div className="brand-name">Fathom</div>
          <div className="brand-sub">{t('brand.sub')}</div>
        </div>
      </div>
      <nav>
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            {t(item.key)}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
