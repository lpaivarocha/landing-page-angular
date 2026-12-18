# ADR-0002: Runtime i18n with Signals and ContentProvider Abstraction

- **Status:** `Amended` (evoluído por `ADR-0004`)
- **Date:** `2026-12-12`
- **Related Work:** `20261212-landing-page-mvp`

## Context
A aplicação precisa suportar **3 idiomas** (`fr-CA` como padrão, `pt-BR` e `en`) com troca fluida pelo usuário e fallback automático quando um post ainda não tiver tradução. Além disso, os posts sobre desenvolvimento com IA começarão em arquivos estáticos na v1, mas precisam migrar futuramente para um banco de dados/API na VPS sem reescrever componentes de UI.

## Decision
1. **i18n em runtime com Angular Signals:** criar `I18nService` leve gerenciando o locale ativo (`signal<SupportedLocale>('fr-CA')`), dicionários tipados em `src/app/core/i18n/translations.ts`, persistência em `localStorage` (com `try/catch` para privacidade/SSR) e fallback determinístico para `fr-CA`.
2. **ContentProvider via `InjectionToken`:** definir a porta `ContentProvider` (`src/app/core/ports/content-provider.port.ts`) registrada via `CONTENT_PROVIDER`. Na v1, implementar `StaticJsonContentProvider` lendo `/content/posts.json` via `HttpClient`, com ordenação cronológica decrescente e resolução de idioma com fallback para `fr-CA`.

## Alternatives Considered
1. **`@angular/localize` (build-time i18n):** rejeitado para o MVP porque exige 3 builds separados, rotas por idioma configuradas no servidor e reload completo ao trocar de idioma.
2. **Pacote externo de i18n (`@ngx-translate` / `transloco`):** desnecessário para o escopo enxuto do MVP; um serviço tipado com Signals tem zero dependências externas, tipagem forte de chaves e testes unitários instantâneos.

## Consequences
- **Positive:** troca instantânea de idioma sem reload; build único simples para a VPS; migração futura para banco de dados/API na VPS exige apenas criar um `ApiContentProvider` e trocar 1 linha em `app.config.ts`.
- **Negative / Trade-offs:** SEO multi-idioma estático por URL (`/fr-ca/`, `/pt-br/`) não está incluído na v1 (pode ser evoluído no futuro com SSR se necessário).

## Evolution Notes
- **ContentProvider (`ADR-0004`):** `StaticJsonContentProvider` e `/content/posts.json` foram removidos e substituídos por `ApiContentProvider` consumindo `/api/posts`.
- **Locale padrão:** a inicialização de `I18nService` evoluiu de `fr-CA` fixo para detecção automática pelo idioma do navegador (`pt*` → `pt-BR`, `fr*` → `fr-CA`, `en*` → `en`) com fallback `en` (`DEFAULT_LOCALE`).
