# Codebase Map

> **Regra de Economia de Tokens:** mantenha este arquivo abaixo de **150 linhas**. Atualize apenas quando a estrutura principal, entrypoints ou comandos mudarem.

- **Last Updated:** `2026-12-12`
- **Stack:** Angular 22 (Standalone Components + Signals), TypeScript 6, Vitest 5 (`@angular/build:unit-test`), Docker + Nginx (VPS)

## Directory Layout
```text
leandro-rocha-landing-page/
├── .github/workflows/          # CI: valida prefixo de branch de PR + CI/CD deploy na VPS
├── .githooks/                  # Hooks locais bloqueando commit/push direto na main
├── deploy/                     # Stack VPS: docker-compose.yml, Caddyfile, .env.example, vps-bootstrap.sh
├── docker/                     # nginx.conf e entrypoint.sh (gera /config.json na VPS)
├── docs/
│   ├── project/                # overview.md, architecture.md, codebase-map.md
│   ├── adr/                    # ADR-0001 (runtime config), ADR-0002 (i18n/ContentProvider), ADR-0003 (VPS deploy)
│   └── deploy-vps.md           # Guia passo a passo de bootstrap da VPS e GitHub Environment
├── public/
│   ├── config.example.json     # Placeholder versionado (config.json real ignorado no Git)
│   └── content/posts.json      # Posts v1 nos 3 idiomas (fr-CA, pt-BR, en)
├── scripts/                    # generate-config.mjs + generate-config.spec.mjs + deploy-config.spec.mjs
├── src/
│   ├── styles.css              # Design system minimalista dark
│   └── app/
│       ├── core/               # models/, ports/, i18n/, services/, adapters/
│       ├── shared/components/  # header/ (nav + seletor FR-CA | PT-BR | EN)
│       └── features/           # posts/ (post-list, post-detail), about/, not-found/
├── AGENTS.md                   # Regras locais do projeto
└── Dockerfile                  # Multi-stage Node 22 -> Nginx Alpine + jq
```

## Key Entrypoints
- `src/main.ts` — bootstrap da aplicação Angular.
- `src/app/app.config.ts` — DI raiz (`provideRouter`, `provideHttpClient`, `CONTENT_PROVIDER`, `provideAppInitializer`).
- `src/app/app.routes.ts` — rotas (`/`, `/posts/:slug`, `/about`, `**`).
- `scripts/generate-config.mjs` & `docker/entrypoint.sh` — geração sanitizada de `/config.json` via env `APP_*`.

## Core Modules
| Module / Path | Responsibility | Key Files |
| :--- | :--- | :--- |
| `src/app/core/services/` | i18n reativo (`fr-CA` padrão) e config runtime sanitizada | `i18n.service.ts`, `runtime-config.service.ts` |
| `src/app/core/ports/` | Contrato `ContentProvider` (`CONTENT_PROVIDER`) | `content-provider.port.ts` |
| `src/app/core/adapters/` | Implementação v1 estática via `/content/posts.json` | `static-json-content.provider.ts` |
| `src/app/features/posts/` | Listagem ordenada desc + leitura por slug + fallback | `post-list.ts`, `post-detail.ts` |
| `src/app/features/about/` | Bio e links externos seguros via `RuntimeConfigService` | `about.ts` |
| `src/app/shared/components/header/` | Navegação e seletor de idioma (`FR-CA`, `PT-BR`, `EN`) | `header.ts` |

## Fast Commands (Token-Friendly)
*(No Windows PowerShell, usar `npm.cmd` / `npx.cmd` devido à ExecutionPolicy de `.ps1`.)*
- **Dev Server:** `npm.cmd start` (`http://localhost:4200`)
- **Generate Local Config:** `npm.cmd run config:generate`
- **Build:** `npm.cmd run build`
- **Scoped Angular Test:** `npx.cmd ng test --watch=false --include=<spec-file>`
- **Full Angular Test:** `npm.cmd test -- --watch=false`
- **Config Script Test:** `node --test scripts/generate-config.spec.mjs`
- **Deploy Contract Test:** `node --test scripts/deploy-config.spec.mjs`

## Known Hotspots / Gotchas
- **Privacidade:** nunca commitar `.env` nem `public/config.json` (ambos em `.gitignore` e `.dockerignore`).
- **Idioma padrão:** `fr-CA` (`DEFAULT_LOCALE` em `src/app/core/models/locale.model.ts`).
- **Git Hooks:** em novos clones, rodar `git config core.hooksPath .githooks`.
- **Line Endings:** `.gitattributes` força `LF` em `.githooks/*` e `*.sh` para compatibilidade Windows/Linux.
