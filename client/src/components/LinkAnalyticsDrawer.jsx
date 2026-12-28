import { useEffect, useState, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useToast } from './Toast'
import ClicksChart from './ClicksChart'
import BreakdownList from './BreakdownList'
import { XIcon, CopyIcon, CheckIcon, ArrowUpRightIcon } from './Icons'
import {
  buildShortUrl,
  getDisplayShortUrl,
  formatNumber,
  formatRelativeDate
} from '../lib/api'

const RANGES = ['7d', '30d', '90d']

export default function LinkAnalyticsDrawer({ urlItem, onClose }) {
  const { apiFetch } = useAuth()
  const toast = useToast()
  const [range, setRange] = useState('30d')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef(null)
  const closeBtnRef = useRef(null)
  const prevUrlIdRef = useRef(null)

  useEffect(() => () => {
    clearTimeout(copyTimerRef.current)
  }, [])

  useEffect(() => {
    if (!urlItem) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [urlItem, onClose])

  useEffect(() => {
    if (!urlItem?._id) return undefined
    let cancelled = false

    // Prevent previous link's metrics from flashing when switching links
    if (prevUrlIdRef.current !== urlItem._id) {
      setData(null)
      prevUrlIdRef.current = urlItem._id
    }

    setLoading(true)
    setError('')

    apiFetch(`/api/urls/${urlItem._id}/analytics?range=${range}`)
      .then((res) => {
        if (!cancelled) setData(res)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [urlItem?._id, range, apiFetch])

  if (!urlItem) return null

  const shortUrl = buildShortUrl(urlItem.shortCode)
  const displayShort = getDisplayShortUrl(urlItem.shortCode)

  const handleCopy = () => {
    navigator.clipboard.writeText(shortUrl)
      .then(() => {
        setCopied(true)
        toast.success('Short link copied')
        clearTimeout(copyTimerRef.current)
        copyTimerRef.current = setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => toast.error('Could not copy link'))
  }

  const isRefetching = loading && Boolean(data)

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Link analytics"
      onClick={onClose}
    >
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div className="drawer-title">
              <a
                href={shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="short-link-pill"
              >
                {displayShort}
                <ArrowUpRightIcon size={13} />
              </a>
              <button
                type="button"
                className={`icon-btn ${copied ? 'icon-btn-success' : ''}`}
                onClick={handleCopy}
                title="Copy short link"
              >
                {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              </button>
            </div>
            <p className="drawer-url">{urlItem.originalUrl}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <XIcon size={16} />
          </button>
        </div>

        <div className="drawer-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                Performance window
              </span>
              {isRefetching ? (
                <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--accent)' }}>
                  Updating...
                </span>
              ) : null}
            </div>
            <div className="range-pills">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`range-pill ${range === r ? 'active' : ''}`}
                  onClick={() => setRange(r)}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {error ? <div className="alert alert-error">{error}</div> : null}

          {loading && !data ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="skeleton" style={{ height: 84 }} />
              <div className="skeleton" style={{ height: 220 }} />
              <div className="skeleton" style={{ height: 140 }} />
            </div>
          ) : data ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, opacity: isRefetching ? 0.6 : 1, transition: 'opacity 160ms ease' }}>
              <div className="drawer-kpis">
                <div className="stat-card" style={{ padding: 14 }}>
                  <div className="stat-label">Period Clicks</div>
                  <div className="stat-value" style={{ fontSize: '1.5rem', marginTop: 4 }}>
                    {formatNumber(data.periodClicks)}
                  </div>
                </div>
                <div className="stat-card" style={{ padding: 14 }}>
                  <div className="stat-label">Unique Visitors</div>
                  <div className="stat-value" style={{ fontSize: '1.5rem', marginTop: 4 }}>
                    {formatNumber(data.uniqueVisitors)}
                  </div>
                </div>
                <div className="stat-card" style={{ padding: 14 }}>
                  <div className="stat-label">All-Time Clicks</div>
                  <div className="stat-value" style={{ fontSize: '1.5rem', marginTop: 4 }}>
                    {formatNumber(data.url?.clicks ?? urlItem.clicks)}
                  </div>
                </div>
              </div>

              <div className="panel" style={{ marginBottom: 0 }}>
                <div className="panel-header" style={{ padding: '14px 18px' }}>
                  <span className="panel-title" style={{ fontSize: '0.94rem' }}>Clicks over time</span>
                  <div className="chart-legend">
                    <span className="legend-item">
                      <span className="legend-swatch" style={{ background: 'var(--accent)' }} />
                      Clicks
                    </span>
                    <span className="legend-item">
                      <span className="legend-swatch-dashed" />
                      Unique
                    </span>
                  </div>
                </div>
                <div className="panel-body" style={{ padding: '14px 14px 10px' }}>
                  <ClicksChart data={data.clicksOverTime} />
                </div>
              </div>

              <div className="drawer-sub-grid">
                <div className="panel" style={{ marginBottom: 0 }}>
                  <div className="panel-header" style={{ padding: '12px 16px' }}>
                    <span className="panel-title" style={{ fontSize: '0.9rem' }}>Referrers</span>
                  </div>
                  <div className="panel-body" style={{ padding: 16 }}>
                    <BreakdownList items={data.referrers} emptyText="No referrers yet" />
                  </div>
                </div>

                <div className="panel" style={{ marginBottom: 0 }}>
                  <div className="panel-header" style={{ padding: '12px 16px' }}>
                    <span className="panel-title" style={{ fontSize: '0.9rem' }}>Devices</span>
                  </div>
                  <div className="panel-body" style={{ padding: 16 }}>
                    <BreakdownList items={data.devices} emptyText="No device data yet" barColor="var(--ink)" />
                  </div>
                </div>

                <div className="panel" style={{ marginBottom: 0 }}>
                  <div className="panel-header" style={{ padding: '12px 16px' }}>
                    <span className="panel-title" style={{ fontSize: '0.9rem' }}>Browsers</span>
                  </div>
                  <div className="panel-body" style={{ padding: 16 }}>
                    <BreakdownList items={data.browsers} emptyText="No browser data yet" />
                  </div>
                </div>

                <div className="panel" style={{ marginBottom: 0 }}>
                  <div className="panel-header" style={{ padding: '12px 16px' }}>
                    <span className="panel-title" style={{ fontSize: '0.9rem' }}>Countries</span>
                  </div>
                  <div className="panel-body" style={{ padding: 16 }}>
                    <BreakdownList items={data.countries} emptyText="No geo header data" barColor="var(--emerald)" />
                  </div>
                </div>
              </div>

              <div className="panel" style={{ marginBottom: 0 }}>
                <div className="panel-header" style={{ padding: '12px 16px' }}>
                  <span className="panel-title" style={{ fontSize: '0.9rem' }}>Recent clicks</span>
                </div>
                <div className="panel-body" style={{ padding: '6px 16px 12px' }}>
                  {data.recentClicks?.length ? (
                    data.recentClicks.map((click) => (
                      <div key={click._id} className="recent-click-item">
                        <div className="recent-click-meta">
                          <span className="badge badge-neutral">{click.device}</span>
                          <span>{click.browser}</span>
                          <span style={{ color: 'var(--ink-subtle)' }}>·</span>
                          <span style={{ color: 'var(--ink-muted)' }}>{click.referrer}</span>
                        </div>
                        <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-subtle)' }}>
                          {formatRelativeDate(click.timestamp)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p style={{ padding: '18px 0', textAlign: 'center', color: 'var(--ink-subtle)', fontSize: '0.86rem' }}>
                      No click events recorded in this period.
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  )
}
