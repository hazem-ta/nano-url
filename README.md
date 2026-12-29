# Nano URL

A full-stack URL shortener with privacy-first click analytics, built with React, Express, and MongoDB.

- **Live App:** [nano-url-iota.vercel.app](https://nano-url-iota.vercel.app)
- **API Status:** [Health Check](https://nano-url-api-production.up.railway.app/health)

[![Nano URL Landing Page](docs/landing-preview.png)](https://nano-url-iota.vercel.app)

## Highlights

- **Landing page & workspace** — Editorial landing page, responsive link dashboard, search, sorting, pagination, one-click copy, and slide-over analytics drawer.
- **Click analytics** — Continuous daily clicks & unique visitors chart, plus referrer, device, browser, OS, and country breakdowns across `7d`, `30d`, and `90d` windows (global and per link).
- **Privacy-first tracking** — Unique visitors use a salted daily SHA-256 hash; raw IP addresses are never stored.
- **Hardened backend** — JWT auth, bcrypt hashing, Helmet headers, CORS allowlist, endpoint-specific rate limiting, strict URL/anti-loop validation, non-blocking redirect logging, and graceful shutdown.

## Stack

| Layer | Technology |
| --- | --- |
| Client | React 18, Vite 5, React Router 7 |
| API | Node.js (>=18), Express 4 |
| Database | MongoDB, Mongoose 8 |
| Security | JWT, bcryptjs, Helmet, express-rate-limit, express-validator |
| IDs | nanoid |

## Local Development

```bash
git clone https://github.com/hazem-ta/nano-url.git
cd nano-url
npm run install:all
```

Create local environment files from the examples (never commit `.env`):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Start both the API (`http://localhost:5000`) and client (`http://localhost:5173`):

```bash
npm run dev
```

Useful scripts:

```bash
npm test      # Run backend test suite
npm run build # Build production frontend bundle
```

## API Overview

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Create an account |
| `POST` | `/api/auth/login` | No | Sign in and receive JWT |
| `GET` | `/api/auth/me` | Yes | Get current user |
| `POST` | `/api/urls` | Yes | Create (or reuse) a short URL |
| `GET` | `/api/urls` | Yes | List links (`page`, `limit`, `search`, `sort`) + summary |
| `GET` | `/api/urls/:id/analytics` | Yes | Per-link analytics (`range=7d\|30d\|90d`) |
| `DELETE` | `/api/urls/:id` | Yes | Delete link and its click events |
| `GET` | `/api/analytics/overview` | Yes | Workspace-wide analytics (`range=7d\|30d\|90d`) |
| `GET` | `/:shortCode` | No | Record click asynchronously and redirect |
| `GET` | `/health` | No | API and MongoDB health status |

Authenticated endpoints expect the JWT in the `x-auth-token` header.

## Deployment

1. **Database (MongoDB Atlas)**
   - Create a database user with `readWrite` access to `nano-url` and allowlist your API host IP (or `0.0.0.0/0` for dynamic-IP hosts).
2. **Backend (`server/` on Render or Railway)**
   - Use the included `render.yaml` blueprint (root directory `server`, health check `/health`).
   - Set `NODE_ENV=production`, `TRUST_PROXY=true`, `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL`.
3. **Frontend (`client/` on Vercel)**
   - Set root directory to `client` (`client/vercel.json` handles SPA rewrites and security headers).
   - Set `VITE_API_URL` to your deployed API origin.
   - Optionally set `VITE_SHORT_BASE_URL` if you connect a custom short domain to your API.

## License

[MIT](LICENSE) — Built by [Hazem Ahmed](https://github.com/hazem-ta)
