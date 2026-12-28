import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { BrandGlyph, LinkIcon, ChartIcon, LogOutIcon } from './Icons'

export default function AppShell({ children }) {
  const { user, logout } = useAuth()
  const initial = user?.username?.[0] || 'U'

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-header-left">
            <Link to="/" className="brand-mark">
              <span className="brand-mark-icon">
                <BrandGlyph />
              </span>
              <span>Nano URL</span>
            </Link>

            <nav className="app-nav" aria-label="Workspace navigation">
              <NavLink
                to="/dashboard"
                className={({ isActive }) => `app-nav-link ${isActive ? 'active' : ''}`}
              >
                <LinkIcon size={15} />
                Links
              </NavLink>
              <NavLink
                to="/analytics"
                className={({ isActive }) => `app-nav-link ${isActive ? 'active' : ''}`}
              >
                <ChartIcon size={15} />
                Analytics
              </NavLink>
            </nav>
          </div>

          <div className="app-header-right">
            <div className="user-pill">
              <span className="user-avatar">{initial}</span>
              <span>{user?.username}</span>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="btn btn-secondary btn-sm"
            >
              <LogOutIcon size={14} />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">{children}</main>
    </div>
  )
}
