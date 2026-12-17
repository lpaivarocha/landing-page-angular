# Developer Landing Page (`landing-page-angular`)

Landing page pessoal minimalista com tema **Sistema / Dark / Light**, construída em **Angular 22** com **API CMS em Node.js 22 + TypeScript + Fastify + `node:sqlite`** (100% tecnologias gratuitas e open-source), suporte a **3 idiomas** (`PT`, `FR`, `EN` com detecção automática pelo idioma do navegador e fallback `EN`), posts e bio em **Markdown** sanitizado contra XSS e painel **`/admin` lazy-loaded** protegido por autenticação com **2FA (TOTP)** opcional.

## Principais Funcionalidades
- **Tema adaptativo (`system` / `dark` / `light`):** inicia no tema do sistema operacional (`prefers-color-scheme`), persiste em `localStorage` e oferece seletor minimalista *icon-only* (monitor, lua, sol) no header, 100% compatível com CSP `script-src 'self'`.
- **Internacionalização automática (`PT`, `FR`, `EN`):** detecta o idioma inicial pelo prefixo do navegador (`pt*` → PT, `fr*` → FR, `en*` → EN, demais → fallback EN), com seletor minimalista em pill no header.
- **Identidade dinâmica:** rodapé (`© <ano> <Display Name>`) e título da aba (`<Display Name> · Dev Log · AI & Software`) alimentados dinamicamente pelo perfil cadastrado no `/admin`.
- **Página `/about`:** foto de perfil circular (URL HTTPS configurada no `/admin`), bio estruturada em **Markdown** seguro contra XSS e links sociais com ícones SVG minimalistas (LinkedIn e GitHub).
- **Menu Admin condicional:** o atalho `Admin` (`/admin`) só aparece no menu superior quando há sessão autenticada ativa.
- **Segurança & 2FA opcional:** login com `scrypt` assíncrono + cookie `HttpOnly; SameSite=Strict` + revogação server-side (`jti`) + verificação de `Origin` (CSRF) + rate limit + **2FA TOTP (RFC 6238)** em 2 etapas ativado automaticamente quando `ADMIN_TOTP_SECRET` está configurado.

## Stack & Arquitetura
- **Frontend:** Angular 22 (Standalone Components + Signals), Vitest 5, renderizador puro de Markdown seguro contra XSS, rota `/admin` *lazy-loaded*.
- **Backend (`api/`):** Node.js 22+, TypeScript, Fastify, Zod, `node:sqlite` (`DatabaseSync` em WAL mode com migrações versionadas via `PRAGMA user_version`), módulo TOTP puro (`node:crypto`, zero dependências externas) e suíte de testes modularizada por domínio (`auth`, `posts`, `profile`, `database`, `totp`).
- **Infraestrutura (VPS):** Docker Compose com rede `internal` isolada (`app` Nginx unprivileged na porta `8080` + `api` Fastify/SQLite com volume `api_data` + `caddy` reverse proxy HTTPS automático roteando `/api/*` → `api:3000` e `/*` → `app:8080`).
- **Documentação & ADRs:** consulte `docs/project/architecture.md`, `docs/deploy-vps.md` e `docs/adr/`.

## Privacidade & Segurança
Nenhum dado pessoal (nome, bio, foto, links sociais, domínio pessoal), segredo, arquivo `.env` ou banco `.sqlite` é versionado no repositório.
- Posts (`draft`/`published`) e dados do perfil ("Sobre mim", incluindo URL HTTPS da foto) são editados pelo painel `/admin` e persistidos no SQLite (`/data/cms.sqlite`).
- Credenciais de infraestrutura e autenticação (`ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET` e opcionalmente `ADMIN_TOTP_SECRET`) ficam nos Secrets do **GitHub Environment `production`**, isoladas em `.api.env` (`chmod 600`) somente no container `api`.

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
# Opcional — para testar 2FA (TOTP) localmente:
# npm.cmd --prefix api run generate-totp
# $env:ADMIN_TOTP_SECRET = "<BASE32_SECRET_GERADO>"
npm.cmd --prefix api run dev
```

### 3. Terminal 2 — Subir o Angular (`http://localhost:4200`)
```powershell
npm.cmd start
```
O `proxy.conf.json` redireciona automaticamente `/api/*` para `http://localhost:3000`. Acesse **`http://localhost:4200/admin`** para fazer login, cadastrar seu perfil (incluindo foto e bio em Markdown) e criar/publicar posts.

## Testes e Build
```powershell
# API (testes unitários e de integração por domínio + build TypeScript)
npm.cmd --prefix api test
npm.cmd --prefix api run build

# Frontend Angular (testes unitários Vitest + build de produção)
npm.cmd test -- --watch=false
npm.cmd run build

# Contratos de deploy e privacidade
node --test scripts/deploy-config.spec.mjs
```

## Deploy na VPS (GitHub Actions + GHCR + Caddy)
O deploy na VPS Ubuntu é automatizado via `.github/workflows/deploy.yml` (testes + build → push das imagens `app` e `api` no `ghcr.io` → deploy via SSH com `docker compose` e HTTPS Let's Encrypt via Caddy).

Para provisionar uma VPS do zero, gerar `ADMIN_PASSWORD_HASH` / `ADMIN_TOTP_SECRET` / `SESSION_SECRET` e configurar o GitHub Environment `production`, siga o guia completo em **`docs/deploy-vps.md`**.

## Governança Git
Em novos clones, ative os hooks locais que bloqueiam commits/pushes diretos na `main`:
```powershell
git config core.hooksPath .githooks
```
Trabalhe sempre em branches `feature/<slug>` ou `hotfix/<slug>` e abra Pull Request para a `main`.
