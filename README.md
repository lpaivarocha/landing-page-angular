# Developer Landing Page (`landing-page-angular`)

[![CI & Deploy to VPS](https://github.com/lpaivarocha/landing-page-angular/actions/workflows/deploy.yml/badge.svg)](https://github.com/lpaivarocha/landing-page-angular/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Minimalist full-stack personal landing page and dev log — self-hosted and 100% open-source, featuring a custom Markdown CMS, protected admin panel, and a strong focus on security, privacy, and performance.

## Architecture & Technical Decisions

- **Frontend:** Angular 22 (Standalone Components + Signals, lazy-loaded `/admin`), 3-language support (`EN`, `FR`, `PT` with browser language detection), adaptive theme (`system` / `dark` / `light`), and a custom Markdown renderer with XSS sanitization.
- **Backend (`api/`):** Node.js 22, TypeScript, Fastify, Zod, and `node:sqlite` (WAL mode + versioned migrations). Authentication uses async `scrypt`, `HttpOnly; SameSite=Strict` cookies with server-side revocation (`jti`), `Origin` validation (CSRF), rate limiting, and optional **TOTP 2FA (RFC 6238)** with zero external dependencies.
- **Infrastructure & CI/CD:** Docker Compose on an isolated internal network (`nginx-unprivileged` + API/SQLite + Caddy with automatic HTTPS), backed by a GitHub Actions pipeline for verification, builds, GHCR publishing, and SSH deployment.
- **Privacy by design:** No personal data, credentials, or `.sqlite` databases are committed to the repository — profile details and posts are managed via `/admin`, and secrets remain isolated in the production environment.

## Running Locally
*(On Windows PowerShell, use `npm.cmd` / `npx.cmd`; on macOS/Linux, use `npm` / `npx`.)*

### 1. Install dependencies
```powershell
npm.cmd install
npm.cmd --prefix api install
```

### 2. Start the API (`http://localhost:3000`)
```powershell
$env:ADMIN_USERNAME = "admin"
$env:ADMIN_PASSWORD_HASH = (npm.cmd --prefix api run --silent hash-password -- "MyLocalPassword123!")
$env:SESSION_SECRET = "local-dev-only-session-secret-32chars"
# Optional — to test TOTP 2FA locally:
# npm.cmd --prefix api run generate-totp
# $env:ADMIN_TOTP_SECRET = "<GENERATED_BASE32_SECRET>"
npm.cmd --prefix api run dev
```

### 3. Start the Frontend (`http://localhost:4200`)
```powershell
npm.cmd start
```
`proxy.conf.json` forwards `/api/*` requests to `http://localhost:3000`. Open `http://localhost:4200/admin` to configure the profile and publish posts.

## Tests & Build
```powershell
# API (domain tests + TypeScript build)
npm.cmd --prefix api test
npm.cmd --prefix api run build

# Angular Frontend (Vitest + production build)
npm.cmd test -- --watch=false
npm.cmd run build

# Deployment & privacy contract tests
node --test scripts/deploy-config.spec.mjs
```

## Documentation & Deploy
- **Architecture:** [docs/project/architecture.md](docs/project/architecture.md)
- **Architecture Decision Records (ADRs):** [docs/adr/](docs/adr/)
- **VPS Deployment Guide (Ubuntu + Docker + Caddy):** [docs/deploy-vps.md](docs/deploy-vps.md)
