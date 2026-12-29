# AGENTS.md — Nano URL Working Memory & Architecture Guide

> Persistent reference for AI agents working on this repository. Keep this file up to date whenever architecture, status, deployment config, or priorities change. Do not dump internal engineering state into `README.md`.

## 1. Project Overview & Current Status
**Nano URL** is a multi-user full-stack URL shortener with privacy-first click analytics, an editorial landing page, and production-ready deployment configs.

- **Current milestone:** Security-hardened & audited full-stack platform — Landing page, redesigned UI/UX, full click analytics engine (shared service, bot filtering, `HEAD` support, 180-day TTL), React Router v7, GitHub Actions CI, and deployment configs.
- **Deployment status:** Live in production.
  - Frontend (Vercel): `https://nano-url-iota.vercel.app` (`client/vercel.json`)
  - Backend (Railway): `https://nano-url-api-production.up.railway.app` (`/health` verified)
  - Database (MongoDB Atlas): `nano-url` database with least-privilege `readWrite` user
- **Last verified:** Automated backend suite (`npm --prefix server test`), frontend production build (`npm --prefix client run build`), production dependency audits, and live browser preview.

## 2. Repository Map

```text
nano-url/
├── AGENTS.md                 # Agent working memory, invariants, backlog (this file)
├── README.md                 # Concise human-facing documentation
├── docs/
│   └── landing-preview.png   # Live landing page screenshot used in README.md
├── render.yaml               # Render Web Service blueprint (rootDir: server)
├── package.json              # Root scripts (dev, build, test, install:all)
├── package-lock.json         # Root lockfile
├── .github/workflows/ci.yml  # GitHub Actions CI (Node 20: install, test, build)
├── LICENSE
├── .agents/                  # Installed agent skills (frontend-design, vercel-react-best-practices)
├── skills-lock.json
├── server/                   # Express + Mongoose API (CommonJS)
│   ├── index.js              # Entrypoint: validateEnv -> createApp -> connectDB -> listen + graceful shutdown
│   ├── app.js                # Express app factory createApp(config) (importable by tests)
│   ├── .env.example
│   ├── config/
│   │   ├── env.js            # Env parsing, CORS allowlist, SHORT_BASE_URL, trustGeoHeaders, validation
│   │   └── db.js             # MongoDB connect/close/health helpers + listeners
│   ├── middleware/
│   │   ├── auth.js           # JWT HS256 verification via x-auth-token using app jwtSecret + DB lookup
│   │   ├── validate.js       # express-validator error formatter
│   │   ├── rateLimiters.js   # apiLimiter (300/15m), createUrlLimiter (30/15m), authLimiter (10/15m), redirectLimiter (120/1m)
│   │   └── errorHandler.js   # requestLogger, notFoundHandler, errorHandler (CORS/JSON/CastError)
│   ├── models/
│   │   ├── User.js           # username, email, password (select: false, bcryptjs pre-save)
│   │   ├── Url.js            # originalUrl, shortCode (nanoid 6), user, clicks, lastClickedAt
│   │   └── ClickEvent.js     # url, user, timestamp (180d TTL), visitorHash, device, browser, os, referrer, country
│   ├── services/
│   │   └── analyticsService.js # Shared $facet MongoDB aggregation pipeline for overview & per-link analytics
│   ├── routes/
│   │   ├── auth.js           # POST /register, POST /login, GET /me (HS256 JWT)
│   │   ├── urls.js           # POST / (normalized + deduped), GET / (search/sort/paginate/summary), GET /:id/analytics, DELETE /:id
│   │   └── analytics.js      # GET /overview (range=7d|30d|90d)
│   ├── utils/
│   │   ├── urlValidation.js  # isValidUrl (http/https, no creds, blocks private/loopback/metadata IPs & loops), normalizeUrl, escapeRegex
│   │   └── analytics.js      # UA/referrer/country parsers, req.ip-only SHA-256 visitorHash, date bucket helpers
│   └── test/
│       └── server.test.js    # node:test suite (schemas, TTL, security utils, middlewares, live HTTP app tests)
└── client/                   # React 18 + Vite 5 + React Router 7 SPA
    ├── index.html            # Fonts (Bricolage Grotesque, Plus Jakarta Sans, JetBrains Mono) + SVG favicon
    ├── vercel.json           # SPA rewrite + CSP, HSTS, Permissions-Policy, X-Frame-Options, nosniff
    ├── vite.config.js        # Dev server (:5173) + /api proxy to :5000
    ├── .env.example          # VITE_API_URL + optional VITE_SHORT_BASE_URL
    └── src/
        ├── main.jsx          # Mounts Router + AuthProvider + ToastProvider + modular CSS
        ├── App.jsx           # Routes (/, /login, /register, /dashboard, /analytics) + lazy workspace pages
        ├── lib/api.js        # API_URL, SHORT_BASE_URL, formatting & response parsing helpers
        ├── context/AuthContext.jsx
        ├── styles/           # tokens.css, global.css, landing.css, auth.css, app.css
        ├── components/       # Icons, Toast, ConfirmModal, Navbar (w/ mobile menu), AppShell, StatCard, ClicksChart, BreakdownList, LinkAnalyticsDrawer
        └── pages/            # Landing, Login, Register, Dashboard, Analytics
```

## 3. Architecture & Key Invariants
1. **Route Precedence in `server/app.js`:** `/health` and `/api/health` MUST be mounted before `apiLimiter`; `/api/auth`, `/api/urls`, and `/api/analytics` MUST be mounted before `HEAD /:shortCode` and `GET /:shortCode`.
2. **Non-blocking & Bot-Filtered Redirects:** `HEAD /:shortCode` returns redirect headers with no click recording. `GET /:shortCode` skips click/event writes when `device === 'bot'`; for human visits it atomically increments `ShortUrl.clicks` and sets `lastClickedAt`, fires `ClickEvent.create(...)` asynchronously (with `.catch()`), sets `Cache-Control: no-store`, and redirects immediately.
3. **Ignored Root Assets:** `favicon.ico`, `robots.txt`, and `sitemap.xml` return `404` immediately before hitting MongoDB.
4. **Privacy-First & Spoof-Resistant Tracking:** Daily unique visitor counts hash `req.ip | userAgent | UTC-day | secret` via SHA-256 (truncated to 24 hex chars). Raw `x-forwarded-for` is never parsed directly; proxy geo headers are only read when `trustGeoHeaders` is true. Raw IPs are never persisted.
5. **ClickEvent Retention:** `ClickEvent` has a 180-day TTL index on `timestamp` to protect Atlas Free Tier storage while preserving lifetime `ShortUrl.clicks`.
6. **JWT Secret & Algorithm Pinning:** Auth middleware and routes read `req.app.get('jwtSecret') || process.env.JWT_SECRET` and strictly enforce `HS256`.
7. **URL Hardening & Deduplication:** `isValidUrl` rejects non-HTTP(S) schemes, embedded `user:pass@` credentials, loopback/RFC1918/metadata IPs, and redirect loops against both `req.get('host')` and `SHORT_BASE_URL`. `normalizeUrl` lowercases scheme/hostname before deduplicating.
8. **Mongoose 8 Async Hooks:** Never pass or call `next` in `async` `pre('save')` hooks.
9. **ESM `nanoid` v5 in CommonJS Server:** Always load `nanoid` using the cached dynamic `import('nanoid')` promise inside `server/models/Url.js`.
10. **Aggregation ObjectId Casting:** Always cast string `req.user` to `new mongoose.Types.ObjectId(req.user)` inside `$match` stages of `.aggregate()`.
11. **Cascade Delete:** `DELETE /api/urls/:id` deletes both the `ShortUrl` document and matching `ClickEvent` documents in parallel.
12. **Design System:** Editorial Swiss-Utilitarian aesthetic (`#F7F6F2` paper canvas, `#121311` ink, `#E8491D` vermilion accent). Fonts: `Bricolage Grotesque` (display), `Plus Jakarta Sans` (body), `JetBrains Mono` (code/URLs/tabular stats). Avoid adding heavy UI/chart dependencies unnecessarily.

## 4. Deployment Checklist
- **MongoDB Atlas:**
  - Create cluster and least-privilege DB user (`readWrite` on `nano-url`).
  - Allowlist host IP (or `0.0.0.0/0` for dynamic-IP PaaS like Render/Railway).
  - Include `/nano-url` database path in `MONGO_URI`.
- **Backend (`server/` on Render via `render.yaml` or Railway):**
  - Required env vars: `NODE_ENV=production`, `TRUST_PROXY=true`, `MONGO_URI`, `JWT_SECRET` (32+ chars), `CLIENT_URL` (comma-separated frontend origin(s)).
  - Optional env var: `SHORT_BASE_URL` (custom short domain mapped to the API service, also prevents redirect loops).
  - Health check: `/health` (returns 200 when DB connected, 503 when degraded).
  - *Note on Render free tier:* Cold starts (~30–50s) affect redirect latency after idle; prefer Railway or an always-on tier for public production use.
- **Frontend (`client/` on Vercel):**
  - Root directory: `client`.
  - Required env var: `VITE_API_URL` (deployed API origin, no trailing slash).
  - Optional env var: `VITE_SHORT_BASE_URL` (custom short domain mapped to the API service).

## 5. Development & Verification Commands
- Install all dependencies: `npm run install:all`
- Run dev (server + client): `npm run dev`
- Run backend tests: `npm test` (or `npm --prefix server test`)
- Build frontend: `npm run build` (or `npm --prefix client run build`)
- Local env note: `client/.env` (gitignored) sets `VITE_API_URL=http://localhost:5000` during local dev.

## 6. Next Priorities / Backlog
Only add new feature code when requested. Suggested order:
1. Evaluate upgrading `mongoose@8` -> `mongoose@9` when ready for a major DB driver migration (fixes remaining transitive `mongodb` advisories in `npm audit`).
2. Optional custom short domain connected to API + `SHORT_BASE_URL` / `VITE_SHORT_BASE_URL`.
3. Password reset, email verification, and account management flows (consider migrating auth to `HttpOnly` cookies if sharing parent domain).
4. Error tracking (Sentry) and phishing/safe-browsing domain blocklist if opened publicly.
5. Product features (when requested): custom aliases, QR codes, URL expiration, URL edit, bulk creation.

## 7. Session Update Protocol
When making structural changes, adding features, or completing deployment milestones:
- Update Section 1 (Status), Section 2 (Repo Map), and Section 6 (Backlog) concisely.
- Remove obsolete entries instead of appending long changelogs.
