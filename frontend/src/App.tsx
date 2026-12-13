import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth'
import { LangProvider } from './i18n'
import ProtectedRoute from './components/auth/ProtectedRoute'
import Sidebar from './components/layout/Sidebar'
import SearchBar from './components/layout/SearchBar'
import ThemeToggle from './components/layout/ThemeToggle'
import UserMenu from './components/layout/UserMenu'
import Loading from './components/Loading'

// Code-split every page so the initial bundle stays small and the first paint
// is fast. Each route's JS (and its heavy chart deps) loads only when visited.
const Home = lazy(() => import('./pages/Home'))
const Analysis = lazy(() => import('./pages/Analysis'))
const Watchlist = lazy(() => import('./pages/Watchlist'))
const Portfolio = lazy(() => import('./pages/Portfolio'))
const Screener = lazy(() => import('./pages/Screener'))
const Macro = lazy(() => import('./pages/Macro'))
const Settings = lazy(() => import('./pages/Settings'))
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))

export default function App() {
  return (
    <AuthProvider>
      <LangProvider>
        <BrowserRouter>
          <Suspense fallback={<Loading />}>
            <Routes>
              {/* Auth pages render full-screen, no sidebar/topbar. */}
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />

              {/* Everything else lives inside the shell. */}
              <Route path="*" element={<Shell />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </LangProvider>
    </AuthProvider>
  )
}

function Shell() {
  return (
    <div className="app">
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <SearchBar />
          <div className="topbar-right">
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
        <div className="content">
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/analysis/:symbol" element={<Analysis />} />
              <Route path="/screener" element={<Screener />} />
              <Route path="/macro" element={<Macro />} />
              <Route
                path="/watchlist"
                element={
                  <ProtectedRoute>
                    <Watchlist />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/portfolio"
                element={
                  <ProtectedRoute>
                    <Portfolio />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <Settings />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </Suspense>
        </div>
      </div>
    </div>
  )
}
