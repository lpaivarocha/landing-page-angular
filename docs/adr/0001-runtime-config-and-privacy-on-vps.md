# ADR-0001: Runtime External Configuration for Personal Data on VPS

- **Status:** `Superseded by ADR-0004`
- **Date:** `2026-12-12`
- **Related Work:** `20261212-landing-page-mvp`

> **Nota de substituição:** A geração de `/config.json` via `scripts/generate-config.mjs` e `docker/entrypoint.sh` foi substituída pelo endpoint `GET /api/profile` persistido em SQLite e gerenciado pelo painel `/admin` ([ADR-0004](0004-fastify-sqlite-cms-api-and-admin-panel.md)). Os artefatos legados da v1 foram removidos.

## Context
A landing page é construída em Angular (SPA estática), será deployada em uma VPS própria e terá o repositório Git tornado **público** no futuro. Nenhuma informação pessoal real (URLs do LinkedIn/GitHub, nome exibido, headline/bio pessoal, e-mail ou secrets) pode existir hardcoded no código-fonte nem no histórico Git.

## Decision
Adotar carregamento de configuração em **tempo de execução (runtime)** a partir de `/config.json`:
1. `public/config.json` é ignorado no `.gitignore` e nunca é versionado.
2. Apenas `.env.example` e `public/config.example.json` (com placeholders genéricos) são versionados.
3. Um script leve em Node (`scripts/generate-config.mjs`) e um `docker/entrypoint.sh` (para deploy em container Nginx na VPS) geram `config.json` a partir de variáveis de ambiente (`APP_*`) vindas da VPS ou de GitHub Actions Secrets/Variables.
4. O `RuntimeConfigService` carrega `/config.json` via `provideAppInitializer` antes da renderização das rotas e faz fallback seguro para configuração vazia caso o arquivo esteja ausente ou parcial (omitindo links vazios sem quebrar a UI).

## Alternatives Considered
1. **Angular `environment.prod.ts` versionado:** rejeitado, pois exporia dados pessoais no repositório público.
2. **Injeção apenas em build-time (substituição de tokens no bundle JS):** funciona com GitHub Secrets, mas exige rebuild completo da imagem/bundle sempre que um link ou bio mudar na VPS. A abordagem `/config.json` suporta **ambos** os cenários (geração no CI ou injeção no startup do container na VPS).

## Consequences
- **Positive:** zero vazamento de dados pessoais no Git; funciona tanto com `.env` na VPS quanto com Secrets/Variables do GitHub; alteração de perfil sem rebuild obrigatório.
- **Negative / Trade-offs:** uma requisição HTTP leve adicional (`/config.json`) no boot da aplicação (mitigada por arquivo minúsculo servido localmente pelo Nginx).
