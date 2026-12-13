import { MoonIcon, SunIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'

type Theme = 'dark' | 'light'

function initialTheme(): Theme {
  const saved = localStorage.getItem('theme')
  return saved === 'light' ? 'light' : 'dark'
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const { t } = useI18n()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      className="theme-toggle"
      onClick={() => setTheme(next)}
      title={`Switch to ${next} mode`}
      aria-label={`Switch to ${next} mode`}
    >
      {theme === 'dark' ? <SunIcon size={15} strokeWidth={2} aria-hidden /> : <MoonIcon size={15} strokeWidth={2} aria-hidden />}
      {theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
    </button>
  )
}
