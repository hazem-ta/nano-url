import { useState, useEffect, useRef } from 'react'
import { useAuth, API_URL } from '../context/AuthContext'

export default function Dashboard() {
  const [url, setUrl] = useState('')
  const [urls, setUrls] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedId, setCopiedId] = useState(null)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, pages: 1, totalUrls: 0 })
  const { user, logout, apiFetch } = useAuth()
  const copyTimeoutRef = useRef(null)

  const shortBaseUrl = API_URL || window.location.origin

  const fetchUrls = async (page = 1) => {
    try {
      const data = await apiFetch(`/api/urls?page=${page}&limit=10`)
      setUrls(data.urls)
      setPagination(data.pagination)
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    fetchUrls()
    return () => {
      clearTimeout(copyTimeoutRef.current)
    }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await apiFetch('/api/urls', {
        method: 'POST',
        body: JSON.stringify({ originalUrl: url })
      })
      setUrl('')
      fetchUrls(1)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this short URL?')) return
    setError('')
    try {
      await apiFetch(`/api/urls/${id}`, { method: 'DELETE' })
      const nextPage = urls.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page
      fetchUrls(nextPage)
    } catch (err) {
      setError(err.message)
    }
  }

  const copyToClipboard = (shortCode, id) => {
    const fullUrl = `${shortBaseUrl}/${shortCode}`
    navigator.clipboard.writeText(fullUrl)
      .then(() => {
        setCopiedId(id)
        clearTimeout(copyTimeoutRef.current)
        copyTimeoutRef.current = setTimeout(() => setCopiedId(null), 2000)
      })
      .catch(() => {
        setError('Failed to copy link to clipboard')
      })
  }

  return (
    <div className="dashboard">
      <header>
        <h1>Nano URL</h1>
        <div className="user-info">
          <span>Welcome, {user.username}</span>
          <button onClick={() => logout()} className="logout-btn">Logout</button>
        </div>
      </header>

      <main>
        <div className="shorten-form">
          <h2>Create Short URL</h2>
          {error && <div className="error">{error}</div>}
          <form onSubmit={handleSubmit}>
            <input
              type="url"
              placeholder="Enter your URL (e.g., https://example.com)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
              disabled={loading}
            />
            <button type="submit" disabled={loading}>
              {loading ? 'Shortening...' : 'Shorten'}
            </button>
          </form>
        </div>

        <div className="urls-list">
          <h2>Your URLs ({pagination.totalUrls})</h2>
          {urls.length === 0 ? (
            <p className="empty">No URLs yet. Create your first one above!</p>
          ) : (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Original</th>
                    <th>Short</th>
                    <th>Clicks</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {urls.map((u) => (
                    <tr key={u._id}>
                      <td className="original-url" data-label="Original" title={u.originalUrl}>
                        {u.originalUrl.length > 50 ? u.originalUrl.slice(0, 50) + '...' : u.originalUrl}
                      </td>
                      <td data-label="Short">
                        <a href={`${shortBaseUrl}/${u.shortCode}`} target="_blank" rel="noopener noreferrer">
                          {`${shortBaseUrl}/${u.shortCode}`}
                        </a>
                      </td>
                      <td data-label="Clicks">{u.clicks}</td>
                      <td className="actions" data-label="Actions">
                        <button onClick={() => copyToClipboard(u.shortCode, u._id)} className="copy-btn">
                          {copiedId === u._id ? 'Copied!' : 'Copy'}
                        </button>
                        <button onClick={() => handleDelete(u._id)} className="delete-btn">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {pagination.pages > 1 && (
                <div className="pagination">
                  <button
                    onClick={() => fetchUrls(pagination.page - 1)}
                    disabled={pagination.page === 1}
                  >
                    Previous
                  </button>
                  <span>Page {pagination.page} of {pagination.pages}</span>
                  <button
                    onClick={() => fetchUrls(pagination.page + 1)}
                    disabled={pagination.page >= pagination.pages}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
