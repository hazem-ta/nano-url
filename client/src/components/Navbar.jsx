import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { BrandGlyph, ArrowRightIcon, XIcon } from './Icons'

export default function Navbar() {
  const { user } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="landing-nav">
      <div className="landing-nav-inner">
        <Link to="/" className="brand-mark" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark-icon">
            <BrandGlyph />
          </span>
          <span>Nano URL</span>
        </Link>

        <nav className="landing-nav-links" aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#analytics">Analytics</a>
          <a href="#how-it-works">How it works</a>
        </nav>

        <div className="landing-nav-actions">
          {user ? (
            <Link to="/dashboard" className="btn btn-dark btn-sm">
              Dashboard
              <ArrowRightIcon size={14} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm nav-desktop-only">Sign in</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Get started</Link>
            </>
          )}

          <button
            type="button"
            className="icon-btn nav-mobile-toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? (
              <XIcon size={16} />
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <line x1="3" y1="7" x2="21" y2="7" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="17" x2="21" y2="17" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav className="landing-mobile-menu" aria-label="Mobile navigation">
          <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
          <a href="#analytics" onClick={() => setMenuOpen(false)}>Analytics</a>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
          {user ? (
            <Link to="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</Link>
          ) : (
            <>
              <Link to="/login" onClick={() => setMenuOpen(false)}>Sign in</Link>
              <Link to="/register" onClick={() => setMenuOpen(false)}>Create free account</Link>
            </>
          )}
        </nav>
      ) : null}
    </header>
  )
}
