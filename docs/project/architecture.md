# Architecture

- **Last Updated:** `2026-12-13`

## Tech Stack
- **Frontend:** Angular 22 (Standalone Components + Signals), TypeScript 6, i18n em runtime (`fr-CA` padrão, `pt-BR`, `en`), renderizador puro de Markdown sanitizado contra XSS, feature `/admin` *lazy-loaded*.
- **Backend API (`api/`):** Node.js 22 + TypeScript + **Fastify** + **Zod** + **`node:sqlite`** (`DatabaseSync`, 100% open-source gratuito, sem compilação nativa).
- **Infraestrutura (VPS):** Docker Compose com rede `internal` isolada (`app` Nginx + `api` Fastify/SQLite com volume `api_data` + `caddy` reverse proxy HTTPS roteando `/api/*` → `api:3000` e `/*` → `app:80`).
- **Testing Stack:** `node:test` + `fastify.inject()` (API), Vitest 5 (`@angular/build:unit-test` + `jsdom`, Frontend) e `node --test` para contratos de deploy/config.

## High-Level Structure
- **Presentation Layer (`src/app/features/`, `src/app/shared/`):** componentes Angular minimalistas dark desacoplados da fonte de dados, incluindo `/admin` *lazy-loaded* fora do menu público.
- **Domain / Contracts (`src/app/core/models/`, `src/app/core/ports/`):** interfaces `ContentProvider`, `ProfileConfig`, `PostRecord`, `AdminPostRecord` e `SupportedLocale`.
- **Infrastructure / Adapters (`src/app/core/adapters/`, `src/app/core/services/`):**
  - `ApiContentProvider` consumindo `GET /api/posts` e `GET /api/posts/:slug`.
  - `RuntimeConfigService` carregando o perfil de `GET /api/profile` com fallback seguro.
  - `AuthService`, `AdminApiService` e `authGuard` integrados a `/api/auth/*` e `/api/admin/*`.
- **CMS API (`api/src/`):**
  - Autenticação de usuário único via `scrypt` (`timingSafeEqual`) + sessão HMAC-SHA256 em cookie `HttpOnly; SameSite=Strict` + rate limit no login.
  - Repositórios SQLite (`posts`, `profile`) com migrações automáticas idempotentes no startup.

## Quality & Testability Principles
- Toda lógica de segurança (hash, sessão, validação Zod, sanitização XSS de Markdown e URLs) fica isolada em módulos puros para **AI-TDD** rápido e determinístico.
- A API usa factory `buildApp(config)` permitindo testes de integração reais com SQLite `:memory:` via `fastify.inject()`.

## Architectural Decisions (ADRs)
Consulte `docs/adr/` para decisões estruturais registradas (`ADR-0001` a `ADR-0004`).
