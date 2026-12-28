import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { BrandGlyph, ArrowLeftIcon } from '../components/Icons'

export default function Register() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { register } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await register(username, email, password)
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
          <h2>Start shortening in under a minute.</h2>
          <p>
            Create your free workspace to generate compact short links, track unique daily
            visitors, and view full referrer and device breakdowns.
          </p>
        </div>

        <div className="auth-brand-meta">
          <span>Multi-user</span>
          <span>·</span>
          <span>Live analytics</span>
          <span>·</span>
          <span>Zero tracking bloat</span>
        </div>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-card animate-fade-up">
          <Link to="/" className="auth-back-link">
            <ArrowLeftIcon size={14} />
            Back to home
          </Link>

          <h1>Create your account</h1>
          <p className="auth-subtitle">Get your own private link dashboard and analytics.</p>

          {error ? <div className="alert alert-error" style={{ marginBottom: 18 }}>{error}</div> : null}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="field">
              <label htmlFor="register-username">Username</label>
              <input
                id="register-username"
                type="text"
                className="input"
                placeholder="hazem_dev"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={30}
                pattern="^[a-zA-Z0-9_]+$"
                autoComplete="username"
                disabled={loading}
              />
              <span className="auth-hint">3–30 characters: letters, numbers, or underscores.</span>
            </div>

            <div className="field">
              <label htmlFor="register-email">Email</label>
              <input
                id="register-email"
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
              <label htmlFor="register-password">Password</label>
              <input
                id="register-password"
                type="password"
                className="input"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                maxLength={72}
                autoComplete="new-password"
                disabled={loading}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ width: '100%', marginTop: 4 }}>
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
