import type { Profile } from '../../types'
import CompanyLogo from '../CompanyLogo'
import WatchButton from './WatchButton'

export default function CompanyHeader({ profile }: { profile: Profile }) {
  return (
    <div className="card company-header">
      <div className="company-header-top">
        <div className="company-id">
          <CompanyLogo
            symbol={profile.symbol}
            name={profile.name}
            website={profile.website}
            size={48}
            radius={12}
          />
          <div>
            <h1>{profile.name ?? profile.symbol}</h1>
            <div className="muted" style={{ fontSize: 13 }}>
              {profile.symbol}
              {profile.exchange ? ` · ${profile.exchange}` : ''}
            </div>
          </div>
        </div>
        <WatchButton symbol={profile.symbol} />
      </div>
      <div className="company-meta">
        {profile.sector && (
          <div>
            Sector: <b>{profile.sector}</b>
          </div>
        )}
        {profile.industry && (
          <div>
            Industry: <b>{profile.industry}</b>
          </div>
        )}
        {profile.ceo && (
          <div>
            CEO: <b>{profile.ceo}</b>
          </div>
        )}
        {profile.website && (
          <div>
            Website:{' '}
            <a href={profile.website} target="_blank" rel="noreferrer">
              Company Site ↗
            </a>
          </div>
        )}
      </div>
    </div>
  )
}
