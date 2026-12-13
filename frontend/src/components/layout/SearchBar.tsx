import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '../../i18n'

export default function SearchBar() {
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const { t } = useI18n()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const sym = q.trim().toUpperCase()
    if (sym) {
      navigate(`/analysis/${sym}`)
      setQ('')
    }
  }

  return (
    <form className="search" onSubmit={submit}>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('search.placeholder')}
        spellCheck={false}
      />
    </form>
  )
}
