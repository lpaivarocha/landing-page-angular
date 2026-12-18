# ADR-0004: Fastify + SQLite CMS API and Lazy-Loaded Angular Admin Panel

- **Status:** `Amended` (complementado por `ADR-0005`)
- **Date:** `2026-12-13`
- **Related Work:** `20261213-cms-api-and-admin`

## Context
Na v1/v2, a landing page carregava posts de um JSON estático (`public/content/posts.json`) e o perfil ("Sobre mim") de variáveis de ambiente (`APP_*`) convertidas em `/config.json` no container Nginx. Para publicar novos textos ou atualizar bio/links, era necessário editar arquivos/variáveis e disparar novo deploy.

O autor precisa publicar posts em **Markdown** nos 3 idiomas (`fr-CA`, `pt-BR`, `en`) com fluxo de **rascunho/publicado** e editar o **Perfil** via web, mantendo:
1. **100% tecnologias gratuitas e open-source** (MIT / Apache-2.0 / domínio público).
2. Baixo consumo de memória na VPS (rodando em Docker Compose atrás do Caddy).
3. Isolamento total do projeto (sem acoplamento com projetos futuros independentes).
4. Valor de portfólio em **Node.js + TypeScript** no backend.

## Decision
1. **API Node.js 22 + TypeScript + Fastify (`api/`):**
   - Framework **Fastify** (MIT) com validação estrita via **Zod** (MIT), cookies via `@fastify/cookie` (MIT) e proteção contra força bruta via `@fastify/rate-limit` (MIT).
   - **SQLite nativo via `node:sqlite` (`DatabaseSync`):** integrado ao Node.js (zero compilação nativa `node-gyp` no Windows/Alpine, zero custo operacional, persistido em volume Docker `/data/cms.sqlite`).
   - Migrações SQL idempotentes aplicadas automaticamente no startup (`posts` e `profile`).
2. **Autenticação Admin (Usuário Único) sem terceiros:**
   - Credenciais configuradas via variáveis de ambiente (`ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` em `scrypt` gerado por CLI local, `SESSION_SECRET` ≥ 32 chars).
   - Sessão stateless assinada com HMAC-SHA256 em cookie `HttpOnly`, `SameSite=Strict` e `Secure` (em produção), com expiração de 24h.
3. **Frontend Angular (`src/app/`):**
   - `ApiContentProvider` substitui `StaticJsonContentProvider` no token `CONTENT_PROVIDER` (`app.config.ts`).
   - `RuntimeConfigService` consome `GET /api/profile` (com fallback seguro para `EMPTY_PROFILE_CONFIG`).
   - Renderizador puro de **Markdown → HTML seguro** (escapa HTML bruto antes de aplicar formatação e valida protocolos `http://`/`https://`/`/` contra XSS).
   - Feature **lazy-loaded** `/admin` (`/admin/login` + dashboard protegido por `authGuard`), fora do menu público.
4. **Roteamento na VPS via Caddy:**
   - Container `api` isolado na rede Docker `internal` (sem porta pública).
   - Caddy roteia `/api/*` → `api:3000` e `/*` → `app:80` sob o mesmo domínio HTTPS (eliminando CORS e habilitando cookies `SameSite=Strict`).

## Alternatives Considered
1. **PocketBase (Headless CMS pronto):** rejeitado porque o objetivo também inclui portfólio e aprendizado prático de backend Node.js + TypeScript.
2. **BFF dedicado / Microsserviços:** desnecessário para 1 frontend e 1 fonte de dados; o roteamento `/api/*` no Caddy entrega o mesmo benefício de mesmo domínio sem complexidade extra.
3. **PostgreSQL + ORM externo (`better-sqlite3` / Prisma):** desnecessário para tráfego de landing page pessoal; `node:sqlite` evita compilação C++ no Windows/Docker e mantém o container enxuto.
4. **OAuth de terceiros (GitHub):** descartado para manter o login 100% independente de serviços externos.

## Consequences
- **Positive:** publicação imediata sem redeploy; dados pessoais saem definitivamente das variáveis do Git/CI; zero licenças pagas; build rápido e portável (Windows/Linux); arquitetura limpa e testável via `fastify.inject()` e `Vitest`.
- **Negative / Trade-offs:** backup do conteúdo passa a depender do volume SQLite na VPS (ex.: cópia periódica de `/data/cms.sqlite`); upload local de imagens fica fora do escopo da v1.

## Evolution Notes
- **Hardening & 2FA (`ADR-0005`):** a autenticação evoluiu para `scrypt` assíncrono, revogação server-side de sessões via `jti` no SQLite, validação de `Origin` (CSRF) e **2FA TOTP (RFC 6238)** opcional em 2 etapas.
- **Roteamento & UI:** o container `app` passou a rodar como `nginx-unprivileged` na porta `8080` (`/*` → `app:8080`) e o atalho `Admin` passou a ser exibido condicionalmente no header apenas quando há sessão autenticada ativa.
