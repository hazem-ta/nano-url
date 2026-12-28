import { useState, useId } from 'react'
import { formatShortDate, formatNumber } from '../lib/api'

const WIDTH = 760
const HEIGHT = 240
const PAD_TOP = 20
const PAD_RIGHT = 18
const PAD_BOTTOM = 34
const PAD_LEFT = 42

export default function ClicksChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null)
  const gradientId = useId()

  if (!data || data.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '32px 16px' }}>
        <p>No click data recorded for this period yet.</p>
      </div>
    )
  }

  const maxVal = data.reduce(
    (max, point) => Math.max(max, point.clicks || 0, point.uniqueVisitors || 0),
    0
  )
  const yMax = Math.max(4, Math.ceil(maxVal / 4) * 4)
  const plotW = WIDTH - PAD_LEFT - PAD_RIGHT
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM

  const xFor = (idx) => {
    if (data.length === 1) return PAD_LEFT + plotW / 2
    return PAD_LEFT + (idx / (data.length - 1)) * plotW
  }

  const yFor = (val) => PAD_TOP + plotH - (val / yMax) * plotH

  const clickPoints = data.map((d, i) => `${xFor(i).toFixed(1)},${yFor(d.clicks || 0).toFixed(1)}`)
  const uniquePoints = data.map((d, i) => `${xFor(i).toFixed(1)},${yFor(d.uniqueVisitors || 0).toFixed(1)}`)

  const linePath = `M ${clickPoints.join(' L ')}`
  const uniquePath = `M ${uniquePoints.join(' L ')}`
  const areaPath = `${linePath} L ${xFor(data.length - 1).toFixed(1)},${(PAD_TOP + plotH).toFixed(1)} L ${xFor(0).toFixed(1)},${(PAD_TOP + plotH).toFixed(1)} Z`

  const yTicks = [0, yMax / 4, yMax / 2, (yMax * 3) / 4, yMax]
  const labelStep = Math.max(1, Math.ceil(data.length / 7))
  const minEndGap = Math.max(2, Math.floor(labelStep * 0.6))

  const labelIndices = new Set()
  let lastLabelIdx = -Infinity
  for (let i = 0; i < data.length; i += labelStep) {
    labelIndices.add(i)
    lastLabelIdx = i
  }
  if (data.length - 1 - lastLabelIdx >= minEndGap) {
    labelIndices.add(data.length - 1)
  }

  const nonZeroIndices = data
    .map((d, i) => ((d.clicks || 0) > 0 ? i : -1))
    .filter((i) => i >= 0)
  const showNonZeroDots = nonZeroIndices.length > 0 && nonZeroIndices.length <= 5

  const activePoint = hoverIdx !== null ? data[hoverIdx] : null
  const tooltipLeftPct = hoverIdx !== null ? (xFor(hoverIdx) / WIDTH) * 100 : 0
  const clampedLeft = Math.min(88, Math.max(12, tooltipLeftPct))

  return (
    <div
      className="chart-container"
      onMouseLeave={() => setHoverIdx(null)}
    >
      {activePoint ? (
        <div className="chart-tooltip" style={{ left: `${clampedLeft}%` }}>
          <div className="chart-tooltip-date">{formatShortDate(activePoint.date)}</div>
          <div className="chart-tooltip-row">
            <span style={{ color: '#ff7a52' }}>●</span>
            <span>{formatNumber(activePoint.clicks)} clicks</span>
          </div>
          <div className="chart-tooltip-row">
            <span style={{ color: '#b7b4aa' }}>●</span>
            <span>{formatNumber(activePoint.uniqueVisitors)} unique</span>
          </div>
        </div>
      ) : null}

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="chart-svg"
        role="img"
        aria-label="Clicks and unique visitors over time"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E8491D" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E8491D" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = yFor(tick)
          return (
            <g key={tick}>
              <line
                x1={PAD_LEFT}
                y1={y}
                x2={WIDTH - PAD_RIGHT}
                y2={y}
                stroke="#E2DFD7"
                strokeWidth="1"
              />
              <text
                x={PAD_LEFT - 10}
                y={y + 4}
                textAnchor="end"
                fill="#828078"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(tick)}
              </text>
            </g>
          )
        })}

        <path d={areaPath} fill={`url(#${gradientId})`} />

        <path
          d={linePath}
          fill="none"
          stroke="#E8491D"
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Render dashed unique visitors line above so it stays visible when overlapping clicks */}
        <path
          d={uniquePath}
          fill="none"
          stroke="#121311"
          strokeWidth="1.6"
          strokeDasharray="4 4"
          strokeOpacity="0.72"
        />

        {showNonZeroDots
          ? nonZeroIndices.map((idx) => (
            <circle
              key={`dot-${data[idx].date}`}
              cx={xFor(idx)}
              cy={yFor(data[idx].clicks || 0)}
              r="3.8"
              fill="#E8491D"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          ))
          : null}

        {hoverIdx !== null ? (
          <g>
            <line
              x1={xFor(hoverIdx)}
              y1={PAD_TOP}
              x2={xFor(hoverIdx)}
              y2={PAD_TOP + plotH}
              stroke="#CBC6BA"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={xFor(hoverIdx)}
              cy={yFor(data[hoverIdx].clicks || 0)}
              r="5"
              fill="#E8491D"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <circle
              cx={xFor(hoverIdx)}
              cy={yFor(data[hoverIdx].uniqueVisitors || 0)}
              r="3.5"
              fill="#121311"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          </g>
        ) : null}

        {data.map((d, idx) => {
          const isLabel = labelIndices.has(idx)
          const slotW = data.length > 1 ? plotW / (data.length - 1) : plotW
          return (
            <g key={d.date}>
              {isLabel ? (
                <text
                  x={xFor(idx)}
                  y={HEIGHT - 10}
                  textAnchor="middle"
                  fill="#828078"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatShortDate(d.date)}
                </text>
              ) : null}
              <rect
                x={Math.max(PAD_LEFT, xFor(idx) - slotW / 2)}
                y={PAD_TOP}
                width={slotW}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                role="button"
                aria-label={`${formatShortDate(d.date)}: ${d.clicks || 0} clicks, ${d.uniqueVisitors || 0} unique visitors`}
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx((prev) => (prev === idx ? null : idx))}
                onFocus={() => setHoverIdx(idx)}
                onBlur={() => setHoverIdx(null)}
              />
            </g>
          )
        })}
      </svg>

      {maxVal === 0 ? (
        <p style={{ textAlign: 'center', fontSize: '0.84rem', color: 'var(--ink-subtle)', marginTop: 4 }}>
          No clicks recorded in this range yet — share a link to start seeing telemetry.
        </p>
      ) : null}
    </div>
  )
}
