import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './components/ErrorBoundary.tsx'

// Apply saved theme + language before first paint to avoid a flash.
document.documentElement.dataset.theme = localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
const savedLang = localStorage.getItem('lang') === 'he' ? 'he' : 'en'
document.documentElement.lang = savedLang
// Layout stays LTR even in Hebrew — see applyLangAttrs() in i18n.tsx.
document.documentElement.dir = 'ltr'

// Heartbeat: lets the backend auto-stop itself once every Fathom tab is closed
// (only acts when launched in app mode). Harmless in dev — just a 404-free ping.
const beat = () => {
  fetch('/api/heartbeat', { method: 'POST', keepalive: true }).catch(() => {})
}
beat()
setInterval(beat, 5000)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
