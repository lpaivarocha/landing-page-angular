# Codebase Map

> **Regra de Economia de Tokens:** mantenha este arquivo abaixo de **150 linhas**. Atualize apenas quando a estrutura principal, entrypoints ou comandos mudarem.

- **Last Updated:** `2026-12-22`
- **Stack:** Angular 22 (Standalone + Signals) + Node.js 22 / TypeScript / Fastify / `node:sqlite` + Vitest 5 + Docker + Caddy (VPS)

## Directory Layout
```text
landing-page-angular/
├── .github/workflows/          # CI: valida prefixo de branch de PR + CI/CD deploy na VPS (app + api)
├── .githooks/                  # Hooks locais bloqueando commit/push direto na main
├── api/                        # Backend CMS: Fastify + Zod + node:sqlite + auth HttpOnly + Dockerfile
│   ├── src/                    # config.ts, app.ts, server.ts, auth/, db/, routes/, schemas/, scripts/
│   └── test/                   # auth.test.ts, posts.test.ts, projects.test.ts, profile.test.ts, seo.test.ts, database.test.ts, totp.test.ts + helpers.ts
├── deploy/                     # Stack VPS: docker-compose.yml (app+api+caddy), Caddyfile, .env.example, vps-bootstrap.sh
├── docker/                     # nginx.conf (container frontend unprivileged na porta 8080)
├── docs/
│   ├── project/                # overview.md, architecture.md, codebase-map.md
│   ├── adr/                    # ADR-0001..0005 (runtime config [superseded], i18n, VPS deploy, CMS API, security/2FA)
│   ├── deploy-vps.md           # Guia passo a passo de bootstrap da VPS e GitHub Environment
│   └── security.md             # Mapa completo de segurança (GitHub Settings, CI/CD, VPS, Caddy e API)
├── public/                     # Assets públicos
├── scripts/                    # deploy-config.spec.mjs (testes de contrato de deploy/segurança)
├── src/
│   ├── styles.css              # Design system minimalista dark/light (system default) + Markdown + Admin UI
│   └── app/
│       ├── core/               # models/, ports/, i18n/, utils/ (markdown), guards/, services/, adapters/
│       ├── shared/components/  # header/ (nav + Admin condicional, tema icon-only, seletor globo PT/FR/EN)
│       └── features/           # posts/, projects/, about/, admin/ (lazy-loaded), not-found/
├── proxy.conf.json             # Proxy local Angular (/api/* -> http://localhost:3000)
└── Dockerfile                  # Multi-stage Node 22 -> Nginx Alpine
```

## Key Entrypoints
- `src/main.ts` — bootstrap Angular.
- `src/app/app.config.ts` — DI raiz (`provideRouter`, `provideHttpClient`, `CONTENT_PROVIDER`, `PROJECT_PROVIDER`, `provideAppInitializer`).
- `src/app/app.routes.ts` — rotas (`/`, `/posts/:slug`, `/projects`, `/projects/:slug`, `/about`, `/admin` lazy-loaded, `**`).
- `api/src/server.ts` & `api/src/app.ts` — entrypoint e factory `buildApp()` da API Fastify + SQLite.

## Core Modules
| Module / Path | Responsibility | Key Files |
| :--- | :--- | :--- |
| `api/src/` | API CMS + SEO (posts/projetos Markdown, perfil, robots/sitemap/OG meta, auth `scrypt` async + `jti` + Origin + rate limit + 2FA TOTP) | `app.ts`, `db/database.ts`, `db/projects.repository.ts`, `auth/session.ts`, `auth/totp.ts`, `routes/seo.routes.ts` |
| `src/app/core/services/` | i18n (`PT`/`FR`/`EN`, fallback `en`), tema (`system`/`dark`/`light`), perfil (`/api/profile`), auth (`/api/auth/*`) e admin API | `i18n.service.ts`, `theme.service.ts`, `runtime-config.service.ts`, `auth.service.ts`, `admin-api.service.ts` |
| `src/app/core/adapters/` | `ApiContentProvider` (`/api/posts`) e `ApiProjectProvider` (`/api/projects`) | `api-content.provider.ts`, `api-project.provider.ts` |
| `src/app/core/utils/` | Renderizador puro de Markdown seguro contra XSS (incl. imagens HTTPS `<figure>`) | `markdown.util.ts` |
| `src/app/features/posts/` | Listagem desc + detalhe renderizando Markdown seguro | `post-list.ts`, `post-detail.ts` |
| `src/app/features/projects/` | Vitrine `/projects` + Case Study `/projects/:slug` (highlights, GitHub CTA, Markdown) | `project-list.ts`, `project-detail.ts` |
| `src/app/features/admin/` | Login e Dashboard modular (`OnPush`: posts, projetos, perfil) | `admin.routes.ts`, `admin-dashboard/`, `admin-post-*/`, `admin-project-*/`, `admin-profile-form/` |

## Fast Commands (Token-Friendly)
*(No Windows PowerShell, usar `npm.cmd` / `npx.cmd` devido à ExecutionPolicy de `.ps1`.)*
- **Dev Frontend:** `npm.cmd start` (`http://localhost:4200`, proxy `/api` → `:3000`)
- **Dev API:** `npm.cmd --prefix api run dev` (`http://localhost:3000`)
- **Hash Admin Password:** `npm.cmd --prefix api run hash-password`
- **Generate Admin 2FA (TOTP):** `npm.cmd --prefix api run generate-totp`
- **API Tests & Build:** `npm.cmd --prefix api test` e `npm.cmd --prefix api run build`
- **Angular Tests & Build:** `npm.cmd test -- --watch=false` e `npm.cmd run build`
- **Contract Tests:** `node --test scripts/deploy-config.spec.mjs`

## Known Hotspots / Gotchas
- **Privacidade:** nunca commitar `.env`, `*.sqlite` nem dados pessoais reais.
- **Idioma padrão:** detectado pelo navegador (`PT`/`FR`/`EN`), com fallback `en` (`DEFAULT_LOCALE`).
- **Git Hooks:** em novos clones, rodar `git config core.hooksPath .githooks`.
- **Line Endings:** `.gitattributes` força `LF` em `.githooks/*` e `*.sh`.
