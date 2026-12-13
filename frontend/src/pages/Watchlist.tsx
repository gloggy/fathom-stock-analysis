import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { WatchlistItem } from '../types'
import { price as fmtPrice } from '../format'
import CompanyLogo from '../components/CompanyLogo'

export default function Watchlist() {
  const [items, setItems] = useState<WatchlistItem[] | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    api.getWatchlist().then(setItems).catch(() => setItems([]))
  }, [])

  async function remove(e: React.MouseEvent, symbol: string) {
    e.stopPropagation()
    setItems(await api.removeWatchlist(symbol))
  }

  if (!items) return <div className="center-state">Loading watchlist…</div>

  return (
    <div>
      <h1 style={{ fontSize: 24, marginBottom: 6 }}>Watchlist</h1>
      <p className="muted" style={{ marginBottom: 20 }}>
        {items.length} {items.length === 1 ? 'company' : 'companies'} tracked
      </p>

      {items.length === 0 ? (
        <div className="center-state">
          Your watchlist is empty. Open a company and click “☆ Add to Watchlist”.
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="wl-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Name</th>
                <th style={{ textAlign: 'right' }}>Price</th>
                <th style={{ textAlign: 'right' }}>Change</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const up = (it.change_pct ?? 0) >= 0
                return (
                  <tr key={it.symbol} onClick={() => navigate(`/analysis/${it.symbol}`)}>
                    <td className="wl-sym">
                      <div className="wl-id">
                        <CompanyLogo symbol={it.symbol} name={it.name} website={it.website} size={26} radius={7} />
                        <span>{it.symbol}</span>
                      </div>
                    </td>
                    <td className="muted">{it.name ?? '—'}</td>
                    <td style={{ textAlign: 'right' }}>{fmtPrice(it.price, it.currency)}</td>
                    <td style={{ textAlign: 'right' }} className={up ? 'green' : 'red'}>
                      {it.change_pct != null ? `${up ? '+' : ''}${it.change_pct.toFixed(2)}%` : '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="wl-remove" onClick={(e) => remove(e, it.symbol)} title="Remove">
                        ×
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
