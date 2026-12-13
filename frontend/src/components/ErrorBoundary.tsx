import { TriangleAlertIcon } from 'lucide-react'
import { Component, type ReactNode } from 'react'

interface State {
  error: Error | null
}

/** Catches render errors anywhere below and shows a friendly fallback instead
 *  of a blank screen. Logged to the console so you can see the stack. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: { componentStack?: string }) {
    // eslint-disable-next-line no-console
    console.error('Fathom crashed:', error, info)
  }

  reset = () => {
    this.setState({ error: null })
    window.location.assign('/')
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <TriangleAlertIcon size={40} strokeWidth={1.5} aria-hidden style={{ color: 'var(--orange)', marginBottom: 8 }} />
          <h1 className="auth-title">Something went wrong</h1>
          <p className="auth-sub">
            We hit an unexpected error rendering this page. The details have been logged to
            your browser console. You can usually recover by going home or refreshing.
          </p>
          <pre
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 10,
              fontSize: 12,
              textAlign: 'left',
              overflow: 'auto',
              maxHeight: 160,
              marginBottom: 16,
            }}
          >
            {error.message}
          </pre>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="auth-submit" style={{ width: 'auto', padding: '10px 18px' }} onClick={this.reset}>
              Go home
            </button>
            <button
              className="auth-link"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', cursor: 'pointer' }}
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
          </div>
        </div>
      </div>
    )
  }
}
