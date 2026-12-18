# Architecture

- **Last Updated:** `2026-12-18`

## Tech Stack
- **Frontend:** Angular 22 (Standalone Components + Signals), TypeScript 6, i18n em runtime (`PT`, `FR`, `EN` com detecção automática pelo navegador e fallback `en`), tema adaptativo (`system`/`dark`/`light`), renderizador puro de Markdown sanitizado contra XSS e feature `/admin` *lazy-loaded*.
- **Backend API (`api/`):** Node.js 22 + TypeScript + **Fastify** + **Zod** + **`node:sqlite`** (`DatabaseSync` em WAL mode com migrações via `PRAGMA user_version`, 100% open-source gratuito, sem compilação nativa).
- **Infraestrutura (VPS):** Docker Compose com rede `internal` isolada (`app` `nginx-unprivileged` na porta `8080` + `api` Fastify/SQLite com volume `api_data` e `.api.env` isolado + `caddy` reverse proxy HTTPS automático com CSP estrita roteando `/api/*` → `api:3000` e `/*` → `app:8080`).
- **Testing Stack:** `node:test` + `fastify.inject()` (API modularizada por domínio), Vitest 5 (`@angular/build:unit-test` + `jsdom`, Frontend) e `node --test` para contratos de deploy/segurança.

## High-Level Structure
- **Presentation Layer (`src/app/features/`, `src/app/shared/`):** componentes Angular minimalistas desacoplados da fonte de dados, header com seletor de tema *icon-only*, seletor de idioma (`PT`/`FR`/`EN`) e atalho `Admin` condicional à sessão autenticada; `/admin` *lazy-loaded* modularizado em componentes `OnPush`.
- **Domain / Contracts (`src/app/core/models/`, `src/app/core/ports/`):** interfaces `ContentProvider`, `ProjectProvider`, `ProfileConfig`, `PostRecord`, `AdminPostRecord`, `ProjectRecord`, `AdminProjectRecord` e `SupportedLocale`.
- **Infrastructure / Adapters (`src/app/core/adapters/`, `src/app/core/services/`):**
  - `ApiContentProvider` consumindo `GET /api/posts` e `GET /api/posts/:slug`.
  - `ApiProjectProvider` consumindo `GET /api/projects` e `GET /api/projects/:slug`.
  - `RuntimeConfigService` carregando o perfil de `GET /api/profile` com fallback seguro.
  - `AuthService`, `AdminApiService` e `authGuard` integrados a `/api/auth/*` (incluindo fluxo 2FA) e `/api/admin/*`.
- **CMS API (`api/src/`):**
  - Autenticação single-user via `scrypt` assíncrono (`timingSafeEqual`) + sessão HMAC-SHA256 em cookie `HttpOnly; SameSite=Strict` com revogação server-side (`jti`) + validação de `Origin` (CSRF) + rate limit + **2FA TOTP (RFC 6238)** opcional em `node:crypto`.
  - Repositórios SQLite (`posts`, `projects`, `profile`, `revoked_sessions`) com migrações automáticas idempotentes no startup.

## Quality & Testability Principles
- Toda lógica crítica de segurança (hash `scrypt`, sessão, TOTP RFC 6238, validação Zod, sanitização XSS de Markdown e URLs) fica isolada em módulos puros para **AI-TDD** rápido e determinístico.
- A API usa factory `buildApp(config)` permitindo testes de integração reais com SQLite `:memory:` via `fastify.inject()`.

## Architectural Decisions (ADRs)
Consulte [docs/adr/](../adr/README.md) para decisões estruturais registradas (`ADR-0001` a `ADR-0005`).
