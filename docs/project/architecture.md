# Architecture

- **Last Updated:** `2026-12-12`

## Tech Stack
- **Language / Runtime:** TypeScript 6 / Node.js 22+ (Angular 22)
- **Frameworks / Core Libraries:** Angular 22 (Standalone Components + Signals), roteamento SPA, `I18nService` em runtime (`fr-CA` padrão, `pt-BR`, `en`)
- **Storage / Persistence:** v1 baseada em `/content/posts.json` atrás do contrato `CONTENT_PROVIDER` (`StaticJsonContentProvider`); preparada para futura migração para API/banco de dados na VPS
- **Testing Stack:** Vitest 5 (`@angular/build:unit-test` + `jsdom`) e `node --test` para `scripts/generate-config.mjs`

## High-Level Structure
- **Presentation Layer (`pages/`, `components/`):** componentes Angular puros e minimalistas (dark theme), desacoplados da origem dos dados.
- **Domain / Contracts (`core/models/`, `core/ports/`):** interfaces `ContentProvider`, `ProfileConfig`, `Post` e `SupportedLocale`.
- **Infrastructure / Adapters (`core/services/`, `core/adapters/`):**
  - Implementação v1 do `ContentProvider` (leitura de Markdown/JSON).
  - `RuntimeConfigService` carregando dados pessoais a partir de variáveis de ambiente / configuração externa injetada na VPS.
  - `I18nService` gerenciando idioma ativo (`pt-BR`, `en`, `fr-CA`), traduções de UI e fallback.

## Key Integrations & External Dependencies
- Links externos (LinkedIn, GitHub) injetados por configuração externa (`.env` da VPS ou GitHub Secrets/Variables).
- Deploy em VPS via Docker multi-stage (`node:22-alpine` → `nginx:1.27-alpine` + `jq`) com `docker/entrypoint.sh` gerando `/config.json` no startup (ver `docs/adr/0001-runtime-config-and-privacy-on-vps.md`).

## Quality & Testability Principles
- Toda regra de ordenação, fallback de idioma, filtragem e leitura de configuração fica isolada em serviços/funções puras para permitir **AI-TDD** rápido e determinístico.
- Componentes recebem contratos tipados e são testados com mocks dos providers sem depender de rede ou filesystem real.

## Architectural Decisions (ADRs)
Consulte `docs/adr/` para decisões estruturais registradas.
