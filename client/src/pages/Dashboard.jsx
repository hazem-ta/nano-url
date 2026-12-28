import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import AppShell from '../components/AppShell'
import StatCard from '../components/StatCard'
import ConfirmModal from '../components/ConfirmModal'
import LinkAnalyticsDrawer from '../components/LinkAnalyticsDrawer'
import {
  LinkIcon,
  CopyIcon,
  CheckIcon,
  TrashIcon,
  ChartIcon,
  ArrowUpRightIcon,
  SearchIcon,
  MouseClickIcon,
  ZapIcon
} from '../components/Icons'
import {
  buildShortUrl,
  getDisplayShortUrl,
  getHostname,
  formatNumber,
  formatRelativeDate
} from '../lib/api'

export default function Dashboard() {
  const [url, setUrl] = useState('')
  const [urls, setUrls] = useState([])
  const [summary, setSummary] = useState({ totalUrls: 0, totalClicks: 0, activeLinks: 0 })
  const [pagination, setPagination] = useState({ page: 1, limit: 10, pages: 1, totalUrls: 0 })
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sort, setSort] = useState('newest')
  const [loadingList, setLoadingList] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [selectedForAnalytics, setSelectedForAnalytics] = useState(null)

  const { apiFetch } = useAuth()
  const toast = useToast()
  const copyTimeoutRef = useRef(null)
  const fetchAbortRef = useRef(null)
  const fetchSeqRef = useRef(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim())
    }, 280)
    return () => clearTimeout(timer)
  }, [searchInput])

  const fetchUrls = useCallback(async (page = 1, activeSearch = searchQuery, activeSort = sort) => {
    fetchAbortRef.current?.abort()
    const controller = new AbortController()
    fetchAbortRef.current = controller
    fetchSeqRef.current += 1
    const seq = fetchSeqRef.current

    setLoadingList(true)
    setError('')
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
        sort: activeSort
      })
      if (activeSearch) params.set('search', activeSearch)

      const data = await apiFetch(`/api/urls?${params.toString()}`, {
        signal: controller.signal
      })
      if (seq !== fetchSeqRef.current) return
      setUrls(data.urls || [])
      setPagination(data.pagination || { page: 1, limit: 10, pages: 1, totalUrls: 0 })
      if (data.summary) setSummary(data.summary)
    } catch (err) {
      if (err.name === 'AbortError' || seq !== fetchSeqRef.current) return
      setError(err.message)
    } finally {
      if (seq === fetchSeqRef.current) setLoadingList(false)
    }
  }, [apiFetch, searchQuery, sort])

  useEffect(() => {
    fetchUrls(1, searchQuery, sort)
  }, [searchQuery, sort, fetchUrls])

  useEffect(() => () => {
    clearTimeout(copyTimeoutRef.current)
    fetchAbortRef.current?.abort()
  }, [])

  const copyToClipboard = (shortCode, id, message = 'Short link copied') => {
    const fullUrl = buildShortUrl(shortCode)
    navigator.clipboard.writeText(fullUrl)
      .then(() => {
        setCopiedId(id)
        toast.success(message)
        clearTimeout(copyTimeoutRef.current)
        copyTimeoutRef.current = setTimeout(() => setCopiedId(null), 2000)
      })
      .catch(() => {
        toast.error('Failed to copy link to clipboard')
      })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const created = await apiFetch('/api/urls', {
        method: 'POST',
        body: JSON.stringify({ originalUrl: url })
      })
      setUrl('')
      await fetchUrls(1, searchQuery, sort)
      if (created?.shortCode) {
        const msg = created.alreadyExists
          ? 'Existing short link copied!'
          : 'Link shortened & copied!'
        copyToClipboard(created.shortCode, created._id, msg)
      } else {
        toast.success('Short link created')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError('')
    try {
      await apiFetch(`/api/urls/${deleteTarget._id}`, { method: 'DELETE' })
      toast.success('Link deleted')
      const nextPage = urls.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page
      setDeleteTarget(null)
      await fetchUrls(nextPage, searchQuery, sort)
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const avgClicks = summary.totalUrls > 0
    ? (summary.totalClicks / summary.totalUrls).toFixed(1)
    : '0.0'

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Links</h1>
          <p className="page-subtitle">Shorten URLs, organize your library, and inspect click performance.</p>
        </div>
        <Link to="/analytics" className="btn btn-secondary btn-sm">
          <ChartIcon size={15} />
          Full analytics
        </Link>
      </div>

      <section className="kpi-grid" aria-label="Workspace summary">
        <StatCard
          label="Total Links"
          value={formatNumber(summary.totalUrls)}
          sub="Saved in your workspace"
          icon={<LinkIcon size={16} />}
        />
        <StatCard
          label="Total Clicks"
          value={formatNumber(summary.totalClicks)}
          sub="All-time redirects"
          icon={<MouseClickIcon size={16} />}
        />
        <StatCard
          label="Avg Clicks / Link"
          value={avgClicks}
          sub="Across all links"
          icon={<ChartIcon size={16} />}
        />
        <StatCard
          label="Active Links"
          value={formatNumber(summary.activeLinks)}
          sub="Links with at least 1 click"
          icon={<ZapIcon size={16} />}
        />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Create short link</h2>
            <p className="panel-desc">Paste any HTTP or HTTPS URL — we&apos;ll generate a compact link and copy it for you.</p>
          </div>
        </div>
        <div className="panel-body">
          {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}
          <form onSubmit={handleSubmit} className="shorten-form-row">
            <div className="shorten-input-wrap">
              <LinkIcon size={16} />
              <input
                type="url"
                className="input"
                placeholder="https://example.com/your/very/long/article"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
                disabled={submitting}
                aria-label="Destination URL"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Shortening...' : 'Shorten link'}
            </button>
          </form>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              Your links <span className="mono" style={{ color: 'var(--ink-subtle)', fontWeight: 500, fontSize: '0.88rem' }}>({pagination.totalUrls})</span>
            </h2>
          </div>

          <div className="table-toolbar">
            <div className="search-wrap">
              <SearchIcon size={15} />
              <input
                type="search"
                className="input"
                placeholder="Search URL or code..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search links"
              />
            </div>

            <select
              className="select sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort links"
            >
              <option value="newest">Newest first</option>
              <option value="most_clicks">Most clicked</option>
              <option value="oldest">Oldest first</option>
              <option value="least_clicks">Least clicked</option>
            </select>
          </div>
        </div>

        {loadingList ? (
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="skeleton" style={{ height: 48 }} />
            ))}
          </div>
        ) : urls.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <LinkIcon size={20} />
            </div>
            <h3>{searchQuery ? 'No matching links' : 'No links yet'}</h3>
            <p>
              {searchQuery
                ? `Nothing matched "${searchQuery}". Try clearing your search filter.`
                : 'Paste a URL above to create your first short link and start tracking clicks.'}
            </p>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Destination</th>
                    <th>Short link</th>
                    <th>Clicks</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {urls.map((item) => {
                    const shortHref = buildShortUrl(item.shortCode)
                    const displayShort = getDisplayShortUrl(item.shortCode)
                    return (
                      <tr key={item._id}>
                        <td>
                          <div className="url-cell-main">
                            <span className="url-host">{getHostname(item.originalUrl)}</span>
                            <span className="url-original" title={item.originalUrl}>
                              {item.originalUrl}
                            </span>
                          </div>
                        </td>
                        <td>
                          <a
                            href={shortHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="short-link-pill"
                          >
                            {displayShort}
                            <ArrowUpRightIcon size={12} />
                          </a>
                        </td>
                        <td>
                          <div className="clicks-cell">
                            <span className="clicks-count">{formatNumber(item.clicks)}</span>
                            <span className="clicks-meta">
                              {item.lastClickedAt
                                ? `Last ${formatRelativeDate(item.lastClickedAt)}`
                                : `Created ${formatRelativeDate(item.createdAt)}`}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => setSelectedForAnalytics(item)}
                              title="View analytics"
                              aria-label={`View analytics for ${item.shortCode}`}
                            >
                              <ChartIcon size={15} />
                            </button>
                            <button
                              type="button"
                              className={`icon-btn ${copiedId === item._id ? 'icon-btn-success' : ''}`}
                              onClick={() => copyToClipboard(item.shortCode, item._id)}
                              title="Copy short link"
                              aria-label={`Copy ${item.shortCode}`}
                            >
                              {copiedId === item._id ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              onClick={() => setDeleteTarget(item)}
                              title="Delete link"
                              aria-label={`Delete ${item.shortCode}`}
                            >
                              <TrashIcon size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {pagination.pages > 1 ? (
              <div className="pagination">
                <span>
                  Page <strong>{pagination.page}</strong> of <strong>{pagination.pages}</strong>
                </span>
                <div className="pagination-btns">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fetchUrls(pagination.page - 1, searchQuery, sort)}
                    disabled={pagination.page <= 1}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fetchUrls(pagination.page + 1, searchQuery, sort)}
                    disabled={pagination.page >= pagination.pages}
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete short link?"
        message={
          deleteTarget
            ? `This will permanently delete /${deleteTarget.shortCode} and all of its recorded click analytics.`
            : ''
        }
        confirmLabel="Delete link"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <LinkAnalyticsDrawer
        urlItem={selectedForAnalytics}
        onClose={() => setSelectedForAnalytics(null)}
      />
    </AppShell>
  )
}
