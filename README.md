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

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`.

Server configuration:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/url-shortener
JWT_SECRET=replace-with-a-long-random-value
CLIENT_URL=http://localhost:5173
```

Client configuration:

```env
VITE_API_URL=http://localhost:5000
```

`JWT_SECRET` is required. Never commit either `.env` file.

### 3. Start development

Start MongoDB, then run both applications from the repository root:

```bash
npm run dev
```

The client runs at `http://localhost:5173` and the API at `http://localhost:5000`.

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
url-shortener/
|-- client/                 # React application
|   `-- src/
|       |-- context/        # Authentication state and API client
|       `-- pages/          # Login, registration, and dashboard
|-- server/                 # Express API
|   |-- middleware/         # JWT authentication
|   |-- models/             # User and URL schemas
|   `-- routes/             # Authentication and URL routes
`-- package.json            # Combined development command
```

## Deployment

Deploy the API to a Node.js host with MongoDB Atlas and the client to a static host such as Vercel. Configure the same environment variables through each provider's secret management interface and set `VITE_API_URL` to the public API origin.

## Roadmap

- Automated API and UI tests
- Custom aliases and expiration dates
- Richer analytics and QR codes
- Password reset and account management

## License

[MIT](LICENSE)

## Author

[Hazem Ahmed](https://github.com/hazem-ta)
