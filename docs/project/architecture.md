# Architecture

- **Last Updated:** `2026-12-27`

## Tech Stack
- **Frontend:** Angular 22 (Standalone Components + Signals, `OnPush`), TypeScript 6, i18n em runtime (`PT`, `FR`, `EN` com detecção automática pelo navegador e fallback `en`), tema adaptativo (`system`/`dark`/`light`), renderizador puro de Markdown sanitizado contra XSS, estados explícitos `loading`/`error` e feature `/admin` *lazy-loaded*.
- **Backend API (`api/`):** Node.js 22 + TypeScript + **Fastify** (timeouts explícitos + redaction de headers sensíveis) + **Zod** + **`node:sqlite`** (`DatabaseSync` em WAL mode com migrações via `PRAGMA user_version`, 100% open-source gratuito, sem compilação nativa).
- **Infraestrutura (VPS):** Docker Compose endurecido (`read_only`, `tmpfs` limitado, `no-new-privileges`, `cap_drop: ALL`, `mem_limit`, `pids_limit`) com rede `internal` isolada (`app` `nginx-unprivileged` na porta `8080` + `api` Fastify/SQLite com volume `api_data` e `.api.env` isolado + `caddy` reverse proxy HTTPS automático com CSP estrita roteando `/api/*` → `api:3000`, `/robots.txt`/`/sitemap.xml`/`@social_bots` → `/api/seo/*`, `analytics.<APP_DOMAIN>` via rede externa `web_proxy` → `umami:3000` e `/*` → `app:8080`) + backup diário WAL-safe do SQLite (`deploy/backup-sqlite.sh`).
- **Testing Stack:** `node:test` + `fastify.inject()` (API modularizada por domínio), Vitest 5 (`@angular/build:unit-test` + `jsdom`, Frontend) e `node --test` para contratos de deploy/segurança.

## High-Level Structure
- **Presentation Layer (`src/app/features/`, `src/app/shared/`):** componentes Angular minimalistas (`OnPush`) desacoplados da fonte de dados (`posts`, `projects`, `about`, `not-found`), header com seletor de tema *icon-only*, seletor de idioma (`PT`/`FR`/`EN`) e atalho `Admin` condicional à sessão autenticada; `/admin` *lazy-loaded* modularizado em 6 componentes filhos; loader condicional de analytics Umami em `App`.
- **Domain / Contracts (`src/app/core/models/`, `src/app/core/ports/`):** interfaces `ContentProvider`, `ProjectProvider`, `ProfileConfig`, `PostRecord`, `AdminPostRecord`, `ProjectRecord`, `AdminProjectRecord` e `SupportedLocale`.
- **Infrastructure / Adapters (`src/app/core/adapters/`, `src/app/core/services/`):**
  - `ApiContentProvider` e `ApiProjectProvider` consumindo `/api/posts` e `/api/projects` (propagando erros reais e convertendo apenas `404` em `null`).
  - `RuntimeConfigService` carregando o perfil (e config opcional Umami) de `GET /api/profile` com sanitização HTTPS de `avatarUrl`.
  - `AuthService`, `AdminApiService` e `authGuard` integrados a `/api/auth/*` (incluindo fluxo 2FA com `challengeToken`) e `/api/admin/*`.
- **CMS API (`api/src/`):**
  - `config.ts`, `app.ts`, `server.ts`, `routes/` (`public`, `seo`, `auth`, `admin`), `schemas/cms.schemas.ts`, `seo/` (`origin.util.ts`, `meta-builder.ts`) e `auth/` (`password`, `origin`, `session`, `totp`).
  - Autenticação single-user via `scrypt` assíncrono (`timingSafeEqual`) + sessão HMAC-SHA256 em cookie `HttpOnly; SameSite=Strict` com revogação server-side (`jti`) + `createRequireSameOrigin` (`protocol + host` + `Sec-Fetch-Site`/`Referer` em prod) + rate limit (`/api/health` isento) + **2FA TOTP (RFC 6238)** opcional em `node:crypto`.
  - Repositórios SQLite (`posts`, `projects`, `profile`, `revoked_sessions`) com migrações automáticas idempotentes, projeções leves para sitemap e paginação opcional (`limit`/`offset`).

## Quality & Testability Principles
- Toda lógica crítica (hash `scrypt`, sessão, TOTP RFC 6238, validação Zod, helpers SEO `origin.util`/`meta-builder`, sanitização XSS de Markdown e URLs) fica isolada em módulos puros para **AI-TDD** rápido e determinístico.
- A API usa factory `buildApp(config)` permitindo testes de integração reais com SQLite `:memory:` e arquivos temporários via `fastify.inject()`.

## Architectural Decisions (ADRs)
Consulte [docs/adr/](../adr/README.md) para decisões estruturais registradas (`ADR-0001` a `ADR-0005`).
