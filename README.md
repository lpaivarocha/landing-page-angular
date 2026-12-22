# Developer Landing Page (`landing-page-angular`)

[![CI & Deploy to VPS](https://github.com/lpaivarocha/landing-page-angular/actions/workflows/deploy.yml/badge.svg)](https://github.com/lpaivarocha/landing-page-angular/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Landing page pessoal e *dev log* minimalista *full-stack*, *self-hosted* e 100% open-source, com CMS próprio em Markdown, painel administrativo protegido e foco em segurança, privacidade e performance.

## Arquitetura & Decisões Técnicas

- **Frontend:** Angular 22 (Standalone Components + Signals, `/admin` *lazy-loaded*), suporte a 3 idiomas (`PT`, `FR`, `EN` com detecção pelo navegador), tema adaptativo (`system` / `dark` / `light`) e renderizador Markdown próprio com sanitização contra XSS.
- **Backend (`api/`):** Node.js 22, TypeScript, Fastify, Zod e `node:sqlite` (WAL mode + migrações versionadas). Autenticação com `scrypt` assíncrono, cookie `HttpOnly; SameSite=Strict` com revogação server-side (`jti`), verificação de `Origin` (CSRF), rate limit e **2FA TOTP (RFC 6238)** opcional sem dependências externas.
- **Infraestrutura & CI/CD:** Docker Compose em rede interna isolada (`nginx-unprivileged` + API/SQLite + Caddy com HTTPS automático), com pipeline de verificação, build, publicação no GHCR e deploy via SSH no GitHub Actions.
- **Privacidade *by design*:** nenhum dado pessoal, credencial ou banco `.sqlite` é versionado no repositório — conteúdo e perfil são gerenciados via `/admin` e segredos ficam isolados no ambiente de produção.

## Rodando Localmente
*(No Windows PowerShell, use `npm.cmd` / `npx.cmd`.)*

### 1. Instalar dependências
```powershell
npm.cmd install
npm.cmd --prefix api install
```

### 2. Subir a API (`http://localhost:3000`)
```powershell
$env:ADMIN_USERNAME = "admin"
$env:ADMIN_PASSWORD_HASH = (npm.cmd --prefix api run --silent hash-password -- "MinhaSenhaLocal123!")
$env:SESSION_SECRET = "segredo-local-apenas-para-desenvolvimento-32chars"
# Opcional — para testar 2FA (TOTP) localmente:
# npm.cmd --prefix api run generate-totp
# $env:ADMIN_TOTP_SECRET = "<BASE32_SECRET_GERADO>"
npm.cmd --prefix api run dev
```

### 3. Subir o Frontend (`http://localhost:4200`)
```powershell
npm.cmd start
```
O `proxy.conf.json` redireciona `/api/*` para `http://localhost:3000`. Acesse `http://localhost:4200/admin` para configurar perfil e publicar posts.

## Testes & Build
```powershell
# API (testes por domínio + build TypeScript)
npm.cmd --prefix api test
npm.cmd --prefix api run build

# Frontend Angular (Vitest + build de produção)
npm.cmd test -- --watch=false
npm.cmd run build

# Contratos de deploy e privacidade
node --test scripts/deploy-config.spec.mjs
```

## Documentação & Deploy
- **Arquitetura:** [docs/project/architecture.md](docs/project/architecture.md)
- **Decisões Arquiteturais (ADRs):** [docs/adr/](docs/adr/)
- **Guia de Deploy em VPS (Ubuntu + Docker + Caddy):** [docs/deploy-vps.md](docs/deploy-vps.md)
