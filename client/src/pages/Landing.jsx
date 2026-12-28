import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Navbar from '../components/Navbar'
import {
  ArrowRightIcon,
  CheckIcon,
  ZapIcon,
  ShieldIcon,
  ChartIcon,
  LayersIcon,
  LinkIcon,
  GlobeIcon
} from '../components/Icons'

const SAMPLE_SPARKLINE = [18, 28, 24, 42, 39, 61, 55, 78, 71, 94, 88, 118]
const MAX_SPARK = Math.max(...SAMPLE_SPARKLINE)

function HeroSparkline() {
  const w = 380
  const h = 76
  const pad = 6
  const coords = SAMPLE_SPARKLINE.map((val, idx) => {
    const x = pad + (idx / (SAMPLE_SPARKLINE.length - 1)) * (w - pad * 2)
    const y = pad + (1 - val / MAX_SPARK) * (h - pad * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const line = `M ${coords.join(' L ')}`
  const area = `${line} L ${(w - pad).toFixed(1)},${(h - pad).toFixed(1)} L ${pad},${(h - pad).toFixed(1)} Z`

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      <defs>
        <linearGradient id="heroSparkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8491D" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#E8491D" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#heroSparkGrad)" />
      <path d={line} fill="none" stroke="#E8491D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={coords[coords.length - 1].split(',')[0]} cy={coords[coords.length - 1].split(',')[1]} r="4" fill="#E8491D" stroke="#fff" strokeWidth="2" />
    </svg>
  )
}

export default function Landing() {
  const { user } = useAuth()

  return (
    <div>
      <Navbar />

      <section className="hero">
        <div className="hero-inner">
          <div className="animate-fade-up">
            <div className="hero-eyebrow">
              <span className="badge badge-accent">
                <span className="pulse-dot" />
                Live click telemetry included
              </span>
            </div>

            <h1 className="hero-title">
              Short links built for <span className="hero-title-accent">clarity</span> and real analytics.
            </h1>

            <p className="hero-subtitle">
              Turn messy URLs into crisp, shareable links backed by fast redirects and
              privacy-first analytics. Track devices, browsers, referrers, and daily unique
              visitors from one clean workspace.
            </p>

            <div className="hero-actions">
              {user ? (
                <Link to="/dashboard" className="btn btn-primary btn-lg">
                  Open your dashboard
                  <ArrowRightIcon size={17} />
                </Link>
              ) : (
                <Link to="/register" className="btn btn-primary btn-lg">
                  Create free account
                  <ArrowRightIcon size={17} />
                </Link>
              )}
              <a href="#analytics" className="btn btn-secondary btn-lg">
                Explore analytics
              </a>
            </div>

            <div className="hero-trust">
              <span><CheckIcon size={15} /> No raw IP storage</span>
              <span><CheckIcon size={15} /> Non-blocking redirects</span>
              <span><CheckIcon size={15} /> Open-source stack</span>
            </div>
          </div>

          <div className="telemetry-card animate-fade-up delay-1" aria-label="Analytics preview card">
            <div className="telemetry-card-top">
              <div className="telemetry-url-pill">
                <LinkIcon size={14} />
                <span>
                  <span className="telemetry-url-domain">nano.url/</span>launch
                </span>
              </div>
              <span className="badge badge-live">
                <span className="pulse-dot" />
                Sample preview
              </span>
            </div>

            <div className="telemetry-body">
              <div className="telemetry-metrics">
                <div className="telemetry-metric">
                  <div className="telemetry-metric-label">Clicks</div>
                  <div className="telemetry-metric-val">1,482</div>
                </div>
                <div className="telemetry-metric">
                  <div className="telemetry-metric-label">Unique</div>
                  <div className="telemetry-metric-val">964</div>
                </div>
                <div className="telemetry-metric">
                  <div className="telemetry-metric-label">Top Ref</div>
                  <div className="telemetry-metric-val" style={{ fontSize: '1.05rem', paddingTop: 6 }}>
                    github.com
                  </div>
                </div>
              </div>

              <div className="telemetry-chart-box">
                <div className="telemetry-chart-header">
                  <span>Click velocity</span>
                  <span className="mono" style={{ color: 'var(--emerald)' }}>Last 12 days</span>
                </div>
                <HeroSparkline />
              </div>

              <div className="telemetry-chips">
                <span className="telemetry-chip">Desktop <strong>64%</strong></span>
                <span className="telemetry-chip">Mobile <strong>31%</strong></span>
                <span className="telemetry-chip">Chrome <strong>58%</strong></span>
                <span className="telemetry-chip">Direct <strong>29%</strong></span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="landing-section">
        <div className="section-header">
          <p className="section-kicker">Core Capabilities</p>
          <h2 className="section-title">Everything you need to ship and measure short links.</h2>
          <p className="section-desc">
            No bloated marketing suites or sluggish redirects. Nano URL focuses on clean link
            management, hardened API infrastructure, and readable telemetry.
          </p>
        </div>

        <div className="bento-grid">
          <article className="bento-card bento-wide">
            <div className="bento-icon"><ZapIcon /></div>
            <h3>Instant, non-blocking redirects</h3>
            <p>
              Clicks increment atomically while detailed analytics events record asynchronously in
              the background. Your visitors reach their destination immediately with no-store
              headers so every click is counted accurately.
            </p>
          </article>

          <article className="bento-card bento-narrow">
            <div className="bento-icon"><ShieldIcon /></div>
            <h3>Hardened by default</h3>
            <p>
              Built with bcrypt password hashing, JWT authentication, Helmet security headers,
              strict URL &amp; redirect-loop validation, CORS controls, and endpoint-specific rate
              limiting.
            </p>
          </article>

          <article className="bento-card bento-half">
            <div className="bento-icon"><ChartIcon /></div>
            <h3>Full-spectrum click analytics</h3>
            <p>
              Monitor total clicks, daily unique visitors, referrers, device types, browsers,
              operating systems, and region headers across 7, 30, or 90-day windows — both globally
              and per individual link.
            </p>
          </article>

          <article className="bento-card bento-half">
            <div className="bento-icon"><LayersIcon /></div>
            <h3>Focused link workspace</h3>
            <p>
              Search by URL or short code, sort by newest or top-performing, copy in one click,
              inspect any link in a slide-over analytics drawer, and delete links cleanly with
              cascading analytics cleanup.
            </p>
          </article>
        </div>
      </section>

      <section id="analytics" className="showcase-band">
        <div className="showcase-inner">
          <div>
            <p className="section-kicker">Telemetry Engine</p>
            <h2 className="section-title">Know where traffic comes from without invading privacy.</h2>
            <p className="section-desc">
              Every redirect parses standard request metadata into clean, aggregated insights.
              Daily unique visitor counts use a salted one-way SHA-256 hash — never raw IP
              addresses stored in the database.
            </p>

            <div className="showcase-points">
              <div className="showcase-point">
                <CheckIcon size={17} />
                <span>Continuous daily timeseries comparing total clicks and unique visitors.</span>
              </div>
              <div className="showcase-point">
                <CheckIcon size={17} />
                <span>Referrer hostname extraction with clean Direct traffic attribution.</span>
              </div>
              <div className="showcase-point">
                <GlobeIcon size={17} />
                <span>Automatic geo country detection from Cloudflare, Vercel, or CloudFront headers.</span>
              </div>
            </div>
          </div>

          <div className="showcase-panel" aria-label="Sample telemetry breakdowns">
            <div className="showcase-mini">
              <div className="showcase-mini-title">Top Referrers</div>
              {[
                { name: 'github.com', pct: 68 },
                { name: 'Direct', pct: 46 },
                { name: 'x.com', pct: 28 },
                { name: 'linkedin.com', pct: 19 }
              ].map((row) => (
                <div key={row.name} className="dark-bar-row">
                  <div className="dark-bar-meta">
                    <span>{row.name}</span>
                    <span>{row.pct}%</span>
                  </div>
                  <div className="dark-bar-track">
                    <div className="dark-bar-fill" style={{ width: `${row.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="showcase-mini">
              <div className="showcase-mini-title">Devices</div>
              {[
                { name: 'Desktop', pct: 64, color: '#E8491D' },
                { name: 'Mobile', pct: 31, color: '#f59e0b' },
                { name: 'Tablet', pct: 5, color: '#22c55e' }
              ].map((row) => (
                <div key={row.name} className="dark-bar-row">
                  <div className="dark-bar-meta">
                    <span>{row.name}</span>
                    <span>{row.pct}%</span>
                  </div>
                  <div className="dark-bar-track">
                    <div
                      className="dark-bar-fill"
                      style={{ width: `${row.pct}%`, background: row.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="landing-section">
        <div className="section-header">
          <p className="section-kicker">Workflow</p>
          <h2 className="section-title">Three steps from long URL to live insight.</h2>
        </div>

        <div className="steps-grid">
          <div className="step-card">
            <div className="step-num">01 / PASTE</div>
            <h3>Shorten any web link</h3>
            <p>
              Drop in an HTTP or HTTPS URL from your dashboard. Duplicates for your account return
              your existing short link automatically.
            </p>
          </div>
          <div className="step-card">
            <div className="step-num">02 / SHARE</div>
            <h3>Copy and distribute</h3>
            <p>
              Grab your compact short code with one click and share it across docs, social posts,
              campaigns, or messages.
            </p>
          </div>
          <div className="step-card">
            <div className="step-num">03 / MEASURE</div>
            <h3>Read the telemetry</h3>
            <p>
              Open the Analytics tab or click the chart icon on any link to see real-time clicks,
              referrers, devices, browsers, and countries.
            </p>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="cta-card">
          <h2>Ready to clean up your links?</h2>
          <p>
            Create an account in seconds and start shortening links with built-in click analytics.
          </p>
          {user ? (
            <Link to="/dashboard" className="btn btn-primary btn-lg">
              Go to Dashboard
              <ArrowRightIcon size={17} />
            </Link>
          ) : (
            <Link to="/register" className="btn btn-primary btn-lg">
              Start with Nano URL
              <ArrowRightIcon size={17} />
            </Link>
          )}
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div>
            <strong>Nano URL</strong> — Built by Hazem Ahmed · MIT License
          </div>
          <div className="landing-footer-links">
            {user ? (
              <>
                <Link to="/dashboard">Dashboard</Link>
                <Link to="/analytics">Analytics</Link>
              </>
            ) : (
              <>
                <Link to="/login">Sign in</Link>
                <Link to="/register">Register</Link>
              </>
            )}
            <a href="https://github.com/hazem-ta/nano-url" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
