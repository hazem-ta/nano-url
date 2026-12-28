import { formatNumber } from '../lib/api'

export default function BreakdownList({ items = [], emptyText = 'No data yet', barColor = 'var(--accent)' }) {
  if (!items || items.length === 0) {
    return (
      <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--ink-subtle)', fontSize: '0.88rem' }}>
        {emptyText}
      </div>
    )
  }

  return (
    <div className="breakdown-list">
      {items.map((item) => (
        <div key={item.name} className="breakdown-row">
          <div className="breakdown-meta">
            <span className="breakdown-name" title={item.name}>{item.name}</span>
            <span className="breakdown-nums">
              <strong>{formatNumber(item.count)}</strong> ({item.percentage}%)
            </span>
          </div>
          <div className="breakdown-track">
            <div
              className="breakdown-fill"
              style={{
                width: `${Math.min(100, Math.max(2, item.percentage))}%`,
                background: barColor
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
