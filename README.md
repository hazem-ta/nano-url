# Nano URL

A full-stack link management application built with React, Express, and MongoDB. Users can create accounts, shorten links, track clicks, and manage their URLs from a responsive dashboard.

![Nano URL Dashboard](assets/nano-url.png)

## Features

- JWT-based registration and login with hashed passwords
- Authenticated URL creation, listing, and deletion
- Short-code redirects with click tracking
- Paginated dashboard and one-click copying
- Input validation, rate limiting, security headers, and graceful shutdown
- Responsive React interface

## Architecture

```text
React + Vite client
        |
        | JSON / JWT
        v
Express REST API
        |
        v
MongoDB + Mongoose
```

| Layer | Technology |
| --- | --- |
| Client | React 18, Vite, React Router |
| API | Node.js, Express |
| Data | MongoDB, Mongoose |
| Security | JWT, bcrypt, Helmet, rate limiting, validation |
| IDs | nanoid short codes |

## Run locally

### 1. Clone and install

```bash
git clone https://github.com/hazem-ta/nano-url.git
cd nano-url
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Configure the applications

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. `server/.env` and `client/.env` are never committed.

Server configuration:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/nano-url?retryWrites=true&w=majority&appName=nano-url
JWT_SECRET=replace-with-a-long-random-value
CLIENT_URL=http://localhost:5173
```
*(Local MongoDB `mongodb://localhost:27017/nano-url` can be used as an optional fallback).*

Client configuration:

```env
VITE_API_URL=http://localhost:5000
```

### 3. Start development

Client runs at `http://localhost:5173`, API runs at `http://localhost:5000`. Start MongoDB (or use Atlas), then run both applications from the repository root:

```bash
npm run dev
```

## API

| Method | Endpoint | Authentication | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Create an account |
| `POST` | `/api/auth/login` | No | Sign in |
| `GET` | `/api/auth/me` | Yes | Return the current user |
| `POST` | `/api/urls` | Yes | Create a short URL |
| `GET` | `/api/urls?page=1&limit=10` | Yes | List the user's URLs |
| `DELETE` | `/api/urls/:id` | Yes | Delete a URL |
| `GET` | `/:shortCode` | No | Track a click and redirect |
| `GET` | `/health` | No | Return API and database status |

Authenticated requests send the JWT in the `x-auth-token` header.

## Project structure

```text
nano-url/
|-- client/                 # React application
|   |-- src/
|   |   |-- context/        # Authentication state and API client
|   |   `-- pages/          # Login, registration, and dashboard
|   `-- vercel.json           # Vercel SPA routing configuration
|-- server/                 # Express API
|   |-- middleware/         # JWT authentication & validation
|   |-- models/             # User and URL schemas
|   `-- routes/             # Authentication and URL routes
|-- render.yaml             # Render deployment blueprint
`-- package.json            # Combined development command
```

## Deployment

1. **MongoDB Atlas setup**:
   - Create a dedicated least-privilege database user with `readWrite` permissions scoped to the `nano-url` database.
   - Configure Network Access allowlist (specific dev/host IPs, or `0.0.0.0/0` for dynamic-IP PaaS hosts like Render/Railway).
   - Ensure the database name (`/nano-url`) is included in `MONGO_URI` (e.g., `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/nano-url?retryWrites=true&w=majority&appName=nano-url`). Local MongoDB remains available as an optional fallback.

2. **API (`server/`)**:
   - Deploy to **Render** using the included `render.yaml` Blueprint (or configure a Web Service with root directory `server`, build command `npm install`, start command `npm start`, and health check path `/health`) or deploy to **Railway**.
   - Set environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL` (the deployed frontend origin; comma-separated origins supported).

3. **Client (`client/`)**:
   - Deploy to **Vercel** with root directory set to `client` (SPA rewrites are configured in `client/vercel.json`).
   - Set environment variable `VITE_API_URL` to the deployed API origin.

## Roadmap

- Automated API and UI tests
- Custom aliases and expiration dates
- Richer analytics and QR codes
- Password reset and account management

## License

[MIT](LICENSE)

## Author

[Hazem Ahmed](https://github.com/hazem-ta)
