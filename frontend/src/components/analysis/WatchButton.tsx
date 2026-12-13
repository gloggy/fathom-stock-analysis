import { StarIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../../api/client'

export default function WatchButton({ symbol }: { symbol: string }) {
  const [inList, setInList] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    api
      .getWatchlist()
      .then((items) => active && setInList(items.some((i) => i.symbol === symbol)))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [symbol])

  async function toggle() {
    if (busy) return
    setBusy(true)
    try {
      if (inList) {
        await api.removeWatchlist(symbol)
        setInList(false)
      } else {
        await api.addWatchlist(symbol)
        setInList(true)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      className={`watch-btn${inList ? ' active' : ''}`}
      onClick={toggle}
      disabled={busy}
      title={inList ? 'Remove from watchlist' : 'Add to watchlist'}
    >
      <StarIcon size={15} strokeWidth={2} fill={inList ? 'currentColor' : 'none'} aria-hidden />
      {inList ? 'Watching' : 'Watch'}
    </button>
  )
}
