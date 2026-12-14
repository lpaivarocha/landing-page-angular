# Developer Landing Page (`leandro-rocha-landing-page`)

Landing page pessoal minimalista (tema dark) construída em **Angular 22** com **API CMS em Node.js 22 + TypeScript + Fastify + `node:sqlite`** (100% tecnologias gratuitas e open-source), suporte a **3 idiomas** (`fr-CA` padrão, `pt-BR` e `en`), posts em **Markdown** sanitizado contra XSS e painel **`/admin` lazy-loaded** para publicar artigos e editar o perfil ("Sobre mim") sem depender de variáveis pessoais no Git.

## Stack & Arquitetura
- **Frontend:** Angular 22 (Standalone Components + Signals), Vitest 5, renderizador puro de Markdown seguro contra XSS, rota `/admin` *lazy-loaded* (oculta do menu público).
- **Backend (`api/`):** Node.js 22+, TypeScript, Fastify, Zod, `node:sqlite` (`DatabaseSync` em WAL mode com migrações automáticas), autenticação de usuário único (`scrypt` + `timingSafeEqual` + cookie `HttpOnly; SameSite=Strict` + rate limit).
- **Infraestrutura (VPS):** Docker Compose com rede `internal` isolada (`app` Nginx + `api` Fastify/SQLite com volume `api_data` + `caddy` reverse proxy HTTPS automático roteando `/api/*` → `api:3000` e `/*` → `app:80`).
- **Documentação & ADRs:** consulte `docs/project/architecture.md`, `docs/deploy-vps.md` e `docs/adr/`.

## Privacidade & Segurança
Nenhum dado pessoal (nome, bio, links sociais, domínio pessoal), segredo, arquivo `.env` ou banco `.sqlite` é versionado no repositório.
- Posts (`draft`/`published`) e dados do perfil ("Sobre mim") são editados pelo painel `/admin` e persistidos no SQLite (`/data/cms.sqlite`).
- Apenas credenciais de infraestrutura e autenticação (`ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`) ficam nos Secrets do **GitHub Environment `production`**, isoladas em `.api.env` (`chmod 600`) somente no container `api`.

## Desenvolvimento Local
*(No Windows PowerShell, use `npm.cmd` / `npx.cmd`.)*

### 1. Instalar dependências (Frontend + API)
```powershell
npm.cmd install
npm.cmd --prefix api install
```

### 2. Terminal 1 — Subir a API (`http://localhost:3000`)
```powershell
$env:ADMIN_USERNAME = "admin"
$env:ADMIN_PASSWORD_HASH = (npm.cmd --prefix api run --silent hash-password -- "MinhaSenhaLocal123!")
$env:SESSION_SECRET = "segredo-local-apenas-para-desenvolvimento-32chars"
npm.cmd --prefix api run dev
```

### 3. Terminal 2 — Subir o Angular (`http://localhost:4200`)
```powershell
npm.cmd start
```
O `proxy.conf.json` redireciona automaticamente `/api/*` para `http://localhost:3000`. Acesse **`http://localhost:4200/admin`** para fazer login, cadastrar seu perfil e criar/publicar posts.

## Testes e Build
```powershell
# API (testes de integração com node:sqlite + build TypeScript)
npm.cmd --prefix api test
npm.cmd --prefix api run build

# Frontend Angular (testes unitários Vitest + build de produção)
npm.cmd test -- --watch=false
npm.cmd run build

# Contratos de deploy e privacidade
node --test scripts/deploy-config.spec.mjs
node --test scripts/generate-config.spec.mjs
```

## Deploy na VPS (GitHub Actions + GHCR + Caddy)
O deploy na VPS Ubuntu é automatizado via `.github/workflows/deploy.yml` (testes + build → push das imagens `app` e `api` no `ghcr.io` → deploy via SSH com `docker compose` e HTTPS Let's Encrypt via Caddy).

Para provisionar uma VPS do zero, gerar `ADMIN_PASSWORD_HASH` / `SESSION_SECRET` e configurar o GitHub Environment `production`, siga o guia completo em **`docs/deploy-vps.md`**.

## Governança Git
Em novos clones, ative os hooks locais que bloqueiam commits/pushes diretos na `main`:
```powershell
git config core.hooksPath .githooks
```
Trabalhe sempre em branches `feature/<slug>` ou `hotfix/<slug>` e abra Pull Request para a `main`.
