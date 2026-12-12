# AGENTS.md — `leandro-rocha-landing-page`

Regras locais do repositório seguindo a metodologia **AI-SDLC (Spec-Driven Development)**.

## 1. Visão Rápida & Stack
- **Projeto:** Landing page pessoal de desenvolvedor (posts sobre desenvolvimento com IA + página Sobre mim).
- **Stack:** Angular (TypeScript), tema minimalista dark, i18n (`pt-BR`, `en`, `fr-CA`).
- **Deploy:** VPS (configuração externa via variáveis de ambiente — sem dados pessoais no código).

## 2. Regras Críticas do Repositório
- **Privacidade (Repositório futuramente público):** NUNCA commitar dados pessoais reais (e-mail, telefone, URLs pessoais de LinkedIn/GitHub, bio pessoal, fotos privadas ou secrets). Usar apenas variáveis de ambiente / configuração externa e placeholders em arquivos `.example`.
- **Git Workflow:** Nunca commitar nem fazer push direto na `main`. Trabalhar sempre em branches `feature/<slug>` ou `hotfix/<slug>` e abrir Pull Request para a `main` (hooks locais em `.githooks/` + workflow `.github/workflows/pr-branch-check.yml`).
- **Idioma:** Documentação e conversas em PT-BR; código, identificadores, commits e conceitos técnicos em Inglês.
- **Memória Viva:** Ler `docs/project/codebase-map.md` antes de explorar o repositório; mantê-lo abaixo de 150 linhas.
- **Área não versionada:** `.ai-works/` nunca deve ser versionada no Git.

## 3. Comandos Principais
*(No Windows PowerShell, usar `npm.cmd` / `npx.cmd` devido à ExecutionPolicy para scripts `.ps1`.)*
- **Dev Server:** `npm.cmd start`
- **Generate Local Config:** `npm.cmd run config:generate`
- **Build:** `npm.cmd run build`
- **Scoped Test:** `npx.cmd ng test --watch=false --include=<spec-file>`
- **Full Test:** `npm.cmd test -- --watch=false` e `node --test scripts/generate-config.spec.mjs`
