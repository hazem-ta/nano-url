import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AppShell from '../components/AppShell'
import StatCard from '../components/StatCard'
import ClicksChart from '../components/ClicksChart'
import BreakdownList from '../components/BreakdownList'
import LinkAnalyticsDrawer from '../components/LinkAnalyticsDrawer'
import {
  ChartIcon,
  MouseClickIcon,
  UsersIcon,
  LinkIcon,
  ArrowUpRightIcon
} from '../components/Icons'
import {
  buildShortUrl,
  getDisplayShortUrl,
  getHostname,
  formatNumber
} from '../lib/api'

const RANGES = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' }
]

export default function Analytics() {
  const { apiFetch } = useAuth()
  const [range, setRange] = useState('30d')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [techTab, setTechTab] = useState('browsers')
  const [selectedLink, setSelectedLink] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    apiFetch(`/api/analytics/overview?range=${range}`)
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
  }, [range, apiFetch])

  const summary = data?.summary || {
    totalLinks: 0,
    activeLinks: 0,
    totalClicks: 0,
    periodClicks: 0,
    uniqueVisitors: 0
  }

  const isRefetching = loading && Boolean(data)

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Workspace-wide click telemetry and audience breakdowns.</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {isRefetching ? (
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent)' }}>
              Updating...
            </span>
          ) : null}
          <div className="range-pills" role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                className={`range-pill ${range === r.key ? 'active' : ''}`}
                onClick={() => setRange(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 20 }}>{error}</div> : null}

      <div style={{ opacity: isRefetching ? 0.65 : 1, transition: 'opacity 160ms ease' }}>

      <section className="kpi-grid">
        <StatCard
          label={`Clicks (${range})`}
          value={loading && !data ? '—' : formatNumber(summary.periodClicks)}
          sub="Recorded redirect events"
          icon={<MouseClickIcon size={16} />}
        />
        <StatCard
          label={`Unique Visitors (${range})`}
          value={loading && !data ? '—' : formatNumber(summary.uniqueVisitors)}
          sub="Privacy-hashed daily uniques"
          icon={<UsersIcon size={16} />}
        />
        <StatCard
          label="All-Time Clicks"
          value={loading && !data ? '—' : formatNumber(summary.totalClicks)}
          sub="Lifetime total across links"
          icon={<ChartIcon size={16} />}
        />
        <StatCard
          label="Active / Total Links"
          value={loading && !data ? '—' : `${formatNumber(summary.activeLinks)} / ${formatNumber(summary.totalLinks)}`}
          sub="Links with at least 1 click"
          icon={<LinkIcon size={16} />}
        />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Clicks over time</h2>
            <p className="panel-desc">Daily UTC activity for the selected window.</p>
          </div>
          <div className="chart-legend">
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: 'var(--accent)' }} />
              Total clicks
            </span>
            <span className="legend-item">
              <span className="legend-swatch-dashed" />
              Unique visitors
            </span>
          </div>
        </div>
        <div className="panel-body">
          {loading && !data ? (
            <div className="skeleton" style={{ height: 240 }} />
          ) : (
            <ClicksChart data={data?.clicksOverTime || []} />
          )}
        </div>
      </section>

      <section className="analytics-grid">
        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Top referrers</h2>
              <p className="panel-desc">Origin hostnames sending clicks.</p>
            </div>
          </div>
          <div className="panel-body">
            {loading && !data ? (
              <div className="skeleton" style={{ height: 150 }} />
            ) : (
              <BreakdownList items={data?.referrers} emptyText="No referrer traffic yet" />
            )}
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Devices</h2>
              <p className="panel-desc">Desktop, mobile, tablet, and bot traffic.</p>
            </div>
          </div>
          <div className="panel-body">
            {loading && !data ? (
              <div className="skeleton" style={{ height: 150 }} />
            ) : (
              <BreakdownList items={data?.devices} emptyText="No device data yet" barColor="var(--ink)" />
            )}
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Software</h2>
              <p className="panel-desc">Browser and operating system share.</p>
            </div>
            <div className="breakdown-tabs">
              <button
                type="button"
                className={`breakdown-tab ${techTab === 'browsers' ? 'active' : ''}`}
                onClick={() => setTechTab('browsers')}
              >
                Browsers
              </button>
              <button
                type="button"
                className={`breakdown-tab ${techTab === 'os' ? 'active' : ''}`}
                onClick={() => setTechTab('os')}
              >
                OS
              </button>
            </div>
          </div>
          <div className="panel-body">
            {loading && !data ? (
              <div className="skeleton" style={{ height: 150 }} />
            ) : (
              <BreakdownList
                items={techTab === 'browsers' ? data?.browsers : data?.os}
                emptyText={`No ${techTab === 'browsers' ? 'browser' : 'OS'} data yet`}
              />
            )}
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Countries</h2>
              <p className="panel-desc">Captured from proxy geo headers in production.</p>
            </div>
          </div>
          <div className="panel-body">
            {loading && !data ? (
              <div className="skeleton" style={{ height: 150 }} />
            ) : (
              <BreakdownList items={data?.countries} emptyText="No country headers received yet" barColor="var(--emerald)" />
            )}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Top performing links</h2>
            <p className="panel-desc">Ranked by all-time clicks.</p>
          </div>
          <Link to="/dashboard" className="btn btn-ghost btn-sm">
            Manage all links
          </Link>
        </div>

        {loading && !data ? (
          <div className="panel-body">
            <div className="skeleton" style={{ height: 140 }} />
          </div>
        ) : data?.topLinks?.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Short link</th>
                  <th>Destination</th>
                  <th>Clicks</th>
                  <th style={{ textAlign: 'right' }}>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {data.topLinks.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <a
                        href={buildShortUrl(item.shortCode)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="short-link-pill"
                      >
                        {getDisplayShortUrl(item.shortCode)}
                        <ArrowUpRightIcon size={12} />
                      </a>
                    </td>
                    <td>
                      <div className="url-cell-main">
                        <span className="url-host">{getHostname(item.originalUrl)}</span>
                        <span className="url-original" title={item.originalUrl}>{item.originalUrl}</span>
                      </div>
                    </td>
                    <td>
                      <span className="clicks-count">{formatNumber(item.clicks)}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedLink(item)}
                      >
                        <ChartIcon size={14} />
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <p>No links yet. Create one in your dashboard to track performance here.</p>
          </div>
        )}
      </section>
      </div>

      <LinkAnalyticsDrawer
        urlItem={selectedLink}
        onClose={() => setSelectedLink(null)}
      />
    </AppShell>
  )
}
