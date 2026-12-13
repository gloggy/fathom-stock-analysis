// Today's market headlines for the home page. Pulls a server-side RSS digest
// (free, no API key) and renders clickable cards that open the source article.
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useI18n } from '../i18n'
import type { NewsItem } from '../types'

function timeAgo(ts: number | null): string {
  if (!ts) return ''
  const s = Math.max(0, Date.now() / 1000 - ts)
  if (s < 90) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

export default function NewsList() {
  const { t } = useI18n()
  const [items, setItems] = useState<NewsItem[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    api
      .news()
      .then((d) => active && setItems(d.items))
      .catch(() => active && setFailed(true))
    return () => {
      active = false
    }
  }, [])

  if (failed) return <div className="news-empty">{t('home.news.empty')}</div>
  if (!items) {
    return (
      <div className="news-grid">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="news-card news-skeleton" />
        ))}
      </div>
    )
  }
  if (items.length === 0) return <div className="news-empty">{t('home.news.empty')}</div>

  return (
    <div className="news-grid">
      {items.slice(0, 4).map((n) => (
        <a key={n.link} className="news-card" href={n.link} target="_blank" rel="noopener noreferrer">
          <div className="news-title">{n.title}</div>
          <div className="news-meta">
            <span className="news-source">{n.source}</span>
            {n.published_at && <span className="news-time">· {timeAgo(n.published_at)}</span>}
          </div>
        </a>
      ))}
    </div>
  )
}
