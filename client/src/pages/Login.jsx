import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { BrandGlyph, ArrowLeftIcon } from '../components/Icons'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-brand-panel">
        <Link to="/" className="brand-mark">
          <span className="brand-mark-icon">
            <BrandGlyph />
          </span>
          <span>Nano URL</span>
        </Link>

        <div className="auth-brand-copy">
          <h2>Every click, clearly accounted for.</h2>
          <p>
            Sign in to manage your shortened links, inspect real-time click velocity, and see
            which referrers and devices drive your traffic.
          </p>
        </div>

        <div className="auth-brand-meta">
          <span>JWT Auth</span>
          <span>·</span>
          <span>Privacy-first hashing</span>
          <span>·</span>
          <span>Instant redirects</span>
        </div>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-card animate-fade-up">
          <Link to="/" className="auth-back-link">
            <ArrowLeftIcon size={14} />
            Back to home
          </Link>

          <h1>Welcome back</h1>
          <p className="auth-subtitle">Sign in to your Nano URL workspace.</p>

          {error ? <div className="alert alert-error" style={{ marginBottom: 18 }}>{error}</div> : null}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={loading}
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                disabled={loading}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ width: '100%', marginTop: 4 }}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="auth-switch">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
