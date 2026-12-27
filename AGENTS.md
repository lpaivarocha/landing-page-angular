# AGENTS.md — `landing-page-angular`

Regras locais do repositório seguindo a metodologia **AI-SDLC (Spec-Driven Development)**.

## 1. Visão Rápida & Stack
- **Projeto:** Landing page pessoal *full-stack* de desenvolvedor (posts sobre desenvolvimento com IA, vitrine de projetos/case studies, página Sobre mim e CMS `/admin`).
- **Stack:** Angular 22 (TypeScript, Standalone + Signals, tema adaptativo `system`/`dark`/`light`, i18n `pt-BR`/`en`/`fr-CA`) + API Fastify/TypeScript/`node:sqlite` (`api/`).
- **Deploy:** VPS Ubuntu via GitHub Actions, GHCR, Docker Compose endurecido e Caddy HTTPS (perfil, posts e projetos persistidos em SQLite via `/admin`; credenciais isoladas em `.api.env`).

## 2. Regras Críticas do Repositório
- **Privacidade (Repositório público):** NUNCA commitar dados pessoais reais (e-mail, telefone, URLs pessoais de LinkedIn/GitHub, bio pessoal, fotos privadas ou secrets). Usar apenas variáveis de ambiente / configuração externa e placeholders (`example.com`, `203.0.113.10`) em arquivos `.example` e docs.
- **Git Workflow:** Nunca commitar nem fazer push direto na `main`. Trabalhar sempre em branches `feature/<slug>` ou `hotfix/<slug>` e abrir Pull Request para a `main` (hooks locais em `.githooks/` + workflow `.github/workflows/pr-branch-check.yml`).
- **Idioma:** `README.md` em Inglês; documentação interna (`docs/`) e conversas em PT-BR; código, identificadores, commits e conceitos técnicos em Inglês.
- **Memória Viva:** Ler `docs/project/codebase-map.md` antes de explorar o repositório; mantê-lo abaixo de 150 linhas.
- **Área não versionada:** `.ai-works/` nunca deve ser versionada no Git.

## 3. Comandos Principais
*(No Windows PowerShell, usar `npm.cmd` / `npx.cmd` devido à ExecutionPolicy para scripts `.ps1`.)*
- **Dev Server:** `npm.cmd start`
- **Build:** `npm.cmd run build`
- **Scoped Test:** `npx.cmd ng test --watch=false --include=<spec-file>`
- **Full Test:** `npm.cmd test -- --watch=false`, `npm.cmd --prefix api test` e `node --test scripts/deploy-config.spec.mjs`
